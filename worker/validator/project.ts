import path from "path";
import type { LatexDiagnostic } from "@/types/database";

const ALLOWED_EXTENSIONS = new Set([".tex", ".sty", ".cls", ".bib", ".bst", ".yaml", ".yml", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif", ".pdf", ".txt", ".md", ".json"]);
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif"]);
const FORBIDDEN_TEX_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\\write18\b/, reason: "Forbidden shell-escape command \\write18 detected." },
  { re: /\\immediate\\write18\b/, reason: "Forbidden \\immediate\\write18 detected." },
  { re: /\\input\{\s*\|/, reason: "Forbidden piped \\input{|...} command detected." },
  { re: /\\openin|\\openout/, reason: "Forbidden file handle primitive detected." },
  { re: /\\catcode\s*`\\/, reason: "Potentially unsafe catcode manipulation detected." },
];

export interface ValidatedFileEntry { path: string; size: number; isImage: boolean; isTex: boolean; }

export function isAllowedRepoPath(relPath: string): boolean {
  if (!relPath || relPath.startsWith("/") || relPath.startsWith("\\")) return false;
  if (relPath.includes("..") || relPath.includes("\0")) return false;
  const normalized = path.posix.normalize(relPath.replace(/\\/g, "/"));
  return !normalized.startsWith("..") && !normalized.startsWith("/");
}

export function validateProjectFiles(entries: Array<{ path: string; size?: number }>, mainTexFile: string, maxTotalBytes: number): { valid: boolean; files: ValidatedFileEntry[]; diagnostics: LatexDiagnostic[] } {
  const diagnostics: LatexDiagnostic[] = [];
  const files: ValidatedFileEntry[] = [];
  let totalBytes = 0;

  if (!isAllowedRepoPath(mainTexFile) || !mainTexFile.endsWith(".tex")) {
    diagnostics.push({ level: "error", code: "INVALID_MAIN_TEX", message: `Invalid main LaTeX file path: ${mainTexFile}` });
    return { valid: false, files, diagnostics };
  }

  for (const entry of entries) {
    if (!isAllowedRepoPath(entry.path)) {
      diagnostics.push({ level: "error", code: "UNSAFE_PATH", message: `Unsafe repository path rejected: ${entry.path}` });
      continue;
    }
    const ext = path.posix.extname(entry.path).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) continue;
    const size = entry.size ?? 0;
    totalBytes += size;
    if (totalBytes > maxTotalBytes) {
      diagnostics.push({ level: "error", code: "REPO_SIZE_LIMIT", message: `Repository exceeds maximum allowed size (${Math.round(maxTotalBytes / (1024 * 1024))} MB).` });
      return { valid: false, files, diagnostics };
    }
    files.push({ path: entry.path.replace(/\\/g, "/"), size, isImage: IMAGE_EXTENSIONS.has(ext), isTex: ext === ".tex" });
  }

  if (!files.some((f) => f.path === mainTexFile)) {
    diagnostics.push({ level: "error", code: "MISSING_MAIN_TEX", message: `Main LaTeX file "${mainTexFile}" was not found in the repository.` });
  }
  return { valid: !diagnostics.some((d) => d.level === "error"), files, diagnostics };
}

export function scanTexSecurity(filePath: string, content: string): LatexDiagnostic[] {
  const diagnostics: LatexDiagnostic[] = [];
  for (const rule of FORBIDDEN_TEX_PATTERNS) {
    if (rule.re.test(content)) diagnostics.push({ level: "error", code: "SECURITY_POLICY_VIOLATION", message: `${filePath}: ${rule.reason}` });
  }
  return diagnostics;
}
