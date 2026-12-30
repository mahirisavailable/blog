import fs from "fs/promises";
import path from "path";
import { convertLatexToHtml } from "@/lib/latex/converter";
import { compileLatexToPdf } from "../compiler/tex";

async function main() {
  const mainTexPath = path.resolve("worker/examples/pigeonhole-principle/main.tex");
  const source = await fs.readFile(mainTexPath, "utf8");
  console.log("=== Step 1: Converting Bangla LaTeX -> KaTeX HTML ===");
  const result = convertLatexToHtml(source, { strictMath: true });
  console.log("Title:", result.title);
  console.log("Reading time:", result.readingTimeMinutes, "min");
  console.log("Custom macros:", result.macroCount);
  console.log("Math expressions:", result.mathBlockCount);
  console.log("Numbered equations:", result.equationCount);
  console.log("ToC items:", result.toc.length);
  console.log("Diagnostics:", result.diagnostics);
  if (result.hasFatalErrors) process.exit(1);

  console.log("\n=== Step 2: Compiling PDF with XeLaTeX ===");
  const tmpOut = path.resolve("worker/.tmp/example-test");
  await fs.rm(tmpOut, { recursive: true, force: true });
  await fs.mkdir(tmpOut, { recursive: true });
  await fs.copyFile(mainTexPath, path.join(tmpOut, "main.tex"));
  const compile = await compileLatexToPdf({ workDir: tmpOut, mainTexFile: "main.tex", timeoutMs: 45000 });
  console.log("PDF compile success:", compile.success, `(${compile.durationMs}ms)`);
  if (!compile.success) console.log("PDF compile note:", compile.errorSummary);
  else console.log("PDF path:", compile.pdfPath);
}
void main();
