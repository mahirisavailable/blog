-- 0001_initial_schema.sql
-- Personal Mathematics & Technical Blog Platform
-- PostgreSQL schema with Bangla + English search, version history, and atomic publishing.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Author',
  role text NOT NULL DEFAULT 'reader' CHECK (role IN ('admin', 'reader')),
  bio text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    'reader'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  excerpt text NOT NULL DEFAULT '',
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  content text NOT NULL DEFAULT '',
  content_html text NOT NULL DEFAULT '',
  toc_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  diagnostics_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  reading_time_minutes integer NOT NULL DEFAULT 1 CHECK (reading_time_minutes >= 1),
  source_repository_id uuid,
  source_commit_sha text,
  pdf_storage_path text,
  cover_image_path text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_featured boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(excerpt, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(content, '')), 'C')
  ) STORED
);

CREATE TRIGGER posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.post_tags (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag_id)
);

CREATE TABLE public.source_repositories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid UNIQUE REFERENCES public.posts(id) ON DELETE SET NULL,
  github_repository_id bigint UNIQUE NOT NULL,
  owner text NOT NULL,
  repository_name text NOT NULL,
  default_branch text NOT NULL DEFAULT 'main',
  main_tex_file text NOT NULL DEFAULT 'main.tex',
  enabled boolean NOT NULL DEFAULT true,
  last_synced_commit text,
  last_synced_at timestamptz,
  webhook_configured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner, repository_name)
);

CREATE TRIGGER source_repositories_updated_at
  BEFORE UPDATE ON public.source_repositories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.posts
  ADD CONSTRAINT posts_source_repository_fk
  FOREIGN KEY (source_repository_id)
  REFERENCES public.source_repositories(id)
  ON DELETE SET NULL;

CREATE TABLE public.post_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  commit_sha text NOT NULL,
  pdf_storage_path text,
  content_snapshot text NOT NULL,
  content_html_snapshot text NOT NULL DEFAULT '',
  toc_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  diagnostics_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  reading_time_minutes integer NOT NULL DEFAULT 1,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.publishing_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  repository_id uuid NOT NULL REFERENCES public.source_repositories(id) ON DELETE CASCADE,
  commit_sha text NOT NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'succeeded', 'failed', 'skipped')),
  trigger_source text NOT NULL DEFAULT 'webhook'
    CHECK (trigger_source IN ('webhook', 'manual', 'retry')),
  started_at timestamptz,
  completed_at timestamptz,
  error_message text,
  logs_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  diagnostics_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER publishing_jobs_updated_at
  BEFORE UPDATE ON public.publishing_jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 1 AND 80),
  author_email text NOT NULL CHECK (char_length(author_email) BETWEEN 3 AND 254),
  content text NOT NULL CHECK (char_length(content) BETWEEN 2 AND 4000),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER comments_updated_at
  BEFORE UPDATE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE VIEW public.public_comments
WITH (security_invoker = false)
AS
SELECT id, post_id, author_name, content, created_at
FROM public.comments
WHERE status = 'approved';

CREATE TABLE public.site_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_name text NOT NULL DEFAULT 'Mahir''s Notes',
  wordmark text NOT NULL DEFAULT 'MAHIR AHMED',
  hero_title text NOT NULL DEFAULT 'A collection of mathematical explorations, technical writings, and ideas.',
  hero_subtitle text NOT NULL DEFAULT 'Written in Bangla. Driven by curiosity.',
  author_name text NOT NULL DEFAULT 'Mahir Ahmed',
  author_tagline text NOT NULL DEFAULT 'CSE student at BUET, competitive programmer, and curious learner.',
  author_bio text NOT NULL DEFAULT '',
  portfolio_url text NOT NULL DEFAULT 'https://portfolio-mahirisbusy.vercel.app',
  github_url text NOT NULL DEFAULT 'https://github.com/mahirisavailable',
  auto_publish_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE INDEX posts_status_published_idx ON public.posts (status, published_at DESC NULLS LAST);
CREATE INDEX posts_category_status_idx ON public.posts (category_id, status, published_at DESC NULLS LAST);
CREATE UNIQUE INDEX posts_single_featured_idx ON public.posts (is_featured) WHERE is_featured = true;
CREATE INDEX posts_search_vector_idx ON public.posts USING gin (search_vector);
CREATE INDEX posts_title_trgm_idx ON public.posts USING gin (title gin_trgm_ops);
CREATE INDEX posts_excerpt_trgm_idx ON public.posts USING gin (excerpt gin_trgm_ops);
CREATE INDEX post_tags_tag_idx ON public.post_tags (tag_id);
CREATE INDEX post_versions_post_created_idx ON public.post_versions (post_id, created_at DESC);
CREATE INDEX publishing_jobs_queue_idx ON public.publishing_jobs (status, created_at ASC);
CREATE INDEX publishing_jobs_repo_created_idx ON public.publishing_jobs (repository_id, created_at DESC);
CREATE UNIQUE INDEX publishing_jobs_dedup_idx
  ON public.publishing_jobs (repository_id, commit_sha)
  WHERE status IN ('queued', 'processing', 'succeeded');
CREATE INDEX comments_post_status_created_idx ON public.comments (post_id, status, created_at DESC);
CREATE INDEX comments_status_created_idx ON public.comments (status, created_at DESC);
CREATE INDEX comments_ip_created_idx ON public.comments (ip_hash, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_featured_post(p_post_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.posts SET is_featured = false WHERE is_featured = true AND id <> p_post_id;
  UPDATE public.posts SET is_featured = true WHERE id = p_post_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_post_version(
  p_job_id uuid,
  p_repository_id uuid,
  p_post_id uuid,
  p_commit_sha text,
  p_content text,
  p_content_html text,
  p_toc_json jsonb,
  p_diagnostics_json jsonb,
  p_reading_time_minutes integer,
  p_pdf_storage_path text,
  p_title text DEFAULT NULL,
  p_excerpt text DEFAULT NULL,
  p_auto_publish boolean DEFAULT true,
  p_logs_json jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_version_id uuid;
  v_now timestamptz := now();
  v_current_status text;
  v_new_status text;
BEGIN
  SELECT status INTO v_current_status FROM public.posts WHERE id = p_post_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Post % not found', p_post_id;
  END IF;

  v_new_status := CASE WHEN p_auto_publish THEN 'published' ELSE v_current_status END;

  INSERT INTO public.post_versions (
    post_id, commit_sha, pdf_storage_path, content_snapshot, content_html_snapshot,
    toc_json, diagnostics_json, reading_time_minutes, published_at
  ) VALUES (
    p_post_id, p_commit_sha, p_pdf_storage_path, p_content, p_content_html,
    coalesce(p_toc_json, '[]'::jsonb), coalesce(p_diagnostics_json, '[]'::jsonb),
    greatest(1, coalesce(p_reading_time_minutes, 1)),
    CASE WHEN v_new_status = 'published' THEN v_now ELSE NULL END
  ) RETURNING id INTO v_version_id;

  UPDATE public.posts SET
    title = coalesce(nullif(p_title, ''), title),
    excerpt = coalesce(nullif(p_excerpt, ''), excerpt),
    content = p_content,
    content_html = p_content_html,
    toc_json = coalesce(p_toc_json, '[]'::jsonb),
    diagnostics_json = coalesce(p_diagnostics_json, '[]'::jsonb),
    reading_time_minutes = greatest(1, coalesce(p_reading_time_minutes, 1)),
    source_commit_sha = p_commit_sha,
    pdf_storage_path = coalesce(p_pdf_storage_path, pdf_storage_path),
    status = v_new_status,
    published_at = CASE WHEN v_new_status = 'published' THEN coalesce(published_at, v_now) ELSE published_at END,
    updated_at = v_now
  WHERE id = p_post_id;

  UPDATE public.source_repositories
  SET last_synced_commit = p_commit_sha, last_synced_at = v_now, updated_at = v_now
  WHERE id = p_repository_id;

  IF p_job_id IS NOT NULL THEN
    UPDATE public.publishing_jobs SET
      status = 'succeeded', completed_at = v_now, error_message = NULL,
      diagnostics_json = coalesce(p_diagnostics_json, '[]'::jsonb),
      logs_json = coalesce(p_logs_json, '[]'::jsonb), updated_at = v_now
    WHERE id = p_job_id;
  END IF;

  RETURN v_version_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_post_version(p_post_id uuid, p_version_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ver public.post_versions%ROWTYPE;
BEGIN
  SELECT * INTO v_ver FROM public.post_versions WHERE id = p_version_id AND post_id = p_post_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Version % not found for post %', p_version_id, p_post_id;
  END IF;
  UPDATE public.posts SET
    content = v_ver.content_snapshot,
    content_html = v_ver.content_html_snapshot,
    toc_json = v_ver.toc_json,
    diagnostics_json = v_ver.diagnostics_json,
    reading_time_minutes = v_ver.reading_time_minutes,
    pdf_storage_path = v_ver.pdf_storage_path,
    source_commit_sha = v_ver.commit_sha,
    updated_at = now()
  WHERE id = p_post_id;
END;
$$;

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
SET search_path = public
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
