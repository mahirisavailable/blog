import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = z.object({ version_id: z.string().uuid() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid version_id" }, { status: 400 });
  const { id } = await context.params;
  const supabase = createAdminClient();
  if (!supabase) return NextResponse.json({ error: "Server not configured" }, { status: 503 });
  const { error } = await supabase.rpc("restore_post_version", { p_post_id: id, p_version_id: parsed.data.version_id });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  const { data: post } = await supabase.from("posts").select("slug").eq("id", id).maybeSingle();
  revalidatePath(`/admin/posts/${id}`); if (post?.slug) revalidatePath(`/blogs/${post.slug}`); revalidatePath("/blogs"); revalidatePath("/");
  return NextResponse.json({ ok: true });
}
