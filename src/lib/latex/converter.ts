import { cleanLatexPlainText, estimateReadingTime, headingId } from "@/lib/utils/format";
import { sanitizeArticleHtml } from "@/lib/utils/sanitize";
import type { LatexDiagnostic, TocItem } from "@/types/database";
import { escapeAttr, escapeHtml, normalizeDisplayMathForKatex, renderKatexMath } from "./katex-render";

export interface LatexConversionOptions {
  strictMath?: boolean;
  files?: Map<string, string>;
  assetUrls?: Map<string, string>;
  baseDir?: string;
}

export interface LatexConversionResult {
  title: string | null;
  excerpt: string | null;
  html: string;
  plainText: string;
  toc: TocItem[];
  readingTimeMinutes: number;
  diagnostics: LatexDiagnostic[];
  macroCount: number;
  mathBlockCount: number;
  equationCount: number;
  hasFatalErrors: boolean;
}

interface LabelTarget { id: string; display: string; kind: "equation" | "theorem" | "section" | "figure" | "table"; }
interface BibEntry { key: string; index: number; html: string; }

const MATH_ENV_LABELS: Record<string, { label: string; style: string }> = {
  theorem: { label: "Theorem", style: "theorem" }, thm: { label: "Theorem", style: "theorem" },
  lemma: { label: "Lemma", style: "theorem" }, lem: { label: "Lemma", style: "theorem" },
  proposition: { label: "Proposition", style: "theorem" }, prop: { label: "Proposition", style: "theorem" },
  corollary: { label: "Corollary", style: "theorem" }, cor: { label: "Corollary", style: "theorem" },
  claim: { label: "Claim", style: "theorem" }, definition: { label: "Definition", style: "definition" },
  defn: { label: "Definition", style: "definition" }, example: { label: "Example", style: "example" },
  ex: { label: "Example", style: "example" }, remark: { label: "Remark", style: "remark" },
  rem: { label: "Remark", style: "remark" }, note: { label: "Note", style: "remark" },
  exercise: { label: "Exercise", style: "example" },
};

const DISPLAY_MATH_ENVS = [
  "equation", "equation*", "align", "align*", "gather", "gather*", "multline", "multline*",
  "eqnarray", "eqnarray*", "alignat", "alignat*", "flalign", "flalign*",
];
const UNSUPPORTED_ENVS = new Set(["tikzpicture", "pgfpicture", "circuitikz", "axis", "pspicture", "xy"]);

const BENGALI_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const ROMAN_LOWER = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv", "xvi", "xvii", "xviii", "xix", "xx"];
const BENGALI_LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ", "ঝ", "ঞ", "ট", "ঠ", "ড", "ঢ"];

function toBengaliNumber(n: number): string {
  return String(n).split("").map((ch) => BENGALI_DIGITS[Number(ch)] ?? ch).join("");
}

function formatCustomListCounter(template: string, index: number): string {
  const clean = template.trim().replace(/^label\s*=\s*/, "");
  if (/\\roman\*/.test(clean)) return clean.replace(/\\roman\*/g, ROMAN_LOWER[index] ?? String(index));
  if (/\\Roman\*/.test(clean)) return clean.replace(/\\Roman\*/g, (ROMAN_LOWER[index] ?? String(index)).toUpperCase());
  if (/\\alph\*/.test(clean)) return clean.replace(/\\alph\*/g, String.fromCharCode(96 + ((index - 1) % 26) + 1));
  if (/\\Alph\*/.test(clean)) return clean.replace(/\\Alph\*/g, String.fromCharCode(64 + ((index - 1) % 26) + 1));
  if (/\\arabic\*/.test(clean)) return clean.replace(/\\arabic\*/g, String(index));
  if (/১/.test(clean)) return clean.replace(/১/g, toBengaliNumber(index));
  if (/ক/.test(clean)) return clean.replace(/ক/g, BENGALI_LETTERS[index - 1] ?? String(index));
  if (/\b1\b/.test(clean)) return clean.replace(/1/g, String(index));
  if (/(^|[^a-zA-Z])i([^a-zA-Z]|$)/.test(clean)) {
    return clean.replace(/i/, ROMAN_LOWER[index] ?? String(index));
  }
  if (/(^|[^a-zA-Z])I([^a-zA-Z]|$)/.test(clean)) {
    return clean.replace(/I/, (ROMAN_LOWER[index] ?? String(index)).toUpperCase());
  }
  if (/(^|[^a-zA-Z])a([^a-zA-Z]|$)/.test(clean)) {
    return clean.replace(/a/, String.fromCharCode(96 + ((index - 1) % 26) + 1));
  }
  if (/(^|[^a-zA-Z])A([^a-zA-Z]|$)/.test(clean)) {
    return clean.replace(/A/, String.fromCharCode(64 + ((index - 1) % 26) + 1));
  }
  return clean;
}

function isEscaped(str: string, idx: number): boolean {
  let slashes = 0;
  for (let i = idx - 1; i >= 0 && str[i] === "\\"; i--) slashes++;
  return slashes % 2 === 1;
}

function stripComments(source: string): string {
  const lines = source.split(/\r?\n/);
  const out: string[] = [];
  let inVerbatim = false;
  for (const line of lines) {
    if (/\\begin\{(verbatim|lstlisting|minted)\}/.test(line)) { inVerbatim = true; out.push(line); continue; }
    if (/\\end\{(verbatim|lstlisting|minted)\}/.test(line)) { inVerbatim = false; out.push(line); continue; }
    if (inVerbatim) { out.push(line); continue; }
    let result = "";
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "%" && (i === 0 || !isEscaped(line, i))) break;
      result += line[i];
    }
    out.push(result);
  }
  return out.join("\n");
}

function readBraceGroup(src: string, openIdx: number): { content: string; endIdx: number } | null {
  if (src[openIdx] !== "{") return null;
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === "\\" && i + 1 < src.length) { i++; continue; }
    if (src[i] === "{") depth++;
    else if (src[i] === "}") { depth--; if (depth === 0) return { content: src.slice(openIdx + 1, i), endIdx: i + 1 }; }
  }
  return null;
}

function readBracketGroup(src: string, openIdx: number): { content: string; endIdx: number } | null {
  if (src[openIdx] !== "[") return null;
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === "\\" && i + 1 < src.length) { i++; continue; }
    if (src[i] === "[") depth++;
    else if (src[i] === "]") { depth--; if (depth === 0) return { content: src.slice(openIdx + 1, i), endIdx: i + 1 }; }
  }
  return null;
}

function skipWs(src: string, idx: number): number {
  while (idx < src.length && /\s/.test(src[idx])) idx++;
  return idx;
}

function resolveInputs(source: string, files: Map<string, string> | undefined, baseDir: string, diagnostics: LatexDiagnostic[], visited = new Set<string>(), depth = 0): string {
  if (!files || depth > 8) return source;
  return source.replace(/\\(?:input|include)\{([^}]+)\}/g, (match, rawPath: string) => {
    const clean = rawPath.trim();
    if (clean.includes("..") || clean.startsWith("/") || clean.startsWith("|")) {
      diagnostics.push({ level: "error", code: "UNSAFE_INPUT_PATH", message: `Blocked unsafe \\input path: ${clean}` });
      return "";
    }
    const candidates = [baseDir ? `${baseDir}/${clean}` : clean, baseDir ? `${baseDir}/${clean}.tex` : `${clean}.tex`, clean, `${clean}.tex`]
      .map((p) => p.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\.\//, ""));
    for (const candidate of candidates) {
      const content = files.get(candidate);
      if (content !== undefined) {
        if (visited.has(candidate)) { diagnostics.push({ level: "warning", code: "CIRCULAR_INPUT", message: `Skipped circular \\input reference: ${candidate}` }); return ""; }
        const nextVisited = new Set(visited); nextVisited.add(candidate);
        const childDir = candidate.includes("/") ? candidate.slice(0, candidate.lastIndexOf("/")) : "";
        return resolveInputs(stripComments(content), files, childDir, diagnostics, nextVisited, depth + 1);
      }
    }
    diagnostics.push({ level: "warning", code: "MISSING_INPUT_FILE", message: `Included file not found in repository: ${clean}` });
    return match;
  });
}

function extractMacros(preamble: string): Record<string, string> {
  const macros: Record<string, string> = {};
  const opRegex = /\\DeclareMathOperator\*?\{(\\[a-zA-Z]+)\}\{([^}]+)\}/g;
  let opMatch: RegExpExecArray | null;
  while ((opMatch = opRegex.exec(preamble)) !== null) {
    macros[opMatch[1]] = opMatch[0].includes("*") ? `\\operatorname*{${opMatch[2]}}` : `\\operatorname{${opMatch[2]}}`;
  }
  const cmdRegex = /\\(?:re)?newcommand\*?\s*/g;
  let m: RegExpExecArray | null;
  while ((m = cmdRegex.exec(preamble)) !== null) {
    let idx = skipWs(preamble, m.index + m[0].length);
    let name = "";
    if (preamble[idx] === "{") { const grp = readBraceGroup(preamble, idx); if (!grp) continue; name = grp.content.trim(); idx = skipWs(preamble, grp.endIdx); }
    else if (preamble[idx] === "\\") { const tok = preamble.slice(idx).match(/^\\[a-zA-Z]+/); if (!tok) continue; name = tok[0]; idx = skipWs(preamble, idx + name.length); }
    else continue;
    if (!/^\\[a-zA-Z]+$/.test(name)) continue;
    if (preamble[idx] === "[") { const opt = readBracketGroup(preamble, idx); if (!opt) continue; idx = skipWs(preamble, opt.endIdx); }
    if (preamble[idx] === "[") { const def = readBracketGroup(preamble, idx); if (!def) continue; idx = skipWs(preamble, def.endIdx); }
    if (preamble[idx] === "{") { const body = readBraceGroup(preamble, idx); if (!body) continue; macros[name] = body.content.trim(); }
  }
  return macros;
}

function extractCommandArg(src: string, cmdName: string): string | null {
  const match = new RegExp(`\\\\${cmdName}\\s*\\{`).exec(src);
  if (!match) return null;
  const grp = readBraceGroup(src, src.indexOf("{", match.index));
  return grp ? grp.content.trim() : null;
}

function findMatchingEnvEnd(src: string, envName: string, searchStart: number): { endStart: number; endFinish: number } | null {
  const escaped = envName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tokenRe = new RegExp(`\\\\(begin|end)\\{${escaped}\\}`, "g");
  tokenRe.lastIndex = searchStart;
  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(src)) !== null) {
    if (m[1] === "begin") depth++;
    else depth--;
    if (depth === 0) return { endStart: m.index, endFinish: m.index + m[0].length };
  }
  return null;
}

function parseBibTeX(bibContent: string): Map<string, string> {
  const map = new Map<string, string>();
  const entryRe = /@\w+\s*\{\s*([^,\s]+)\s*,/g;
  let m: RegExpExecArray | null;
  while ((m = entryRe.exec(bibContent)) !== null) {
    const key = m[1].trim();
    const grp = readBraceGroup(bibContent, bibContent.indexOf("{", m.index));
    if (!grp) continue;
    const raw = grp.content;
    const field = (name: string): string | null => {
      const fm = new RegExp(`\\b${name}\\s*=\\s*`, "i").exec(raw);
      if (!fm) return null;
      const idx = skipWs(raw, fm.index + fm[0].length);
      if (raw[idx] === "{") { const g = readBraceGroup(raw, idx); return g ? g.content.replace(/\s+/g, " ").trim() : null; }
      if (raw[idx] === '"') { const end = raw.indexOf('"', idx + 1); return end !== -1 ? raw.slice(idx + 1, end).trim() : null; }
      const word = raw.slice(idx).match(/^[^,\n}]+/);
      return word ? word[0].trim() : null;
    };
    const author = field("author") ?? "";
    const title = field("title") ?? key;
    const year = field("year") ?? "";
    const venue = field("journal") ?? field("booktitle") ?? field("publisher") ?? "";
    map.set(key, [author ? `${escapeHtml(author)}.` : "", `<em>${escapeHtml(title)}</em>.`, venue ? escapeHtml(venue) : "", year ? `(${escapeHtml(year)})` : ""].filter(Boolean).join(" "));
  }
  return map;
}

const FONT_SIZE_GROUP_START_RE = /\{\\(Huge|huge|LARGE|Large|large|normalsize|small|footnotesize|scriptsize|tiny|bfseries|itshape)\b\s*/;

export function convertLatexToHtml(rawSource: string, options: LatexConversionOptions = {}): LatexConversionResult {
  const diagnostics: LatexDiagnostic[] = [];
  const strictMath = Boolean(options.strictMath);
  const toc: TocItem[] = [];
  const seenHeadingIds = new Map<string, number>();
  const labels = new Map<string, LabelTarget>();
  const bibEntries = new Map<string, BibEntry>();

  let mathBlockCount = 0;
  let equationCounter = 0;
  let figureCounter = 0;
  let tableCounter = 0;
  const envCounters = new Map<string, number>();

  const expanded = resolveInputs(stripComments(rawSource), options.files, options.baseDir ?? "", diagnostics);
  let preamble = "";
  let body = expanded;
  const beginDocIdx = expanded.indexOf("\\begin{document}");
  if (beginDocIdx !== -1) {
    preamble = expanded.slice(0, beginDocIdx);
    const endDocIdx = expanded.indexOf("\\end{document}", beginDocIdx);
    body = endDocIdx !== -1 ? expanded.slice(beginDocIdx + "\\begin{document}".length, endDocIdx) : expanded.slice(beginDocIdx + "\\begin{document}".length);
  }

  const macros = extractMacros(preamble);
  const rawTitle = extractCommandArg(preamble, "title") ?? extractCommandArg(body, "title");
  const title = rawTitle ? cleanLatexPlainText(rawTitle) : null;

  let excerpt: string | null = null;
  body = body.replace(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/g, (_, abs: string) => {
    const clean = cleanLatexPlainText(abs);
    if (!excerpt && clean) excerpt = clean.slice(0, 320);
    return "";
  });

  if (options.files) {
    for (const [filePath, fileContent] of options.files.entries()) {
      if (filePath.endsWith(".bib")) {
        for (const [k, v] of parseBibTeX(fileContent).entries()) {
          if (!bibEntries.has(k)) bibEntries.set(k, { key: k, index: bibEntries.size + 1, html: v });
        }
      }
    }
  }

  body = body
    .replace(/\\maketitle\b|\\tableofcontents\b|\\bibliographystyle\{[^}]*\}|\\bibliography\{[^}]*\}|\\printbibliography\b|\\newpage\b|\\clearpage\b|\\noindent\b|\\vspace\*?\{[^}]*\}/g, "")
    .replace(/\\medskip\b|\\bigskip\b|\\smallskip\b/g, "\n\n")
    .replace(/\\hspace\*?\{[^}]*\}/g, " ");

  const tokens: string[] = [];
  const stash = (html: string): string => `@@LATEX_TOKEN_${tokens.push(html) - 1}@@`;
  const restoreTokens = (input: string): string => {
    let out = input;
    for (let pass = 0; pass < 8 && out.includes("@@LATEX_TOKEN_"); pass++) {
      out = out.replace(/@@LATEX_TOKEN_(\d+)@@/g, (_, idxStr: string) => tokens[Number(idxStr)] ?? "");
    }
    return out;
  };

  for (const env of UNSUPPORTED_ENVS) {
    if (new RegExp(`\\\\begin\\{${env}\\}`).test(body)) {
      diagnostics.push({ level: strictMath ? "error" : "warning", code: "UNSUPPORTED_ENVIRONMENT", message: `Environment \\begin{${env}} cannot be rendered directly by KaTeX. Export it as SVG/PNG and include it with \\includegraphics.` });
    }
  }

  body = body.replace(/\\begin\{(verbatim|lstlisting|minted)\}(?:\[[^\]]*\])?(?:\{[^}]*\})?([\s\S]*?)\\end\{\1\}/g, (_, _env: string, code: string) => `\n\n${stash(`<pre><code>${escapeHtml(code.replace(/^\n/, "").replace(/\s+$/, ""))}</code></pre>`)}\n\n`);

  body = body.replace(/\\begin\{thebibliography\}\{[^}]*\}([\s\S]*?)\\end\{thebibliography\}/g, (_, content: string) => {
    const items = content.split(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}/);
    for (let i = 1; i < items.length; i += 2) {
      const key = items[i].trim();
      const text = (items[i + 1] ?? "").trim();
      if (!bibEntries.has(key)) bibEntries.set(key, { key, index: bibEntries.size + 1, html: convertInlineText(text) });
    }
    return "";
  });

  const stashDisplayMath = (latex: string, envName?: string): string => {
    mathBlockCount++;
    const labelMatch = latex.match(/\\label\{([^}]+)\}/);
    const labelKey = labelMatch ? labelMatch[1].trim() : null;
    const normalized = normalizeDisplayMathForKatex(latex, envName);
    const rendered = renderKatexMath(normalized.latex, { displayMode: true, strict: strictMath, macros });
    if (!rendered.ok) diagnostics.push({ level: strictMath ? "error" : "warning", code: "KATEX_DISPLAY_ERROR", message: rendered.error ?? "Failed to render display math", context: latex.trim().slice(0, 140) });
    let idAttr = "";
    let eqBadge = "";
    if (normalized.numbered) {
      equationCounter++;
      const eqId = labelKey ? `ref-${sanitizeId(labelKey)}` : `eq-${equationCounter}`;
      idAttr = ` id="${escapeAttr(eqId)}"`;
      eqBadge = `<span class="eq-number">(${equationCounter})</span>`;
      if (labelKey) labels.set(labelKey, { id: eqId, display: `(${equationCounter})`, kind: "equation" });
    } else if (labelKey) {
      const eqId = `ref-${sanitizeId(labelKey)}`;
      idAttr = ` id="${escapeAttr(eqId)}"`;
      labels.set(labelKey, { id: eqId, display: "*", kind: "equation" });
    }
    return `\n\n${stash(`<div class="math-display"${idAttr}><div class="math-body">${rendered.html}</div>${eqBadge}</div>`)}\n\n`;
  };

  const stashInlineMath = (latex: string): string => {
    mathBlockCount++;
    const rendered = renderKatexMath(latex, { displayMode: false, strict: strictMath, macros });
    if (!rendered.ok) diagnostics.push({ level: strictMath ? "error" : "warning", code: "KATEX_INLINE_ERROR", message: rendered.error ?? "Failed to render inline math", context: latex.trim().slice(0, 120) });
    return stash(`<span class="math-inline">${rendered.html}</span>`);
  };

  for (const env of DISPLAY_MATH_ENVS) {
    const escaped = env.replace("*", "\\*");
    body = body.replace(new RegExp(`\\\\begin\\{${escaped}\\}([\\s\\S]*?)\\\\end\\{${escaped}\\}`, "g"), (_, mathBody: string) => stashDisplayMath(mathBody, env));
  }
  body = body.replace(/\\\[([\s\S]*?)\\\]/g, (_, m: string) => stashDisplayMath(m));
  body = body.replace(/\$\$([\s\S]*?)\$\$/g, (_, m: string) => stashDisplayMath(m));
  body = body.replace(/\\\(([\s\S]*?)\\\)/g, (_, m: string) => stashInlineMath(m));
  body = extractDollarInlineMath(body, stashInlineMath);

  // Convert horizontal rules (\HRule, \rule{...}{...}) before inline/paragraph parsing
  body = body
    .replace(/\\HRule\b/g, () => `\n\n${stash(`<hr class="latex-rule" />`)}\n\n`)
    .replace(/\\rule(?:\[[^\]]*\])?\{[^}]*\}\{[^}]*\}/g, () => `\n\n${stash(`<hr class="latex-rule" />`)}\n\n`);

  function convertInlineText(raw: string): string {
    let s = raw;

    // Handle {\Large ...}, {\Huge \textbf{...}}, {\bfseries ...} using balanced braces
    let fontCursor = 0;
    while (fontCursor < s.length) {
      const m = FONT_SIZE_GROUP_START_RE.exec(s.slice(fontCursor));
      if (!m) break;
      const absStart = fontCursor + m.index;
      const grp = readBraceGroup(s, absStart);
      if (!grp) {
        fontCursor = absStart + m[0].length;
        continue;
      }
      const cmd = m[1];
      const innerRaw = grp.content.slice(m[0].length - 1).trim();
      const inner = convertInlineText(innerRaw);
      const sizeClass =
        cmd === "Huge" || cmd === "huge"
          ? "latex-size-huge"
          : cmd === "LARGE" || cmd === "Large"
            ? "latex-size-large"
            : cmd === "large"
              ? "latex-size-md"
              : cmd === "small" || cmd === "footnotesize" || cmd === "scriptsize" || cmd === "tiny"
                ? "latex-size-small"
                : cmd === "bfseries"
                  ? "latex-weight-bold"
                  : cmd === "itshape"
                    ? "latex-style-italic"
                    : "";
      const replacement = sizeClass ? stash(`<span class="${sizeClass}">${inner}</span>`) : inner;
      s = s.slice(0, absStart) + replacement + s.slice(grp.endIdx);
      fontCursor = absStart + replacement.length;
    }

    // Handle \hfill line-by-line so multi-line blocks (e.g. inside multicols or practice lists) align properly
    if (s.includes("\\hfill")) {
      const lines = s.split(/\\\\(?:\[[^\]]*\])?/);
      if (lines.length > 1) {
        return lines.map((line) => convertInlineText(line.trim())).filter(Boolean).join("<br />");
      }
      const trimmedLine = s.trim();
      if (trimmedLine.startsWith("\\hfill")) {
        const rest = convertInlineText(trimmedLine.replace(/^\\hfill\b\s*/, ""));
        return `<span class="latex-hfill-row"><span></span><span class="latex-hfill-right">${rest}</span></span>`;
      }
      const parts = trimmedLine.split(/\\hfill\b/).map((p) => p.trim());
      if (parts.length === 2 && parts[0] && parts[1]) {
        const left = convertInlineText(parts[0]);
        const right = convertInlineText(parts[1]);
        return `<span class="latex-hfill-row"><span>${left}</span><span class="latex-hfill-right">${right}</span></span>`;
      }
      s = s.replace(/\\hfill\b/g, " ");
    }

    s = s
      .replace(/\\\$/g, stash("$"))
      .replace(/\\%/g, stash("%"))
      .replace(/\\&/g, stash("&amp;"))
      .replace(/\\#/g, stash("#"))
      .replace(/\\_/g, stash("_"))
      .replace(/\\\{/g, stash("{"))
      .replace(/\\\}/g, stash("}"))
      .replace(/\\textbackslash(?:\{\})?/g, stash("\\"))
      .replace(/\\qquad\b/g, stash('<span class="latex-qquad" aria-hidden="true"></span>'))
      .replace(/\\quad\b/g, stash('<span class="latex-quad" aria-hidden="true"></span>'))
      .replace(/\\(?:Huge|huge|LARGE|Large|large|normalsize|small|footnotesize|scriptsize|tiny)\b/g, "")
      .replace(/~/g, "&nbsp;")
      .replace(/---/g, "&mdash;")
      .replace(/--/g, "&ndash;")
      .replace(/``/g, "&ldquo;")
      .replace(/''/g, "&rdquo;")
      .replace(/\\\\(?:\[[^\]]*\])?/g, "<br />");

    s = replaceCommandWithTwoArgs(s, "href", (url, label) => `<a href="${escapeAttr(sanitizeUrl(url))}">${convertInlineText(label)}</a>`);
    s = replaceCommandWithOneArg(s, "url", (url) => `<a href="${escapeAttr(sanitizeUrl(url))}">${escapeHtml(url)}</a>`);
    s = replaceCommandWithOneArg(s, "textbf", (c) => `<strong>${convertInlineText(c)}</strong>`);
    s = replaceCommandWithOneArg(s, "textit", (c) => `<em>${convertInlineText(c)}</em>`);
    s = replaceCommandWithOneArg(s, "emph", (c) => `<em>${convertInlineText(c)}</em>`);
    s = replaceCommandWithOneArg(s, "texttt", (c) => `<code>${escapeHtml(c)}</code>`);
    s = replaceCommandWithOneArg(s, "underline", (c) => `<u>${convertInlineText(c)}</u>`);
    s = replaceCommandWithOneArg(s, "textsc", (c) => `<span style="font-variant: small-caps">${convertInlineText(c)}</span>`);
    s = replaceCommandWithOneArg(s, "textrm", (c) => convertInlineText(c));
    s = replaceCommandWithOneArg(s, "textsf", (c) => convertInlineText(c));
    s = replaceCommandWithOneArg(s, "text", (c) => convertInlineText(c));
    s = replaceCommandWithOneArg(s, "footnote", (c) => stash(`<sup class="latex-footnote" title="${escapeAttr(cleanLatexPlainText(c))}">[*]</sup>`));
    s = s.replace(/\\label\{([^}]+)\}/g, "");
    s = s.replace(/<br \/>/g, stash("<br />"))
      .replace(/<(strong|em|code|u|a|span)\b([^>]*)>/g, (m) => stash(m))
      .replace(/<\/(strong|em|code|u|a|span)>/g, (m) => stash(m))
      .replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return s;
  }

  body = body.replace(/\\begin\{figure\*?\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{figure\*?\}/g, (_, figBody: string) => {
    figureCounter++;
    const labelMatch = figBody.match(/\\label\{([^}]+)\}/);
    const labelKey = labelMatch ? labelMatch[1].trim() : null;
    const figId = labelKey ? `ref-${sanitizeId(labelKey)}` : `fig-${figureCounter}`;
    if (labelKey) labels.set(labelKey, { id: figId, display: `${figureCounter}`, kind: "figure" });
    const imgMatch = figBody.match(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/);
    const captionMatch = extractCommandArg(figBody, "caption");
    let imgHtml = "";
    if (imgMatch) {
      const rawImgPath = imgMatch[1].trim().replace(/^\.\//, "");
      const resolvedUrl = resolveAssetUrl(rawImgPath, options.assetUrls);
      if (resolvedUrl) imgHtml = `<img src="${escapeAttr(resolvedUrl)}" alt="${escapeAttr(captionMatch ? cleanLatexPlainText(captionMatch) : `Figure ${figureCounter}`)}" loading="lazy" />`;
      else { diagnostics.push({ level: "warning", code: "MISSING_FIGURE_ASSET", message: `Figure asset could not be resolved: ${rawImgPath}` }); imgHtml = `<div class="math-error-badge">Missing figure: ${escapeHtml(rawImgPath)}</div>`; }
    }
    const captionHtml = captionMatch ? `<figcaption><strong>Figure ${figureCounter}:</strong> ${convertInlineText(captionMatch)}</figcaption>` : `<figcaption><strong>Figure ${figureCounter}</strong></figcaption>`;
    return `\n\n${stash(`<figure class="latex-figure" id="${escapeAttr(figId)}">${imgHtml}${captionHtml}</figure>`)}\n\n`;
  });

  body = body.replace(/\\begin\{table\*?\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{table\*?\}/g, (_, tblBody: string) => {
    tableCounter++;
    const labelMatch = tblBody.match(/\\label\{([^}]+)\}/);
    const labelKey = labelMatch ? labelMatch[1].trim() : null;
    const tblId = labelKey ? `ref-${sanitizeId(labelKey)}` : `table-${tableCounter}`;
    if (labelKey) labels.set(labelKey, { id: tblId, display: `${tableCounter}`, kind: "table" });
    const captionMatch = extractCommandArg(tblBody, "caption");
    const tabMatch = tblBody.match(/\\begin\{tabular\}(?:\{[^}]*\})?([\s\S]*?)\\end\{tabular\}/);
    const innerTable = tabMatch ? renderTabular(tabMatch[1], convertInlineText) : "";
    const captionHtml = captionMatch ? `<figcaption style="margin-top:0.5rem;font-size:0.9rem;color:var(--text-secondary)"><strong>Table ${tableCounter}:</strong> ${convertInlineText(captionMatch)}</figcaption>` : "";
    return `\n\n${stash(`<figure id="${escapeAttr(tblId)}"><div class="table-scroll">${innerTable}</div>${captionHtml}</figure>`)}\n\n`;
  });

  body = body.replace(/\\begin\{tabular\}(?:\{[^}]*\})?([\s\S]*?)\\end\{tabular\}/g, (_, content: string) => `\n\n${stash(`<div class="table-scroll">${renderTabular(content, convertInlineText)}</div>`)}\n\n`);

  function processCustomBoxEnv(
    input: string,
    envName: string,
    className: string,
    defaultTitle?: string
  ): string {
    let text = input;
    const marker = `\\begin{${envName}}`;
    let startIdx: number;
    while ((startIdx = text.indexOf(marker)) !== -1) {
      let idx = startIdx + marker.length;
      let boxTitle = "";
      const wsIdx = skipWs(text, idx);
      if (text[wsIdx] === "{") {
        const grp = readBraceGroup(text, wsIdx);
        if (grp) {
          boxTitle = grp.content.trim();
          idx = grp.endIdx;
        }
      } else if (text[wsIdx] === "[") {
        const opt = readBracketGroup(text, wsIdx);
        if (opt) {
          boxTitle = opt.content.trim();
          idx = opt.endIdx;
        }
      }
      const end = findMatchingEnvEnd(text, envName, idx);
      if (!end) {
        diagnostics.push({
          level: "warning",
          code: "UNCLOSED_ENVIRONMENT",
          message: `Unclosed \\begin{${envName}} environment.`,
        });
        break;
      }
      const inner = processBlocks(text.slice(idx, end.endStart));
      const renderedTitle = boxTitle || defaultTitle || "";
      const headerHtml = renderedTitle
        ? `<div class="${className}-header">${convertInlineText(renderedTitle)}</div>`
        : "";
      const html = `<section class="${className}">${headerHtml}<div class="${className}-body">${renderParagraphsAndSections(inner)}</div></section>`;
      text = text.slice(0, startIdx) + `\n\n${stash(html)}\n\n` + text.slice(end.endFinish);
    }
    return text;
  }

  function processMulticols(input: string): string {
    let text = input;
    const marker = "\\begin{multicols}";
    let startIdx: number;
    while ((startIdx = text.indexOf(marker)) !== -1) {
      let idx = startIdx + marker.length;
      let cols = 2;
      const wsIdx = skipWs(text, idx);
      if (text[wsIdx] === "{") {
        const grp = readBraceGroup(text, wsIdx);
        if (grp) {
          cols = Math.max(1, Math.min(4, Number(grp.content.trim()) || 2));
          idx = grp.endIdx;
        }
      }
      const end = findMatchingEnvEnd(text, "multicols", idx);
      if (!end) break;
      const rawInner = text.slice(idx, end.endStart);
      const colParts = rawInner.split(/\\columnbreak\b/).map((p) => p.trim()).filter(Boolean);
      const colsHtml = colParts
        .map((part) => `<div class="latex-multicol-col">${renderParagraphsAndSections(processBlocks(part))}</div>`)
        .join("");
      text =
        text.slice(0, startIdx) +
        `\n\n${stash(`<div class="latex-multicols" data-cols="${cols}">${colsHtml}</div>`)}\n\n` +
        text.slice(end.endFinish);
    }
    return text;
  }

  function processAlignEnv(input: string, envName: "flushright" | "flushleft" | "center"): string {
    let text = input;
    const marker = `\\begin{${envName}}`;
    let startIdx: number;
    while ((startIdx = text.indexOf(marker)) !== -1) {
      const idx = startIdx + marker.length;
      const end = findMatchingEnvEnd(text, envName, idx);
      if (!end) break;
      const inner = processBlocks(text.slice(idx, end.endStart));
      const html = `<div class="latex-${envName}">${renderParagraphsAndSections(inner)}</div>`;
      text = text.slice(0, startIdx) + `\n\n${stash(html)}\n\n` + text.slice(end.endFinish);
    }
    return text;
  }

  function processLists(input: string, envName: string, tag: "ul" | "ol"): string {
    let text = input;
    const marker = `\\begin{${envName}}`;
    let startIdx: number;
    while ((startIdx = text.indexOf(marker)) !== -1) {
      let idx = startIdx + marker.length;
      let labelTemplate: string | null = null;
      const wsIdx = skipWs(text, idx);
      if (text[wsIdx] === "[") {
        const opt = readBracketGroup(text, wsIdx);
        if (opt) {
          labelTemplate = opt.content.trim();
          idx = opt.endIdx;
        }
      }
      const end = findMatchingEnvEnd(text, envName, idx);
      if (!end) break;
      const rawList = processLists(
        processLists(text.slice(idx, end.endStart), "itemize", "ul"),
        "enumerate",
        "ol"
      );
      // Capture optional per-item \item[label] labels cleanly
      const parts = rawList.split(/\\item(?:\[([^\]]*)\])?\s*/);
      const items: Array<{ customLabel: string | null; content: string }> = [];
      for (let i = 1; i < parts.length; i += 2) {
        const itemLabel = parts[i]?.trim() || null;
        const itemContent = (parts[i + 1] ?? "").trim();
        if (itemContent) items.push({ customLabel: itemLabel, content: itemContent });
      }
      const useCustomLabels =
        Boolean(labelTemplate) || items.some((it) => Boolean(it.customLabel));
      const listClass = useCustomLabels ? ' class="latex-list-custom"' : "";
      const liHtml = items
        .map((it, idx0) => {
          const bodyHtml = renderParagraphsAndSections(it.content, true);
          if (useCustomLabels) {
            const labelText =
              it.customLabel ??
              (labelTemplate ? formatCustomListCounter(labelTemplate, idx0 + 1) : `${idx0 + 1}.`);
            return `<li><span class="latex-list-label">${escapeHtml(labelText)}</span><div class="latex-list-content">${bodyHtml}</div></li>`;
          }
          return `<li>${bodyHtml}</li>`;
        })
        .join("");
      text = text.slice(0, startIdx) + `\n\n${stash(`<${tag}${listClass}>${liHtml}</${tag}>`)}\n\n` + text.slice(end.endFinish);
    }
    return text;
  }

  function processBlocks(input: string): string {
    let text = input;

    // Proof environment
    let proofStart: number;
    while ((proofStart = text.indexOf("\\begin{proof}")) !== -1) {
      let idx = proofStart + "\\begin{proof}".length;
      let customTitle = "প্রমাণ (Proof)";
      const wsIdx = skipWs(text, idx);
      if (text[wsIdx] === "[") { const opt = readBracketGroup(text, wsIdx); if (opt) { customTitle = opt.content.trim(); idx = opt.endIdx; } }
      const end = findMatchingEnvEnd(text, "proof", idx);
      if (!end) { diagnostics.push({ level: "error", code: "UNCLOSED_ENVIRONMENT", message: "Unclosed \\begin{proof} environment." }); break; }
      const inner = processBlocks(text.slice(idx, end.endStart));
      text = text.slice(0, proofStart) + `\n\n${stash(`<div class="math-proof"><div class="math-proof-title">${convertInlineText(customTitle)}.</div><div class="math-proof-body">${renderParagraphsAndSections(inner)}</div><span class="math-proof-qed" aria-hidden="true">&#9633;</span></div>`)}\n\n` + text.slice(end.endFinish);
    }

    // Theorem-like environments
    for (const [envName, meta] of Object.entries(MATH_ENV_LABELS)) {
      const marker = `\\begin{${envName}}`;
      let startIdx: number;
      while ((startIdx = text.indexOf(marker)) !== -1) {
        let idx = startIdx + marker.length;
        let optionalName: string | null = null;
        const wsIdx = skipWs(text, idx);
        if (text[wsIdx] === "[") { const opt = readBracketGroup(text, wsIdx); if (opt) { optionalName = opt.content.trim(); idx = opt.endIdx; } }
        const end = findMatchingEnvEnd(text, envName, idx);
        if (!end) { diagnostics.push({ level: "error", code: "UNCLOSED_ENVIRONMENT", message: `Unclosed \\begin{${envName}} environment.` }); break; }
        let inner = text.slice(idx, end.endStart);
        const labelMatch = inner.match(/\\label\{([^}]+)\}/);
        const labelKey = labelMatch ? labelMatch[1].trim() : null;
        if (labelMatch) inner = inner.replace(labelMatch[0], "");
        const count = (envCounters.get(meta.label) ?? 0) + 1;
        envCounters.set(meta.label, count);
        const envId = labelKey ? `ref-${sanitizeId(labelKey)}` : `${meta.label.toLowerCase()}-${count}`;
        if (labelKey) labels.set(labelKey, { id: envId, display: `${meta.label} ${count}`, kind: "theorem" });
        const headerTitle = optionalName ? `<span>(${convertInlineText(optionalName)})</span>` : "";
        text = text.slice(0, startIdx) + `\n\n${stash(`<section class="math-env env-${meta.style}" id="${escapeAttr(envId)}"><div class="math-env-header"><span class="math-env-label">${meta.label} ${count}</span>${headerTitle}</div><div class="math-env-body">${renderParagraphsAndSections(processBlocks(inner))}</div></section>`)}\n\n` + text.slice(end.endFinish);
      }
    }

    // Custom Overleaf boxes & layout environments
    text = processCustomBoxEnv(text, "formulabox", "latex-formulabox");
    text = processCustomBoxEnv(text, "examplebox", "latex-examplebox");
    text = processMulticols(text);
    text = processAlignEnv(text, "flushright");
    text = processAlignEnv(text, "flushleft");
    text = processAlignEnv(text, "center");

    text = text.replace(/\\begin\{(?:quote|quotation)\}([\s\S]*?)\\end\{(?:quote|quotation)\}/g, (_, qBody: string) => `\n\n${stash(`<blockquote>${renderParagraphsAndSections(processBlocks(qBody))}</blockquote>`)}\n\n`);
    text = processLists(text, "itemize", "ul");
    text = processLists(text, "enumerate", "ol");
    return text;
  }

  function renderParagraphsAndSections(chunk: string, insideList = false): string {
    let s = chunk;
    // Single-pass left-to-right scan preserves exact document order in Table of Contents!
    const headingRe = /\\(section|subsection|subsubsection)(\*?)\s*\{/;
    let cursor = 0;
    while (cursor < s.length) {
      const m = headingRe.exec(s.slice(cursor));
      if (!m) break;
      const absStart = cursor + m.index;
      const cmd = m[1];
      const tag: "h2" | "h3" | "h4" = cmd === "section" ? "h2" : cmd === "subsection" ? "h3" : "h4";
      const level: 2 | 3 | 4 = cmd === "section" ? 2 : cmd === "subsection" ? 3 : 4;
      const openIdx = s.indexOf("{", absStart);
      const grp = readBraceGroup(s, openIdx);
      if (!grp) { cursor = absStart + m[0].length; continue; }
      const rawHeading = grp.content.trim();
      const plainHeading = cleanLatexPlainText(
        restoreTokens(rawHeading)
          .replace(/<math[\s\S]*?<\/math>/gi, " ")
          .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
          .replace(/<[^>]+>/g, "")
      );
      let afterIdx = grp.endIdx;
      const trailingLabel = s.slice(afterIdx).match(/^\s*\\label\{([^}]+)\}/);
      let id = headingId(plainHeading, seenHeadingIds);
      if (trailingLabel) {
        id = `ref-${sanitizeId(trailingLabel[1].trim())}`;
        labels.set(trailingLabel[1].trim(), { id, display: plainHeading, kind: "section" });
        afterIdx += trailingLabel[0].length;
      }
      toc.push({ id, text: plainHeading, level });
      const replacement = `\n\n${stash(`<${tag} id="${escapeAttr(id)}">${convertInlineText(rawHeading)}</${tag}>`)}\n\n`;
      s = s.slice(0, absStart) + replacement + s.slice(afterIdx);
      cursor = absStart + replacement.length;
    }

    return s.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((block) => {
      if (/^@@LATEX_TOKEN_\d+@@$/.test(block)) return block;
      const inline = convertInlineText(block);
      if (!inline.trim()) return "";
      return insideList ? inline : `<p>${inline}</p>`;
    }).filter(Boolean).join("\n");
  }

  let html = renderParagraphsAndSections(processBlocks(body));
  if (bibEntries.size > 0) {
    const ordered = Array.from(bibEntries.values()).sort((a, b) => a.index - b.index);
    html += `\n<section class="latex-bibliography"><h2>References</h2><ol>${ordered.map((e) => `<li id="bib-${escapeAttr(sanitizeId(e.key))}">[${e.index}] ${e.html}</li>`).join("\n")}</ol></section>`;
  }
  html = restoreTokens(html);

  html = html.replace(/\\eqref\{([^}]+)\}/g, (_, rawKey: string) => {
    const target = labels.get(rawKey.trim());
    if (!target) { diagnostics.push({ level: "warning", code: "UNRESOLVED_REF", message: `Unresolved \\eqref{${rawKey.trim()}}` }); return `<span class="latex-ref">(?)</span>`; }
    return `<a class="latex-ref" href="#${escapeAttr(target.id)}">${escapeHtml(target.display)}</a>`;
  });

  html = html.replace(/\\(ref|autoref|cref|Cref)\{([^}]+)\}/g, (_, cmd: string, rawKey: string) => {
    const target = labels.get(rawKey.trim());
    if (!target) { diagnostics.push({ level: "warning", code: "UNRESOLVED_REF", message: `Unresolved \\${cmd}{${rawKey.trim()}}` }); return `<span class="latex-ref">[?]</span>`; }
    const isAuto = cmd !== "ref";
    const labelText = isAuto
      ? target.display
      : target.kind === "equation"
        ? target.display.replace(/[()]/g, "")
        : target.kind === "theorem"
          ? target.display.replace(/^[A-Za-z]+\s+/, "")
          : target.display;
    return `<a class="latex-ref" href="#${escapeAttr(target.id)}">${escapeHtml(labelText)}</a>`;
  });

  html = html.replace(/\\cite(?:\[[^\]]*\])?\{([^}]+)\}/g, (_, rawKeys: string) => {
    const links = rawKeys.split(",").map((k) => k.trim()).filter(Boolean).map((key) => {
      const entry = bibEntries.get(key);
      if (!entry) { diagnostics.push({ level: "warning", code: "UNRESOLVED_CITE", message: `Unresolved citation key: ${key}` }); return `?`; }
      return `<a class="latex-cite" href="#bib-${escapeAttr(sanitizeId(key))}">${entry.index}</a>`;
    });
    return `[${links.join(", ")}]`;
  });

  const safeHtml = sanitizeArticleHtml(html);
  const plainText = safeHtml
    .replace(/<math[\s\S]*?<\/math>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!excerpt && plainText) excerpt = plainText.slice(0, 220).trimEnd() + (plainText.length > 220 ? "…" : "");

  return {
    title, excerpt, html: safeHtml, plainText, toc,
    readingTimeMinutes: estimateReadingTime(safeHtml),
    diagnostics, macroCount: Object.keys(macros).length, mathBlockCount,
    equationCount: equationCounter, hasFatalErrors: diagnostics.some((d) => d.level === "error"),
  };
}

function extractDollarInlineMath(input: string, stashInlineMath: (latex: string) => string): string {
  let out = "";
  let i = 0;
  while (i < input.length) {
    if (input[i] === "$" && !isEscaped(input, i) && input[i + 1] !== "$") {
      let j = i + 1;
      while (j < input.length) {
        if (input[j] === "$" && !isEscaped(input, j)) break;
        if (input[j] === "\n" && input[j + 1] === "\n") { j = input.length; break; }
        j++;
      }
      if (j < input.length && input[j] === "$") {
        const inner = input.slice(i + 1, j);
        if (inner.trim().length > 0) { out += stashInlineMath(inner); i = j + 1; continue; }
      }
    }
    out += input[i++];
  }
  return out;
}

function replaceCommandWithOneArg(input: string, cmd: string, replacer: (arg: string) => string): string {
  const re = new RegExp(`\\\\${cmd}\\s*\\{`);
  let out = input;
  let searchFrom = 0;
  while (searchFrom < out.length) {
    const match = re.exec(out.slice(searchFrom));
    if (!match) break;
    const absStart = searchFrom + match.index;
    const grp = readBraceGroup(out, out.indexOf("{", absStart));
    if (!grp) break;
    const rep = replacer(grp.content);
    out = out.slice(0, absStart) + rep + out.slice(grp.endIdx);
    searchFrom = absStart + rep.length;
  }
  return out;
}

function replaceCommandWithTwoArgs(input: string, cmd: string, replacer: (arg1: string, arg2: string) => string): string {
  const re = new RegExp(`\\\\${cmd}\\s*\\{`);
  let out = input;
  let searchFrom = 0;
  while (searchFrom < out.length) {
    const match = re.exec(out.slice(searchFrom));
    if (!match) break;
    const absStart = searchFrom + match.index;
    const grp1 = readBraceGroup(out, out.indexOf("{", absStart));
    if (!grp1) break;
    const nextIdx = skipWs(out, grp1.endIdx);
    if (out[nextIdx] !== "{") { searchFrom = grp1.endIdx; continue; }
    const grp2 = readBraceGroup(out, nextIdx);
    if (!grp2) break;
    const rep = replacer(grp1.content, grp2.content);
    out = out.slice(0, absStart) + rep + out.slice(grp2.endIdx);
    searchFrom = absStart + rep.length;
  }
  return out;
}

function renderTabular(raw: string, convertInline: (s: string) => string): string {
  const rows = raw.replace(/\\(hline|toprule|midrule|bottomrule|cline\{[^}]*\})/g, "").trim().split(/\\\\(?:\[[^\]]*\])?/).map((r) => r.trim()).filter(Boolean);
  if (rows.length === 0) return "";
  const htmlRows = rows.map((row, rowIdx) => {
    const cells = row.split(/(?<!\\)&/).map((c) => convertInline(c.trim()));
    const tag = rowIdx === 0 ? "th" : "td";
    return `<tr>${cells.map((c) => `<${tag}>${c}</${tag}>`).join("")}</tr>`;
  });
  return htmlRows.length === 1 ? `<table><thead>${htmlRows[0]}</thead></table>` : `<table><thead>${htmlRows[0]}</thead><tbody>${htmlRows.slice(1).join("")}</tbody></table>`;
}

function sanitizeId(raw: string): string { return raw.toLowerCase().replace(/[^a-z0-9:_-]+/g, "-").replace(/^-+|-+$/g, ""); }
function sanitizeUrl(raw: string): string { const t = raw.trim(); return /^(https?:\/\/|mailto:|\/|#)/i.test(t) ? t : "#"; }

function resolveAssetUrl(rawPath: string, assetUrls: Map<string, string> | undefined): string | null {
  if (!assetUrls) return null;
  const clean = rawPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (assetUrls.has(clean)) return assetUrls.get(clean)!;
  for (const ext of [".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif"]) {
    if (assetUrls.has(clean + ext)) return assetUrls.get(clean + ext)!;
  }
  const base = clean.split("/").pop() ?? clean;
  for (const [k, v] of assetUrls.entries()) {
    if (k.endsWith("/" + base) || k === base) return v;
  }
  return null;
}
