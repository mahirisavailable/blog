import crypto from "crypto";

export interface GitHubRepoInfo { id: number; owner: string; name: string; default_branch: string; private: boolean; html_url: string; }
export interface GitHubTreeEntry { path: string; mode: string; type: "blob" | "tree"; sha: string; size?: number; }

export function verifyGitHubWebhookSignature(rawBody: Buffer, signatureHeader: string | null, secret: string | undefined): boolean {
  if (!secret || !signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const expectedHex = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(`sha256=${expectedHex}`, "utf8");
  const actualBuf = Buffer.from(signatureHeader.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function githubHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "mahir-math-blog-publisher",
  };
  const auth = token ?? process.env.GITHUB_TOKEN;
  if (auth && auth !== "ghp_your_readonly_contents_token") headers.Authorization = `Bearer ${auth}`;
  return headers;
}

export async function fetchGitHubRepoInfo(owner: string, repo: string, token?: string): Promise<GitHubRepoInfo> {
  const res = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, { headers: githubHeaders(token), cache: "no-store" });
  if (!res.ok) throw new Error(`GitHub repository lookup failed (${res.status}): ${owner}/${repo}`);
  const data = (await res.json()) as { id: number; name: string; owner: { login: string }; default_branch: string; private: boolean; html_url: string; };
  return { id: data.id, owner: data.owner.login, name: data.name, default_branch: data.default_branch, private: data.private, html_url: data.html_url };
}

export async function fetchGitHubCommitSha(owner: string, repo: string, branch: string, token?: string): Promise<string> {
  const res = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(branch)}`, { headers: githubHeaders(token), cache: "no-store" });
  if (!res.ok) throw new Error(`GitHub commit lookup failed (${res.status}): ${owner}/${repo}@${branch}`);
  return ((await res.json()) as { sha: string }).sha;
}

export async function fetchGitHubTree(owner: string, repo: string, commitSha: string, token?: string): Promise<GitHubTreeEntry[]> {
  const res = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(commitSha)}?recursive=1`, { headers: githubHeaders(token), cache: "no-store" });
  if (!res.ok) throw new Error(`GitHub tree fetch failed (${res.status}): ${owner}/${repo}@${commitSha}`);
  const data = (await res.json()) as { tree: GitHubTreeEntry[]; truncated?: boolean };
  if (data.truncated) throw new Error("Repository tree is truncated; repository exceeds safe size limit.");
  return data.tree;
}

export async function fetchGitHubBlob(owner: string, repo: string, filePath: string, commitSha: string, token?: string): Promise<Buffer> {
  const encodedPath = filePath.split("/").map((s) => encodeURIComponent(s)).join("/");
  const res = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(commitSha)}`, { headers: { ...githubHeaders(token), Accept: "application/vnd.github.raw+json" }, cache: "no-store" });
  if (!res.ok) throw new Error(`GitHub file fetch failed (${res.status}): ${filePath}`);
  return Buffer.from(await res.arrayBuffer());
}
