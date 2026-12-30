-- 0003_security_hardening.sql
-- Resolves all Supabase Security Advisor findings:
--   1. Eliminates SECURITY DEFINER view by isolating PII (author_email, ip_hash) into comment_private.
--   2. Moves pg_trgm extension into the `extensions` schema.
--   3. Revokes API EXECUTE on trigger function handle_new_user().
--   4. Moves is_admin() into non-exposed `private` schema (keeps RLS working without exposing an RPC).

CREATE SCHEMA IF NOT EXISTS private;
CREATE SCHEMA IF NOT EXISTS extensions;

-- 1. Move pg_trgm out of public
ALTER EXTENSION pg_trgm SET SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.search_published_posts(
  p_query text,
  p_category_slug text DEFAULT NULL,
  p_tag_slug text DEFAULT NULL,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid, title text, slug text, excerpt text, category_id uuid,
  reading_time_minutes integer, cover_image_path text, published_at timestamptz, rank real
)
LANGUAGE sql
STABLE
SET search_path = public, extensions
AS $$
  WITH q AS (
    SELECT trim(coalesce(p_query, '')) AS term,
           CASE WHEN trim(coalesce(p_query, '')) = '' THEN NULL ELSE plainto_tsquery('simple', trim(p_query)) END AS tsq
  )
  SELECT p.id, p.title, p.slug, p.excerpt, p.category_id, p.reading_time_minutes,
         p.cover_image_path, p.published_at,
         (
           CASE WHEN q.tsq IS NOT NULL THEN ts_rank_cd(p.search_vector, q.tsq) * 4.0 ELSE 0 END +
           CASE WHEN q.term <> '' AND p.title ILIKE '%' || q.term || '%' THEN 5.0 ELSE 0 END +
           CASE WHEN q.term <> '' AND p.excerpt ILIKE '%' || q.term || '%' THEN 2.0 ELSE 0 END +
           CASE WHEN q.term <> '' THEN greatest(similarity(p.title, q.term), similarity(p.excerpt, q.term)) * 2.5 ELSE 0 END +
           CASE WHEN q.term <> '' AND c.name ILIKE '%' || q.term || '%' THEN 1.5 ELSE 0 END
         )::real AS rank
  FROM public.posts p
  CROSS JOIN q
  LEFT JOIN public.categories c ON c.id = p.category_id
  WHERE p.status = 'published'
    AND (p_category_slug IS NULL OR p_category_slug = '' OR c.slug = p_category_slug)
    AND (p_tag_slug IS NULL OR p_tag_slug = '' OR EXISTS (
      SELECT 1 FROM public.post_tags pt JOIN public.tags t ON t.id = pt.tag_id
      WHERE pt.post_id = p.id AND t.slug = p_tag_slug
    ))
    AND (
      q.term = ''
      OR (q.tsq IS NOT NULL AND p.search_vector @@ q.tsq)
      OR p.title ILIKE '%' || q.term || '%'
      OR p.excerpt ILIKE '%' || q.term || '%'
      OR p.content ILIKE '%' || q.term || '%'
      OR c.name ILIKE '%' || q.term || '%'
      OR similarity(p.title, q.term) > 0.18
    )
  ORDER BY rank DESC, p.published_at DESC NULLS LAST
  LIMIT greatest(1, least(p_limit, 50))
  OFFSET greatest(0, p_offset);
$$;

-- 2. Revoke direct execution of trigger helper from API roles
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- 3. Move is_admin() to non-exposed private schema and repoint policies
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin');
$$;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_admin() TO anon, authenticated, service_role;

ALTER POLICY profiles_self_read ON public.profiles USING (auth.uid() = id OR private.is_admin());
ALTER POLICY profiles_admin_update ON public.profiles USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY categories_admin_all ON public.categories USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY tags_admin_all ON public.tags USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY posts_public_read ON public.posts USING (status = 'published' OR private.is_admin());
ALTER POLICY posts_admin_all ON public.posts USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY post_tags_public_read ON public.post_tags USING (
  private.is_admin() OR EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'published')
);
ALTER POLICY post_tags_admin_all ON public.post_tags USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY source_repositories_admin_all ON public.source_repositories USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY post_versions_admin_all ON public.post_versions USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY publishing_jobs_admin_all ON public.publishing_jobs USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY comments_admin_all ON public.comments USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY site_settings_admin_all ON public.site_settings USING (private.is_admin()) WITH CHECK (private.is_admin());
ALTER POLICY storage_admin_write_blog_buckets ON storage.objects WITH CHECK (bucket_id IN ('post-pdfs', 'post-assets', 'post-covers') AND private.is_admin());
ALTER POLICY storage_admin_update_blog_buckets ON storage.objects USING (bucket_id IN ('post-pdfs', 'post-assets', 'post-covers') AND private.is_admin());
ALTER POLICY storage_admin_delete_blog_buckets ON storage.objects USING (bucket_id IN ('post-pdfs', 'post-assets', 'post-covers') AND private.is_admin());

DROP FUNCTION public.is_admin();

-- 4. Split comment PII into admin-only comment_private table so public_comments uses security_invoker = true
CREATE TABLE public.comment_private (
  comment_id uuid PRIMARY KEY REFERENCES public.comments(id) ON DELETE CASCADE,
  author_email text NOT NULL CHECK (char_length(author_email) BETWEEN 3 AND 254),
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX comment_private_ip_created_idx ON public.comment_private (ip_hash, created_at DESC);

ALTER TABLE public.comment_private ENABLE ROW LEVEL SECURITY;
CREATE POLICY comment_private_admin_all ON public.comment_private
  FOR ALL USING (private.is_admin()) WITH CHECK (private.is_admin());

INSERT INTO public.comment_private (comment_id, author_email, ip_hash, created_at)
SELECT id, author_email, ip_hash, created_at FROM public.comments
ON CONFLICT (comment_id) DO NOTHING;

DROP VIEW IF EXISTS public.public_comments;
DROP INDEX IF EXISTS public.comments_ip_created_idx;

ALTER TABLE public.comments DROP COLUMN author_email;
ALTER TABLE public.comments DROP COLUMN ip_hash;

CREATE POLICY comments_public_read_approved ON public.comments
  FOR SELECT TO anon, authenticated USING (status = 'approved');

CREATE VIEW public.public_comments
WITH (security_invoker = true)
AS
SELECT id, post_id, author_name, content, created_at
FROM public.comments
WHERE status = 'approved';

GRANT SELECT ON public.public_comments TO anon, authenticated;
