# Personal Mathematics & Technical Blog Platform

A minimal, academic, full-stack personal digital journal focused primarily on **mathematical writing in Bangla**, alongside competitive programming, computer science, and technical essays.

Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **KaTeX**, **Supabase (PostgreSQL, Auth, Storage, RLS)**, **GitHub Webhooks**, and an **isolated LaTeX processing worker** for automated **Overleaf → GitHub → Web + PDF** publishing.

---

## Architecture Overview

```text
Overleaf Project
      │  (GitHub Sync)
      ▼
GitHub Repository  ── push webhook (HMAC-SHA256 verified) ──►  POST /api/webhooks/github
                                                                          │
                                                                          ▼
                                                                 publishing_jobs queue
                                                                          │
                                                                          ▼
                                                         Isolated LaTeX Worker (worker/)
                                                         1. Fetch exact commit SHA tree from GitHub
                                                         2. Validate paths, size & scan for unsafe TeX
                                                         3. Convert LaTeX → KaTeX HTML (strict mode)
                                                         4. Compile PDF via XeLaTeX (-no-shell-escape)
                                                         5. Upload figures & PDF to Supabase Storage
                                                         6. Atomic RPC publish_post_version()
                                                                          │
                                                                          ▼
                                                           Supabase PostgreSQL + Storage
                                                                          │
                                                                          ▼
                                                        Next.js Public Journal & PDF Downloads
```

Failed builds **never** overwrite a previously published article. Every successful automated publish saves a snapshot in `post_versions` for one-click rollback.

---

## Visual Identity & Design System

Shares the visual DNA of [Mahir Ahmed's Portfolio](https://portfolio-mahirisbusy.vercel.app/) with a dedicated editorial journal layout:

- **Minimal Dark + Lime** (default) and **Warm Editorial Light** theme toggle stored in `localStorage`.
- All colors defined as CSS custom properties in `src/styles/globals.css`.
- Typography:
  - English UI & display: `Inter`, `Space Grotesk`, `JetBrains Mono`
  - Bangla body & headings: `Noto Sans Bengali`, `Noto Serif Bengali`
  - Mathematics: `KaTeX` math font system

---

## Project Structure

```text
src/
├── app/
│   ├── (public)/          # /, /blogs, /blogs/[slug], /categories, /category/[slug], /search, /about
│   ├── admin/             # /admin/login, /admin, /posts, /categories, /comments, /integrations, /publishing, /settings
│   ├── api/
│   │   ├── webhooks/github/route.ts
│   │   ├── comments/route.ts
│   │   ├── posts/[slug]/pdf/route.ts
│   │   └── admin/posts/[id]/{sync,restore}/route.ts
│   ├── sitemap.ts
│   └── robots.ts
├── components/
│   ├── layout/            # SiteHeader (with scroll progress & theme toggle), SiteFooter
│   ├── blog/              # ArticleCard, FeaturedArticleCard, TableOfContents, CommentSection, ArchiveFilters
│   ├── dashboard/         # AdminShell, PostEditorForm, TaxonomyManager, CommentsModerator, IntegrationsManager, SettingsForm
│   └── ui/                # ThemeToggle, StatusBadge, EmptyState
├── lib/
│   ├── supabase/          # client, server, admin (server-only service role)
│   ├── auth/              # Server-side admin role verification
│   ├── data/              # Typed React.cache() queries
│   ├── actions/           # Authenticated Server Actions for all CMS CRUD
│   ├── github/            # Least-privilege GitHub REST API + HMAC-SHA256 verification
│   ├── latex/             # LaTeX → KaTeX HTML converter & strict validator
│   └── utils/             # env, formatting, validation (Zod), HTML sanitization
worker/
├── compiler/tex.ts        # Sandboxed XeLaTeX / Tectonic runner (-no-shell-escape)
├── validator/project.ts   # Repo path traversal, size limit, & TeX security scanner
├── processor/             # Queue poller, job runner, run-once CLI, example test script
├── examples/              # Real Bangla Pigeonhole Principle .tex + blog.yaml fixture
└── Dockerfile             # Production isolated container (Node 22 + TeX Live + Noto Bengali + Pandoc)
supabase/
├── migrations/
│   ├── 0001_initial_schema.sql
│   └── 0002_rls_and_storage.sql
└── seed.sql
```

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

> **Security:** Never prefix `SUPABASE_SERVICE_ROLE_KEY`, `GITHUB_TOKEN`, `GITHUB_WEBHOOK_SECRET`, or `WORKER_SHARED_SECRET` with `NEXT_PUBLIC_`.

### 3. Run Database Migrations & Seed

Run these files in order inside the **Supabase SQL Editor** (or via Supabase CLI):

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_and_storage.sql`
3. `supabase/seed.sql` (seeds the 4 main categories and sample tags)

### 4. Create the Initial Administrator

1. Create a user via **Supabase Auth → Users** (email + password).
2. Promote that user to `admin`:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE id = '<USER_UUID_FROM_SUPABASE_AUTH>';
```

### 5. Start the Next.js Application

```bash
npm run dev
```

Visit `http://localhost:3000` (public journal) and `http://localhost:3000/admin/login` (private CMS).

---

## Overleaf → GitHub Automated Publishing Setup

1. In your Overleaf project, enable **GitHub Synchronization** (dedicated repo per article).
2. Optionally add a `blog.yaml` metadata file in the repo root:

```yaml
title: কবুতরখোপ নীতি (Pigeonhole Principle)
slug: pigeonhole-principle
excerpt: Short description shown on cards and search results.
category: Mathematics
tags:
  - Combinatorics
  - Discrete Mathematics
main_file: main.tex
```

3. Open **`/admin/integrations`**, register the repository (`owner`, `repository_name`, `branch`, `main.tex`), and optionally link it to an existing article.
4. In the GitHub repository settings → **Webhooks → Add webhook**:
   - **Payload URL:** `https://<your-domain>/api/webhooks/github`
   - **Content type:** `application/json`
   - **Secret:** Same value as `GITHUB_WEBHOOK_SECRET`
   - **Events:** Just the `push` event
5. Start the isolated worker (locally or deployed via `worker/Dockerfile`):

```bash
# Run as daemon service (polls queue + listens for signed triggers)
npm run worker

# Or process queued jobs once
npm run worker:once
```

---

## Testing & Verification

```bash
# Type check
npm run typecheck

# Unit & security tests (LaTeX converter, Bangla math, HMAC signatures, XSS/TeX security)
npm test

# Test real Bangla LaTeX example conversion + XeLaTeX compilation
npm run worker:test-example

# Production build
npm run build
```

---

## Deployment

- **Web App:** Deploy the repository root to **Vercel** and configure the environment variables from `.env.example`.
- **Database, Auth & Storage:** Hosted on **Supabase** (with migrations applied and RLS active).
- **Isolated LaTeX Worker:** Build and run `worker/Dockerfile` on a container platform (Fly.io, Railway, Cloud Run, or VPS) with `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `GITHUB_TOKEN`, and `WORKER_SHARED_SECRET`.
- Set `WORKER_TRIGGER_URL` in Vercel to `https://<worker-host>/jobs/run` for instant webhook-to-worker wakeup (the worker also polls automatically every 5 seconds as a fallback).
