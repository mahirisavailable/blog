-- 0004_data_api_grants.sql
-- Explicitly grants least-privilege Data API access for Supabase Postgres 17
-- (where newly created tables in `public` are not automatically granted to API roles).
-- RLS policies from 0002 & 0003 continue to enforce row-level access control.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Public read-only catalog & published content (RLS enforces status = 'published')
GRANT SELECT ON TABLE
  public.site_settings,
  public.categories,
  public.tags,
  public.posts,
  public.post_tags,
  public.comments,
  public.public_comments
TO anon, authenticated;

-- Admin-authenticated dashboard read/write (RLS enforces private.is_admin())
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.categories,
  public.tags,
  public.posts,
  public.post_tags,
  public.source_repositories,
  public.comments,
  public.comment_private,
  public.site_settings
TO authenticated;
GRANT SELECT ON TABLE
  public.post_versions,
  public.publishing_jobs
TO authenticated;

-- Server-only service_role (webhooks, worker, Server Actions, comment submission)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Public search RPC
GRANT EXECUTE ON FUNCTION public.search_published_posts(text, text, text, integer, integer)
TO anon, authenticated, service_role;