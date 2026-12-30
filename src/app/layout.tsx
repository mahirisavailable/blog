import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Bengali, Noto_Serif_Bengali, Space_Grotesk } from "next/font/google";
import "@/styles/globals.css";
import { DEFAULT_SITE_SETTINGS } from "@/lib/utils/env";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", weight: ["500", "600", "700"], display: "swap" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono", weight: ["400", "500", "600"], display: "swap" });
const notoSansBengali = Noto_Sans_Bengali({ subsets: ["bengali", "latin"], variable: "--font-noto-sans-bengali", weight: ["400", "500", "600", "700"], display: "swap" });
const notoSerifBengali = Noto_Serif_Bengali({ subsets: ["bengali", "latin"], variable: "--font-noto-serif-bengali", weight: ["500", "600", "700"], display: "swap" });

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
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${notoSansBengali.variable} ${notoSerifBengali.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)] antialiased">{children}</body>
    </html>
  );
}
