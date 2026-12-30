export type PostStatus = "draft" | "published" | "archived";
export type JobStatus = "queued" | "processing" | "succeeded" | "failed" | "skipped";
export type CommentStatus = "pending" | "approved" | "rejected";
export type UserRole = "admin" | "reader";

export interface TocItem { id: string; text: string; level: 2 | 3 | 4; }
export interface LatexDiagnostic { level: "error" | "warning" | "info"; code: string; message: string; context?: string; }
export interface JobLogEntry { timestamp: string; step: string; level: "info" | "warning" | "error"; message: string; }

export interface Profile { id: string; display_name: string; role: UserRole; bio: string | null; created_at: string; updated_at: string; }
export interface Category { id: string; name: string; slug: string; description: string; sort_order: number; created_at: string; updated_at: string; post_count?: number; }
export interface Tag { id: string; name: string; slug: string; created_at: string; }

export interface Post {
  id: string; title: string; slug: string; excerpt: string; category_id: string | null;
  content: string; content_html: string; toc_json: TocItem[]; diagnostics_json: LatexDiagnostic[];
  reading_time_minutes: number; source_repository_id: string | null; source_commit_sha: string | null;
  pdf_storage_path: string | null; cover_image_path: string | null; status: PostStatus;
  is_featured: boolean; published_at: string | null; created_at: string; updated_at: string;
}

export interface PostWithRelations extends Post {
  category: Pick<Category, "id" | "name" | "slug"> | null;
  tags: Tag[];
  source_repository?: Pick<SourceRepository, "id" | "owner" | "repository_name" | "default_branch" | "main_tex_file" | "last_synced_commit" | "last_synced_at" | "enabled"> | null;
}

export interface PostSummary {
  id: string; title: string; slug: string; excerpt: string;
  category: Pick<Category, "id" | "name" | "slug"> | null; tags: Tag[];
  reading_time_minutes: number; cover_image_path: string | null; pdf_storage_path: string | null;
  status: PostStatus; is_featured: boolean; published_at: string | null; updated_at: string; source_commit_sha: string | null;
}

export interface SourceRepository {
  id: string; post_id: string | null; github_repository_id: number; owner: string; repository_name: string;
  default_branch: string; main_tex_file: string; enabled: boolean; last_synced_commit: string | null;
  last_synced_at: string | null; webhook_configured: boolean; created_at: string; updated_at: string;
  post?: Pick<Post, "id" | "title" | "slug" | "status"> | null;
}

export interface PostVersion {
  id: string; post_id: string; commit_sha: string; pdf_storage_path: string | null;
  content_snapshot: string; content_html_snapshot: string; toc_json: TocItem[];
  diagnostics_json: LatexDiagnostic[]; reading_time_minutes: number; published_at: string | null; created_at: string;
}

export interface PublishingJob {
  id: string; repository_id: string; commit_sha: string; status: JobStatus;
  trigger_source: "webhook" | "manual" | "retry"; started_at: string | null; completed_at: string | null;
  error_message: string | null; logs_json: JobLogEntry[]; diagnostics_json: LatexDiagnostic[];
  retry_count: number; created_at: string; updated_at: string;
  repository?: Pick<SourceRepository, "id" | "owner" | "repository_name" | "main_tex_file" | "post_id"> & { post?: Pick<Post, "id" | "title" | "slug"> | null; };
}

export interface PublicComment { id: string; post_id: string; author_name: string; content: string; created_at: string; }
export interface AdminComment { id: string; post_id: string; author_name: string; author_email: string; content: string; status: CommentStatus; created_at: string; updated_at: string; post?: Pick<Post, "id" | "title" | "slug"> | null; }
export interface SiteSettings { id: number; site_name: string; wordmark: string; hero_title: string; hero_subtitle: string; author_name: string; author_tagline: string; author_bio: string; portfolio_url: string; github_url: string; auto_publish_enabled: boolean; updated_at: string; }
export interface DashboardStats { totalPosts: number; publishedPosts: number; draftPosts: number; archivedPosts: number; totalCategories: number; pendingComments: number; failedJobs: number; activeRepositories: number; }
