import { createAdminClient } from "@/lib/supabase/admin";
import { processQueuedJob } from "./job-runner";

async function main() {
  const supabase = createAdminClient();
  if (!supabase) { console.error("Missing Supabase service-role credentials."); process.exit(1); }
  const { data: jobs, error } = await supabase.from("publishing_jobs").select("id").eq("status", "queued").order("created_at", { ascending: true }).limit(10);
  if (error) { console.error(error.message); process.exit(1); }
  for (const job of jobs ?? []) {
    const res = await processQueuedJob(job.id);
    console.log(job.id, res.ok ? "SUCCEEDED" : `FAILED: ${res.error}`);
  }
}
void main();
