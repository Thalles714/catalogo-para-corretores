import type { Metadata } from "next";
import { HeroListingCarousel } from "@/components/home/hero-listing-carousel";
import { HomeCategoryRails } from "@/components/home/home-category-rails";
import { HomeInstitutionalLite } from "@/components/home/home-institutional-lite";
import { HomeRecentListings } from "@/components/home/home-recent-listings";
import { SiteShell } from "@/components/site/site-shell";
import { siteContent } from "@/data/site-content";
import {
  fetchFilterOptions,
  fetchRecentListingsPage,
  getHomeHeroSlides,
} from "@/lib/listings/queries";
import { absoluteUrl } from "@/lib/site-url";

/** Keep in sync with PUBLIC_LISTINGS_REVALIDATE_SEC */
export const revalidate = 60;

export const metadata: Metadata = {
  title: {
    absolute: siteContent.seo.home.title,
  },
  description: siteContent.seo.home.description,
  alternates: { canonical: absoluteUrl("/") },
  openGraph: {
    title: siteContent.seo.home.title,
    description: siteContent.seo.home.description,
    url: absoluteUrl("/"),
    locale: "pt_BR",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export default async function HomePage() {
  const [heroSlides, recentPage, filterOpts] = await Promise.all([
    getHomeHeroSlides(),
    fetchRecentListingsPage(),
    fetchFilterOptions("machine"),
  ]);

  return (
    <SiteShell>
      <main>
        <HeroListingCarousel slides={heroSlides} />
        <HomeRecentListings
          initialItems={recentPage.items}
          initialHasMore={recentPage.hasMore}
        />
        <HomeCategoryRails machineCategories={filterOpts.categories} />
        <HomeInstitutionalLite />
      </main>
    </SiteShell>
  );
}
