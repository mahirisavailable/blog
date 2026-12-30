import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizePlainText } from "@/lib/utils/sanitize";
import { commentSubmitSchema } from "@/lib/utils/validation";

export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const parsed = commentSubmitSchema.safeParse(body);
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return NextResponse.json({ ok: true, message: "Comment submitted for moderation." });
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid comment fields" }, { status: 400 });
  }
  const supabase = createAdminClient();
  if (!supabase) return NextResponse.json({ error: "Comments are currently unavailable." }, { status: 503 });
  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const ipHash = crypto.createHash("sha256").update(`${process.env.SUPABASE_SERVICE_ROLE_KEY || "salt"}:${ip}`).digest("hex").slice(0, 32);
  const sinceIso = new Date(Date.now() - Number(process.env.COMMENT_RATE_LIMIT_WINDOW_MS || 600_000)).toISOString();
  const { count } = await supabase.from("comment_private").select("comment_id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", sinceIso);
  if ((count ?? 0) >= Number(process.env.COMMENT_RATE_LIMIT_MAX || 5)) return NextResponse.json({ error: "Too many comments submitted recently." }, { status: 429 });
  const { data: post } = await supabase.from("posts").select("id").eq("id", parsed.data.post_id).eq("status", "published").maybeSingle();
  if (!post) return NextResponse.json({ error: "Article not found" }, { status: 404 });
  const cleanName = sanitizePlainText(parsed.data.author_name);
  const cleanContent = sanitizePlainText(parsed.data.content);
  if (!cleanName || cleanContent.length < 4) return NextResponse.json({ error: "Comment content cannot be empty." }, { status: 400 });
  const { data: inserted, error } = await supabase.from("comments").insert({ post_id: parsed.data.post_id, author_name: cleanName, content: cleanContent, status: "pending" }).select("id").single();
  if (error || !inserted) return NextResponse.json({ error: "Unable to submit comment right now." }, { status: 500 });
  const { error: privErr } = await supabase.from("comment_private").insert({ comment_id: inserted.id, author_email: parsed.data.author_email.toLowerCase(), ip_hash: ipHash });
  if (privErr) {
    await supabase.from("comments").delete().eq("id", inserted.id);
    return NextResponse.json({ error: "Unable to submit comment right now." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, message: "Thank you. Your comment has been submitted and is awaiting moderation." }, { status: 201 });
}
