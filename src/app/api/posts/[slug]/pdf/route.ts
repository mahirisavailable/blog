import { NextResponse, type NextRequest } from "next/server";
import { verifyAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { storagePublicUrl } from "@/lib/utils/format";

export async function GET(_request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const { data: post } = await supabase.from("posts").select("slug, status, pdf_storage_path").eq("slug", slug).maybeSingle();
  if (!post || !post.pdf_storage_path) return NextResponse.json({ error: "PDF not available" }, { status: 404 });
  if (post.status !== "published" && !(await verifyAdmin())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const publicUrl = storagePublicUrl(process.env.WORKER_STORAGE_BUCKET_PDF || "post-pdfs", post.pdf_storage_path);
  if (!publicUrl) return NextResponse.json({ error: "PDF URL unavailable" }, { status: 404 });
  const upstream = await fetch(publicUrl);
  if (!upstream.ok) return NextResponse.json({ error: "Failed to fetch PDF" }, { status: 502 });
  return new NextResponse(await upstream.arrayBuffer(), {
    status: 200,
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${post.slug.replace(/[^a-z0-9-]/gi, "-")}.pdf"`, "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}
