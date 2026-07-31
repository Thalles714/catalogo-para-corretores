import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { DemoContactNoticeHost } from "@/components/site/demo-contact-notice";
import { RouteScrollToTop } from "@/components/site/route-scroll-to-top";
import { SiteJsonLd } from "@/components/site/site-json-ld";
import { siteContent } from "@/data/site-content";
import { getSiteUrl } from "@/lib/site-url";
import "./globals.css";

/** Site-wide UI — Inter only. SIL Open Font License 1.1. */
const fontSans = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: siteContent.seo.home.title,
    template: `%s · ${siteContent.brandPublicName}`,
  },
  description: siteContent.seo.home.description,
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${fontSans.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
    >
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <RouteScrollToTop />
        <DemoContactNoticeHost />
        <SiteJsonLd />
        {children}
      </body>
    </html>
  );
}
