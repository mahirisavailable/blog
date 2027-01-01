import type { Metadata } from "next";
import "@/styles/globals.css";
import { DEFAULT_SITE_SETTINGS } from "@/lib/utils/env";

const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+Bengali:wght@400;500;600;700&family=Noto+Serif+Bengali:wght@500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap";

export const metadata: Metadata = {
  metadataBase: new URL(DEFAULT_SITE_SETTINGS.siteUrl),
  title: { default: `${DEFAULT_SITE_SETTINGS.siteName} — Mathematics & Technical Journal`, template: `%s | ${DEFAULT_SITE_SETTINGS.siteName}` },
  description: "A personal digital journal of mathematical explorations, competitive programming, and computer science written in Bangla by Mahir Ahmed.",
  openGraph: { type: "website", siteName: DEFAULT_SITE_SETTINGS.siteName, title: `${DEFAULT_SITE_SETTINGS.siteName} — Mathematics & Technical Journal`, description: "A collection of mathematical explorations, technical writings, and ideas. Written in Bangla. Driven by curiosity." },
  twitter: { card: "summary_large_image" },
};

const themeInitScript = `(function(){try{var s=localStorage.getItem('blog-theme');if(s==='light'){document.documentElement.classList.add('light');}else if(s==='dark'){document.documentElement.classList.remove('light');}}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)] antialiased">{children}</body>
    </html>
  );
}
