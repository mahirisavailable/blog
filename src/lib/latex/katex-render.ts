import katex, { type KatexOptions } from "katex";

export interface MathRenderResult { html: string; ok: boolean; error?: string; }

const DEFAULT_MACROS: Record<string, string> = {
  "\\RR": "\\mathbb{R}", "\\NN": "\\mathbb{N}", "\\ZZ": "\\mathbb{Z}", "\\QQ": "\\mathbb{Q}",
  "\\CC": "\\mathbb{C}", "\\FF": "\\mathbb{F}", "\\EE": "\\mathbb{E}", "\\PP": "\\mathbb{P}",
  "\\eps": "\\varepsilon", "\\floor": "\\left\\lfloor #1 \\right\\rfloor", "\\ceil": "\\left\\lceil #1 \\right\\rceil",
  "\\abs": "\\left| #1 \\right|", "\\norm": "\\left\\| #1 \\right\\|", "\\set": "\\left\\{ #1 \\right\\}",
  "\\paren": "\\left( #1 \\right)", "\\dd": "\\,\\mathrm{d}",
};

export function renderKatexMath(latex: string, options: { displayMode: boolean; strict?: boolean; macros?: Record<string, string>; }): MathRenderResult {
  const trimmed = latex.trim();
  if (!trimmed) return { html: "", ok: true };
  const katexOptions: KatexOptions = {
    displayMode: options.displayMode,
    throwOnError: Boolean(options.strict),
    strict: options.strict ? "warn" : "ignore",
    trust: false,
    output: "htmlAndMathml",
    macros: { ...DEFAULT_MACROS, ...(options.macros ?? {}) },
  };
  try {
    return { html: katex.renderToString(trimmed, katexOptions), ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      html: `<span class="math-error-badge" title="${escapeAttr(message)}">Math error: ${escapeHtml(trimmed.slice(0, 80))}${trimmed.length > 80 ? "…" : ""}</span>`,
      ok: false,
      error: message,
    };
  }
}

export function normalizeDisplayMathForKatex(raw: string, envName?: string): { latex: string; numbered: boolean } {
  let body = raw.trim().replace(/\\label\{[^}]*\}/g, "");
  const hasNoNumber = /\\(nonumber|notag)\b/.test(body);
  body = body.replace(/\\(nonumber|notag)\b/g, "").trim();
  if (!envName) return { latex: body, numbered: false };
  const starred = envName.endsWith("*");
  const baseEnv = starred ? envName.slice(0, -1) : envName;
  if (baseEnv === "align" || baseEnv === "alignat" || baseEnv === "flalign" || baseEnv === "eqnarray") {
    return { latex: `\\begin{aligned}\n${body}\n\\end{aligned}`, numbered: !starred && !hasNoNumber };
  }
  if (baseEnv === "gather" || baseEnv === "multline") {
    return { latex: `\\begin{gathered}\n${body}\n\\end{gathered}`, numbered: !starred && !hasNoNumber };
  }
  return { latex: body, numbered: !starred && !hasNoNumber };
}

export function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function escapeAttr(str: string): string {
  return escapeHtml(str);
}
