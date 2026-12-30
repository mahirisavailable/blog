export const DEFAULT_SITE_SETTINGS = {
  siteName: process.env.NEXT_PUBLIC_SITE_NAME || "Mahir's Notes",
  wordmark: "MAHIR AHMED",
  authorName: process.env.NEXT_PUBLIC_AUTHOR_NAME || "Mahir Ahmed",
  portfolioUrl: process.env.NEXT_PUBLIC_PORTFOLIO_URL || "https://portfolio-mahirisbusy.vercel.app",
  githubUrl: process.env.NEXT_PUBLIC_GITHUB_URL || "https://github.com/mahirisavailable",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  heroTitle: "A collection of mathematical explorations, technical writings, and ideas.",
  heroSubtitle: "Written in Bangla. Driven by curiosity.",
} as const;

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return false;
  return !url.includes("your-project.supabase.co") && anon !== "your-anon-key";
}

export function isSupabaseAdminConfigured(): boolean {
  if (!isSupabaseConfigured()) return false;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(key && key !== "your-service-role-key");
}
