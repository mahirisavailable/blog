export function cn(...inputs: Array<string | undefined | null | false>): string {
  return inputs.filter(Boolean).join(" ");
}

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/['"`]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "article"
  );
}

export function headingId(text: string, seen: Map<string, number>): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\u0980-\u09FFa-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const clean = base || "section";
  const count = seen.get(clean) ?? 0;
  seen.set(clean, count + 1);
  return count === 0 ? clean : `${clean}-${count + 1}`;
}

/**
 * Cleans LaTeX inline markup & escapes into readable plain text for excerpts,
 * metadata descriptions, and Table of Contents labels.
 */
export function cleanLatexPlainText(input: string): string {
  if (!input) return "";
  let s = input;
  // Unwrap common inline LaTeX formatting commands (repeat for simple nesting)
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(
      /\\(?:textbf|textit|emph|texttt|underline|textsc|textrm|textsf|text|mbox)\{([^{}]*)\}/g,
      "$1"
    );
  }
  s = s
    .replace(/\\(?:begin|end)\{(?:flushright|flushleft|center|formulabox|examplebox|multicols)\}(?:\{[^}]*\})?/g, " ")
    .replace(/\\(?:HRule|rule\{[^}]*\}\{[^}]*\}|hfill|columnbreak|noindent|newpage|clearpage)\b/g, " ")
    .replace(/\\(?:Huge|huge|LARGE|Large|large|normalsize|small|footnotesize|scriptsize|tiny|bfseries|itshape|mdseries)\b/g, "")
    .replace(/\\qquad\b/g, " ")
    .replace(/\\quad\b/g, " ")
    .replace(/\\&/g, "&")
    .replace(/\\\$/g, "$")
    .replace(/\\%/g, "%")
    .replace(/\\#/g, "#")
    .replace(/\\_/g, "_")
    .replace(/\\\{/g, "{")
    .replace(/\\\}/g, "}")
    .replace(/~/g, " ")
    .replace(/---/g, "—")
    .replace(/--/g, "–")
    .replace(/``/g, "“")
    .replace(/''/g, "”")
    .replace(/\\,/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return s;
}

export function formatDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "Draft";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

export function formatDateTime(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "—";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

export function estimateReadingTime(text: string): number {
  if (!text.trim()) return 1;
  const displayMathCount = (text.match(/class="math-display"/g) ?? []).length;
  // Strip KaTeX MathML/SVG duplicate markup before counting readable words
  const plain = text
    .replace(/<math[\s\S]*?<\/math>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<span class="katex-html"[^>]*>[\s\S]*?<\/span>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = plain ? plain.split(" ").length : 0;
  return Math.max(1, Math.round(words / 170 + (displayMathCount * 10) / 60));
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + "…";
}

export function shortSha(sha: string | null | undefined): string {
  return sha ? sha.slice(0, 7) : "—";
}

export function storagePublicUrl(bucket: string, path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!baseUrl) return null;
  return `${baseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${bucket}/${path.replace(/^\/+/, "")}`;
}
