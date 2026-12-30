import http from "http";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { processQueuedJob } from "./job-runner";

const POLL_INTERVAL_MS = Number(process.env.WORKER_POLL_INTERVAL_MS || 5000);
const PORT = Number(process.env.WORKER_PORT || 8787);
const SHARED_SECRET = process.env.WORKER_SHARED_SECRET;
let isRunning = false;

async function drainQueue() {
  if (isRunning) return;
  const supabase = createAdminClient();
  if (!supabase) return;
  isRunning = true;
  try {
    const { data: jobs } = await supabase.from("publishing_jobs").select("id").eq("status", "queued").order("created_at", { ascending: true }).limit(5);
    for (const job of jobs ?? []) {
      const res = await processQueuedJob(job.id);
      console.log(`[worker] Job ${job.id}: ${res.ok ? "SUCCEEDED" : `FAILED (${res.error})`}`);
    }
  } finally { isRunning = false; }
}

function isAuthorized(authHeader: string | undefined): boolean {
  if (!SHARED_SECRET || !authHeader || !authHeader.startsWith("Bearer ")) return false;
  const a = Buffer.from(authHeader.slice(7).trim(), "utf8");
  const b = Buffer.from(SHARED_SECRET, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

http.createServer((req, res) => {
  if (req.url === "/health" && req.method === "GET") { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ status: "ok", busy: isRunning })); return; }
  if (req.url === "/jobs/run" && req.method === "POST") {
    if (!isAuthorized(req.headers.authorization)) { res.writeHead(401); res.end(); return; }
    res.writeHead(202, { "Content-Type": "application/json" }); res.end(JSON.stringify({ accepted: true }));
    void drainQueue(); return;
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => {
  console.log(`[worker] Listening on :${PORT}`);
  void drainQueue();
  setInterval(() => void drainQueue(), POLL_INTERVAL_MS);
});
