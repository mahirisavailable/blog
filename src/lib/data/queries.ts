import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SITE_SETTINGS, isSupabaseConfigured } from "@/lib/utils/env";
import type {
  AdminComment, Category, CommentStatus, DashboardStats, PostStatus, PostSummary,
  PostVersion, PostWithRelations, PublicComment, PublishingJob, SiteSettings, SourceRepository, Tag,
} from "@/types/database";

function mapPostSummary(row: Record<string, unknown>): PostSummary {
  const rawTags = Array.isArray(row.post_tags) ? row.post_tags : [];
  const tags: Tag[] = rawTags.map((pt: { tag?: Tag | null }) => pt?.tag).filter((t): t is Tag => Boolean(t));
  return {
    id: String(row.id), title: String(row.title), slug: String(row.slug), excerpt: String(row.excerpt ?? ""),
    category: (row.category as PostSummary["category"]) ?? null, tags,
    reading_time_minutes: Number(row.reading_time_minutes ?? 1),
    cover_image_path: (row.cover_image_path as string | null) ?? null,
    pdf_storage_path: (row.pdf_storage_path as string | null) ?? null,
    status: row.status as PostStatus, is_featured: Boolean(row.is_featured),
    published_at: (row.published_at as string | null) ?? null, updated_at: String(row.updated_at),
    source_commit_sha: (row.source_commit_sha as string | null) ?? null,
  };
}

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  const fallback: SiteSettings = {
    id: 1, site_name: DEFAULT_SITE_SETTINGS.siteName, wordmark: DEFAULT_SITE_SETTINGS.wordmark,
    hero_title: DEFAULT_SITE_SETTINGS.heroTitle, hero_subtitle: DEFAULT_SITE_SETTINGS.heroSubtitle,
    author_name: DEFAULT_SITE_SETTINGS.authorName,
    author_tagline: "CSE student at BUET, competitive programmer, and curious learner.",
    author_bio: "", portfolio_url: DEFAULT_SITE_SETTINGS.portfolioUrl,
    github_url: DEFAULT_SITE_SETTINGS.githubUrl, auto_publish_enabled: true, updated_at: new Date().toISOString(),
  };
  if (!isSupabaseConfigured()) return fallback;
  const supabase = await createClient();
  if (!supabase) return fallback;
  const { data } = await supabase.from("site_settings").select("*").eq("id", 1).maybeSingle();
  return (data as SiteSettings | null) ?? fallback;
});

export const getCategories = cache(async (): Promise<Category[]> => {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const [{ data: categories }, { data: postCounts }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order", { ascending: true }).order("name", { ascending: true }),
    supabase.from("posts").select("category_id").eq("status", "published"),
  ]);
  const counts = new Map<string, number>();
  for (const row of postCounts ?? []) if (row.category_id) counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
  return ((categories ?? []) as Category[]).map((cat) => ({ ...cat, post_count: counts.get(cat.id) ?? 0 }));
});

export const getCategoryBySlug = cache(async (slug: string): Promise<Category | null> => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.from("categories").select("*").eq("slug", slug).maybeSingle();
  return (data as Category | null) ?? null;
});

export const getTags = cache(async (): Promise<Tag[]> => {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("tags").select("*").order("name", { ascending: true });
  return (data ?? []) as Tag[];
});

export const getFeaturedPost = cache(async (): Promise<PostSummary | null> => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const selectCols = `id, title, slug, excerpt, reading_time_minutes, cover_image_path, pdf_storage_path, status, is_featured, published_at, updated_at, source_commit_sha, category:categories(id, name, slug), post_tags(tag:tags(id, name, slug, created_at))`;
  const { data } = await supabase.from("posts").select(selectCols).eq("status", "published").eq("is_featured", true).maybeSingle();
  if (data) return mapPostSummary(data as unknown as Record<string, unknown>);
  const { data: latest } = await supabase.from("posts").select(selectCols).eq("status", "published").order("published_at", { ascending: false }).limit(1).maybeSingle();
  return latest ? mapPostSummary(latest as unknown as Record<string, unknown>) : null;
});

export async function getPublishedPosts(options: { page?: number; pageSize?: number; categorySlug?: string; tagSlug?: string; sort?: "newest" | "oldest"; excludeId?: string; } = {}): Promise<{ posts: PostSummary[]; total: number }> {
  if (!isSupabaseConfigured()) return { posts: [], total: 0 };
  const supabase = await createClient();
  if (!supabase) return { posts: [], total: 0 };
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 9));
  const from = (page - 1) * pageSize;
  let categoryId: string | null = null;
  if (options.categorySlug) {
    const cat = await getCategoryBySlug(options.categorySlug);
    if (!cat) return { posts: [], total: 0 };
    categoryId = cat.id;
  }
  let tagPostIds: string[] | null = null;
  if (options.tagSlug) {
    const { data: tagRow } = await supabase.from("tags").select("id").eq("slug", options.tagSlug).maybeSingle();
    if (!tagRow) return { posts: [], total: 0 };
    const { data: ptRows } = await supabase.from("post_tags").select("post_id").eq("tag_id", tagRow.id);
    tagPostIds = (ptRows ?? []).map((r) => r.post_id);
    if (tagPostIds.length === 0) return { posts: [], total: 0 };
  }
  let query = supabase.from("posts").select(`id, title, slug, excerpt, reading_time_minutes, cover_image_path, pdf_storage_path, status, is_featured, published_at, updated_at, source_commit_sha, category:categories(id, name, slug), post_tags(tag:tags(id, name, slug, created_at))`, { count: "exact" })
    .eq("status", "published").order("published_at", { ascending: options.sort === "oldest", nullsFirst: false }).range(from, from + pageSize - 1);
  if (categoryId) query = query.eq("category_id", categoryId);
  if (tagPostIds) query = query.in("id", tagPostIds);
  if (options.excludeId) query = query.neq("id", options.excludeId);
  const { data, count } = await query;
  return { posts: (data ?? []).map((r) => mapPostSummary(r as unknown as Record<string, unknown>)), total: count ?? 0 };
}

export const getPostBySlug = cache(async (slug: string): Promise<PostWithRelations | null> => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.from("posts").select(`*, category:categories(id, name, slug), post_tags(tag:tags(id, name, slug, created_at))`).eq("slug", slug).eq("status", "published").maybeSingle();
  if (!data) return null;
  const rawTags = Array.isArray(data.post_tags) ? data.post_tags : [];
  return { ...(data as unknown as PostWithRelations), tags: rawTags.map((pt: { tag?: Tag | null }) => pt?.tag).filter((t: Tag | null | undefined): t is Tag => Boolean(t)) };
});

export async function getRelatedPosts(postId: string, categoryId: string | null, tagIds: string[], limit = 3): Promise<PostSummary[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const candidateIds = new Set<string>();
  if (tagIds.length > 0) {
    const { data: tagMatches } = await supabase.from("post_tags").select("post_id").in("tag_id", tagIds).neq("post_id", postId).limit(12);
    for (const row of tagMatches ?? []) candidateIds.add(row.post_id);
  }
  let query = supabase.from("posts").select(`id, title, slug, excerpt, reading_time_minutes, cover_image_path, pdf_storage_path, status, is_featured, published_at, updated_at, source_commit_sha, category:categories(id, name, slug), post_tags(tag:tags(id, name, slug, created_at))`).eq("status", "published").neq("id", postId).order("published_at", { ascending: false }).limit(limit * 3);
  if (candidateIds.size > 0 && categoryId) query = query.or(`category_id.eq.${categoryId},id.in.(${Array.from(candidateIds).join(",")})`);
  else if (categoryId) query = query.eq("category_id", categoryId);
  else if (candidateIds.size > 0) query = query.in("id", Array.from(candidateIds));
  const { data } = await query;
  return (data ?? []).slice(0, limit).map((r) => mapPostSummary(r as unknown as Record<string, unknown>));
}

export async function getAdjacentPosts(publishedAt: string | null, postId: string): Promise<{ previous: Pick<PostSummary, "title" | "slug"> | null; next: Pick<PostSummary, "title" | "slug"> | null; }> {
  if (!isSupabaseConfigured() || !publishedAt) return { previous: null, next: null };
  const supabase = await createClient();
  if (!supabase) return { previous: null, next: null };
  const [{ data: prev }, { data: next }] = await Promise.all([
    supabase.from("posts").select("title, slug").eq("status", "published").neq("id", postId).lt("published_at", publishedAt).order("published_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("posts").select("title, slug").eq("status", "published").neq("id", postId).gt("published_at", publishedAt).order("published_at", { ascending: true }).limit(1).maybeSingle(),
  ]);
  return { previous: prev ?? null, next: next ?? null };
}

export async function getApprovedComments(postId: string): Promise<PublicComment[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("public_comments").select("id, post_id, author_name, content, created_at").eq("post_id", postId).order("created_at", { ascending: true });
  return (data ?? []) as PublicComment[];
}

export async function searchPublishedPosts(options: { query: string; categorySlug?: string; tagSlug?: string; limit?: number; }): Promise<PostSummary[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const { data: matches, error } = await supabase.rpc("search_published_posts", {
    p_query: options.query, p_category_slug: options.categorySlug || null, p_tag_slug: options.tagSlug || null, p_limit: options.limit ?? 24, p_offset: 0,
  });
  if (error || !matches || matches.length === 0) return [];
  const ids = (matches as Array<{ id: string }>).map((m) => m.id);
  const { data: posts } = await supabase.from("posts").select(`id, title, slug, excerpt, reading_time_minutes, cover_image_path, pdf_storage_path, status, is_featured, published_at, updated_at, source_commit_sha, category:categories(id, name, slug), post_tags(tag:tags(id, name, slug, created_at))`).in("id", ids).eq("status", "published");
  const map = new Map<string, PostSummary>();
  for (const row of posts ?? []) { const s = mapPostSummary(row as unknown as Record<string, unknown>); map.set(s.id, s); }
  return ids.map((id) => map.get(id)).filter((p): p is PostSummary => Boolean(p));
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const empty: DashboardStats = { totalPosts: 0, publishedPosts: 0, draftPosts: 0, archivedPosts: 0, totalCategories: 0, pendingComments: 0, failedJobs: 0, activeRepositories: 0 };
  if (!isSupabaseConfigured()) return empty;
  const supabase = await createClient();
  if (!supabase) return empty;
  const [postsRes, catsRes, commentsRes, jobsRes, reposRes] = await Promise.all([
    supabase.from("posts").select("status"),
    supabase.from("categories").select("id", { count: "exact", head: true }),
    supabase.from("comments").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("publishing_jobs").select("id", { count: "exact", head: true }).eq("status", "failed"),
    supabase.from("source_repositories").select("id", { count: "exact", head: true }).eq("enabled", true),
  ]);
  const statuses = (postsRes.data ?? []) as Array<{ status: PostStatus }>;
  return {
    totalPosts: statuses.length,
    publishedPosts: statuses.filter((p) => p.status === "published").length,
    draftPosts: statuses.filter((p) => p.status === "draft").length,
    archivedPosts: statuses.filter((p) => p.status === "archived").length,
    totalCategories: catsRes.count ?? 0, pendingComments: commentsRes.count ?? 0,
    failedJobs: jobsRes.count ?? 0, activeRepositories: reposRes.count ?? 0,
  };
}

export async function getAdminPosts(options: { status?: PostStatus | "all"; query?: string; } = {}): Promise<PostSummary[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  let q = supabase.from("posts").select(`id, title, slug, excerpt, reading_time_minutes, cover_image_path, pdf_storage_path, status, is_featured, published_at, updated_at, source_commit_sha, category:categories(id, name, slug), post_tags(tag:tags(id, name, slug, created_at))`).order("updated_at", { ascending: false });
  if (options.status && options.status !== "all") q = q.eq("status", options.status);
  if (options.query?.trim()) { const term = options.query.trim(); q = q.or(`title.ilike.%${term}%,slug.ilike.%${term}%,excerpt.ilike.%${term}%`); }
  const { data } = await q;
  return (data ?? []).map((r) => mapPostSummary(r as unknown as Record<string, unknown>));
}

export async function getAdminPostById(id: string): Promise<PostWithRelations | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.from("posts").select(`*, category:categories(id, name, slug), post_tags(tag:tags(id, name, slug, created_at))`).eq("id", id).maybeSingle();
  if (!data) return null;
  let sourceRepository: PostWithRelations["source_repository"] = null;
  if (data.source_repository_id) {
    const { data: repo } = await supabase.from("source_repositories").select("id, owner, repository_name, default_branch, main_tex_file, last_synced_commit, last_synced_at, enabled").eq("id", data.source_repository_id).maybeSingle();
    sourceRepository = (repo as PostWithRelations["source_repository"]) ?? null;
  }
  const rawTags = Array.isArray(data.post_tags) ? data.post_tags : [];
  return { ...(data as unknown as PostWithRelations), tags: rawTags.map((pt: { tag?: Tag | null }) => pt?.tag).filter((t: Tag | null | undefined): t is Tag => Boolean(t)), source_repository: sourceRepository };
}

export async function getPostVersions(postId: string): Promise<PostVersion[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("post_versions").select("*").eq("post_id", postId).order("created_at", { ascending: false }).limit(20);
  return (data ?? []) as PostVersion[];
}

export async function getSourceRepositories(): Promise<SourceRepository[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("source_repositories").select(`*, post:posts!source_repositories_post_id_fkey(id, title, slug, status)`).order("created_at", { ascending: false });
  return (data ?? []) as unknown as SourceRepository[];
}

export async function getPublishingJobs(limit = 30): Promise<PublishingJob[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("publishing_jobs").select(`*, repository:source_repositories(id, owner, repository_name, main_tex_file, post_id, post:posts!source_repositories_post_id_fkey(id, title, slug))`).order("created_at", { ascending: false }).limit(limit);
  return (data ?? []) as unknown as PublishingJob[];
}

export async function getAdminComments(status?: CommentStatus | "all"): Promise<AdminComment[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  let q = supabase.from("comments").select(`id, post_id, author_name, content, status, created_at, updated_at, comment_private(author_email), post:posts(id, title, slug)`).order("created_at", { ascending: false }).limit(100);
  if (status && status !== "all") q = q.eq("status", status);
  const { data } = await q;
  return (data ?? []).map((row: Record<string, unknown>) => {
    const priv = row.comment_private as { author_email?: string } | Array<{ author_email?: string }> | null;
    const email = Array.isArray(priv) ? priv[0]?.author_email ?? "" : priv?.author_email ?? "";
    return {
      id: String(row.id),
      post_id: String(row.post_id),
      author_name: String(row.author_name),
      author_email: email,
      content: String(row.content),
      status: row.status as CommentStatus,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
      post: (row.post as AdminComment["post"]) ?? null,
    };
  });
}
