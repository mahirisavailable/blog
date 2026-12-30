-- 0002_rls_and_storage.sql
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin');
$$;

REVOKE EXECUTE ON FUNCTION public.publish_post_version(
  uuid, uuid, uuid, text, text, text, jsonb, jsonb, integer, text, text, text, boolean, jsonb
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_post_version(
  uuid, uuid, uuid, text, text, text, jsonb, jsonb, integer, text, text, text, boolean, jsonb
) TO service_role;

REVOKE EXECUTE ON FUNCTION public.restore_post_version(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.restore_post_version(uuid, uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION public.set_featured_post(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_featured_post(uuid) TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.source_repositories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publishing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_self_read ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY profiles_admin_update ON public.profiles FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY categories_public_read ON public.categories FOR SELECT USING (true);
CREATE POLICY categories_admin_all ON public.categories FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY tags_public_read ON public.tags FOR SELECT USING (true);
CREATE POLICY tags_admin_all ON public.tags FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY posts_public_read ON public.posts FOR SELECT USING (status = 'published' OR public.is_admin());
CREATE POLICY posts_admin_all ON public.posts FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY post_tags_public_read ON public.post_tags FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'published')
);
CREATE POLICY post_tags_admin_all ON public.post_tags FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY source_repositories_admin_all ON public.source_repositories FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY post_versions_admin_all ON public.post_versions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY publishing_jobs_admin_all ON public.publishing_jobs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY comments_admin_all ON public.comments FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
GRANT SELECT ON public.public_comments TO anon, authenticated;
CREATE POLICY site_settings_public_read ON public.site_settings FOR SELECT USING (true);
CREATE POLICY site_settings_admin_all ON public.site_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('post-pdfs', 'post-pdfs', true, 20971520, ARRAY['application/pdf']),
  ('post-assets', 'post-assets', true, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif']),
  ('post-covers', 'post-covers', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY storage_public_read_blog_buckets ON storage.objects FOR SELECT USING (bucket_id IN ('post-pdfs', 'post-assets', 'post-covers'));
CREATE POLICY storage_admin_write_blog_buckets ON storage.objects FOR INSERT WITH CHECK (bucket_id IN ('post-pdfs', 'post-assets', 'post-covers') AND public.is_admin());
CREATE POLICY storage_admin_update_blog_buckets ON storage.objects FOR UPDATE USING (bucket_id IN ('post-pdfs', 'post-assets', 'post-covers') AND public.is_admin());
CREATE POLICY storage_admin_delete_blog_buckets ON storage.objects FOR DELETE USING (bucket_id IN ('post-pdfs', 'post-assets', 'post-covers') AND public.is_admin());
