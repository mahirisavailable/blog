import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";

export interface TexCompileOptions { workDir: string; mainTexFile: string; engine?: "xelatex" | "tectonic" | "lualatex" | "pdflatex"; timeoutMs?: number; }
export interface TexCompileResult { success: boolean; pdfPath: string | null; logOutput: string; errorSummary: string | null; durationMs: number; }

export async function compileLatexToPdf(options: TexCompileOptions): Promise<TexCompileResult> {
  const start = Date.now();
  const engine = options.engine ?? (process.env.WORKER_TEX_ENGINE as TexCompileOptions["engine"]) ?? "xelatex";
  const timeoutMs = options.timeoutMs ?? Number(process.env.WORKER_MAX_COMPILE_TIME_MS || 60000);
  const mainAbs = path.resolve(options.workDir, options.mainTexFile);
  if (!mainAbs.startsWith(path.resolve(options.workDir))) {
    return { success: false, pdfPath: null, logOutput: "", errorSummary: "Main LaTeX file resolves outside sandbox directory.", durationMs: Date.now() - start };
  }
  const mainDir = path.dirname(mainAbs);
  const expectedPdf = path.join(mainDir, `${path.basename(mainAbs, ".tex")}.pdf`);

  const runPass = async () => {
    const args = engine === "tectonic"
      ? ["--keep-logs", "--outdir", mainDir, path.basename(mainAbs)]
      : ["-no-shell-escape", "-interaction=nonstopmode", "-halt-on-error", "-file-line-error", `-output-directory=${mainDir}`, path.basename(mainAbs)];
    return new Promise<{ code: number | null; stdout: string; stderr: string; timedOut: boolean }>((resolve) => {
      let stdout = "", stderr = "", timedOut = false;
      const child = spawn(engine, args, {
        cwd: mainDir,
        stdio: ["ignore", "pipe", "pipe"],
        env: {
          NODE_ENV: process.env.NODE_ENV ?? "production",
          PATH: process.env.PATH,
          HOME: process.env.HOME ?? options.workDir,
          USERPROFILE: process.env.USERPROFILE ?? options.workDir,
          TEXMFOUTPUT: mainDir,
          openout_any: "p",
          openin_any: "p",
        },
      });
      const timer = setTimeout(() => { timedOut = true; child.kill("SIGKILL"); }, timeoutMs);
      child.stdout.on("data", (c: Buffer) => { if (stdout.length < 120_000) stdout += c.toString("utf8"); });
      child.stderr.on("data", (c: Buffer) => { if (stderr.length < 40_000) stderr += c.toString("utf8"); });
      child.on("error", (err) => { clearTimeout(timer); resolve({ code: -1, stdout, stderr: `${stderr}\n${err.message}`, timedOut }); });
      child.on("close", (code) => { clearTimeout(timer); resolve({ code, stdout, stderr, timedOut }); });
    });
  };

  const pass1 = await runPass();
  if (pass1.timedOut) return { success: false, pdfPath: null, logOutput: pass1.stdout + pass1.stderr, errorSummary: `LaTeX compilation timed out after ${Math.round(timeoutMs / 1000)}s.`, durationMs: Date.now() - start };
  if (pass1.code !== 0) return { success: false, pdfPath: null, logOutput: pass1.stdout + pass1.stderr, errorSummary: extractError(pass1.stdout + "\n" + pass1.stderr), durationMs: Date.now() - start };

  let finalLog = pass1.stdout + "\n" + pass1.stderr;
  if (engine !== "tectonic") {
    const pass2 = await runPass();
    finalLog += "\n--- PASS 2 ---\n" + pass2.stdout + "\n" + pass2.stderr;
    if (pass2.timedOut || pass2.code !== 0) return { success: false, pdfPath: null, logOutput: finalLog, errorSummary: pass2.timedOut ? "Second pass timed out." : extractError(pass2.stdout + "\n" + pass2.stderr), durationMs: Date.now() - start };
  }

  try {
    const stat = await fs.stat(expectedPdf);
    if (stat.size < 100) return { success: false, pdfPath: null, logOutput: finalLog, errorSummary: "Generated PDF is empty.", durationMs: Date.now() - start };
    return { success: true, pdfPath: expectedPdf, logOutput: finalLog, errorSummary: null, durationMs: Date.now() - start };
  } catch {
    return { success: false, pdfPath: null, logOutput: finalLog, errorSummary: "No PDF output file was produced.", durationMs: Date.now() - start };
  }
}

function extractError(log: string): string {
  const hits = log.split(/\r?\n/).filter((l) => l.startsWith("!") || /\.tex:\d+:/.test(l) || /Emergency stop|Fatal error|not recognized/i.test(l));
  return hits.length > 0 ? hits.slice(0, 6).join(" | ").slice(0, 600) : log.trim().slice(-400) || "Unknown LaTeX error.";
}
