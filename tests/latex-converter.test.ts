import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { convertLatexToHtml } from "@/lib/latex/converter";

describe("LaTeX -> KaTeX HTML converter", () => {
  it("converts the real Bangla Pigeonhole Principle article with zero fatal errors", () => {
    const texPath = path.resolve(
      "worker/examples/pigeonhole-principle/main.tex"
    );
    const source = fs.readFileSync(texPath, "utf8");
    const result = convertLatexToHtml(source, { strictMath: true });

    expect(result.hasFatalErrors).toBe(false);
    expect(result.title).toContain("কবুতরখোপ নীতি");
    expect(result.macroCount).toBeGreaterThanOrEqual(2);
    expect(result.mathBlockCount).toBeGreaterThan(8);
    expect(result.equationCount).toBeGreaterThanOrEqual(2);
    expect(result.toc.length).toBeGreaterThanOrEqual(4);

    // Preserves Bangla text
    expect(result.html).toContain("কবুতরখোপ নীতি");
    expect(result.html).toContain("প্রমাণ");

    // Renders KaTeX markup
    expect(result.html).toContain("katex");
    expect(result.html).toContain("math-display");
    expect(result.html).toContain("math-env");
    expect(result.html).toContain("math-proof");

    // Resolves cross-references and citations
    expect(result.html).toContain('href="#ref-eq:contradiction"');
    expect(result.html).toContain('href="#ref-thm:gen-php"');
    expect(result.html).toContain('href="#bib-aigner2018proofs"');

    // Renders tables
    expect(result.html).toContain("<table");
    expect(result.html).toContain("সমান জন্মদিন");
  });

  it("reports fatal errors in strict mode for unsupported math commands instead of silently discarding", () => {
    const badTex = `
      \\begin{document}
      \\section{Broken}
      Here is broken math: $\\totallyUnknownCmdXYZ{a}{b}$
      \\end{document}
    `;
    const result = convertLatexToHtml(badTex, { strictMath: true });
    expect(result.hasFatalErrors).toBe(true);
    expect(result.diagnostics.some((d) => d.code === "KATEX_INLINE_ERROR")).toBe(
      true
    );
  });

  it("flags unsupported tikzpicture environments in strict mode", () => {
    const tikzTex = `
      \\begin{document}
      \\begin{tikzpicture}
      \\draw (0,0) -- (1,1);
      \\end{tikzpicture}
      \\end{document}
    `;
    const result = convertLatexToHtml(tikzTex, { strictMath: true });
    expect(result.hasFatalErrors).toBe(true);
    expect(
      result.diagnostics.some((d) => d.code === "UNSUPPORTED_ENVIRONMENT")
    ).toBe(true);
  });

  it("resolves \\input files and figure asset URLs safely", () => {
    const files = new Map<string, string>([
      ["sections/intro.tex", "এটি ইনক্লুড করা অংশ: $\\int_0^1 x^2\\,dx = \\frac{1}{3}$"],
    ]);
    const assets = new Map<string, string>([
      ["figures/diagram.png", "https://cdn.example.com/diagram.png"],
    ]);
    const main = `
      \\begin{document}
      \\input{sections/intro}
      \\begin{figure}
      \\includegraphics[width=0.5\\textwidth]{figures/diagram}
      \\caption{একটি চিত্র}
      \\end{figure}
      \\end{document}
    `;
    const result = convertLatexToHtml(main, {
      strictMath: true,
      files,
      assetUrls: assets,
    });
    expect(result.hasFatalErrors).toBe(false);
    expect(result.html).toContain("এটি ইনক্লুড করা অংশ");
    expect(result.html).toContain("https://cdn.example.com/diagram.png");
    expect(result.html).toContain("একটি চিত্র");
  });

  it("strips dangerous raw HTML/scripts injected inside LaTeX text", () => {
    const xssTex = `
      \\begin{document}
      Hello <script>alert(1)</script> \\href{javascript:alert(2)}{click}
      \\end{document}
    `;
    const result = convertLatexToHtml(xssTex, { strictMath: false });
    expect(result.html).not.toContain("<script");
    expect(result.html).not.toContain("javascript:");
  });
});
