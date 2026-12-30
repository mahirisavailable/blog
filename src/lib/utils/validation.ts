import { z } from "zod";

export const slugSchema = z.string().trim().min(1, "Slug is required").max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must use lowercase letters, numbers, and hyphens only");

export const postSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(220),
  slug: slugSchema,
  excerpt: z.string().trim().max(500).default(""),
  category_id: z.string().uuid().nullable().optional(),
  content: z.string().default(""),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
  is_featured: z.boolean().default(false),
  cover_image_path: z.string().trim().max(500).nullable().optional(),
  tag_ids: z.array(z.string().uuid()).default([]),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  slug: slugSchema,
  description: z.string().trim().max(400).default(""),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
});

export const tagSchema = z.object({
  name: z.string().trim().min(1, "Tag name is required").max(60),
  slug: slugSchema,
});

export const commentSubmitSchema = z.object({
  post_id: z.string().uuid("Invalid article ID"),
  author_name: z.string().trim().min(1, "Name is required").max(80),
  author_email: z.string().trim().email("Please enter a valid email address").max(254),
  content: z.string().trim().min(4, "Comment is too short").max(4000),
  website: z.string().max(0).optional(),
});

export const repositorySchema = z.object({
  owner: z.string().trim().min(1).max(100).regex(/^[a-zA-Z0-9-]+$/),
  repository_name: z.string().trim().min(1).max(100).regex(/^[a-zA-Z0-9._-]+$/),
  github_repository_id: z.coerce.number().int().positive().optional(),
  default_branch: z.string().trim().min(1).max(100).regex(/^[a-zA-Z0-9._/-]+$/).default("main"),
  main_tex_file: z.string().trim().min(1).max(200).refine((v) => v.endsWith(".tex") && !v.includes("..") && !v.startsWith("/"), "Main file must be a relative .tex path").default("main.tex"),
  post_id: z.string().uuid().nullable().optional(),
  enabled: z.boolean().default(true),
});

export const settingsSchema = z.object({
  site_name: z.string().trim().min(2).max(100),
  wordmark: z.string().trim().min(2).max(40),
  hero_title: z.string().trim().min(5).max(240),
  hero_subtitle: z.string().trim().min(2).max(180),
  author_name: z.string().trim().min(2).max(100),
  author_tagline: z.string().trim().max(240).default(""),
  author_bio: z.string().trim().max(5000).default(""),
  portfolio_url: z.string().trim().url().max(300),
  github_url: z.string().trim().url().max(300),
  auto_publish_enabled: z.boolean().default(true),
});
