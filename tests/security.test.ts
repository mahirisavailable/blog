import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { verifyGitHubWebhookSignature } from "@/lib/github/client";
import { sanitizePlainText } from "@/lib/utils/sanitize";
import { scanTexSecurity, validateProjectFiles } from "@worker/validator/project";

describe("Webhook signature verification", () => {
  const secret = "test-webhook-secret-value";
  const body = Buffer.from(JSON.stringify({ ref: "refs/heads/main", after: "abc123" }));
  const validSig =
    "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");

  it("accepts a valid HMAC-SHA256 signature", () => {
    expect(verifyGitHubWebhookSignature(body, validSig, secret)).toBe(true);
  });

  it("rejects tampered payload bodies", () => {
    const tampered = Buffer.from(JSON.stringify({ ref: "refs/heads/main", after: "evil" }));
    expect(verifyGitHubWebhookSignature(tampered, validSig, secret)).toBe(false);
  });

  it("rejects missing signature or wrong secret", () => {
    expect(verifyGitHubWebhookSignature(body, null, secret)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, validSig, "wrong-secret")).toBe(false);
  });
});

describe("LaTeX project validator & security scanner", () => {
  it("blocks path traversal entries", () => {
    const result = validateProjectFiles(
      [{ path: "../etc/passwd", size: 10 }, { path: "main.tex", size: 100 }],
      "main.tex",
      1_000_000
    );
    expect(result.valid).toBe(false);
    expect(result.diagnostics.some((d) => d.code === "UNSAFE_PATH")).toBe(true);
  });

  it("blocks \\write18 and piped \\input commands", () => {
    const findings = scanTexSecurity(
      "main.tex",
      "\\immediate\\write18{rm -rf /}\n\\input{|whoami}"
    );
    expect(findings.length).toBeGreaterThanOrEqual(2);
    expect(findings.every((f) => f.level === "error")).toBe(true);
  });

  it("strips all HTML from comment submissions", () => {
    const cleaned = sanitizePlainText('<img src=x onerror=alert(1)>Nice proof! <b>Thanks</b>');
    expect(cleaned).not.toContain("<img");
    expect(cleaned).not.toContain("<b>");
    expect(cleaned).toContain("Nice proof!");
  });
});
