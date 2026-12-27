import type { Metadata } from "next";
import OpenPlatformSolutionView from "@/components/products/OpenPlatformSolutionView";
import openPlatformData from "@/data/content/open-platform.json";
import { BRAND_ORIGIN } from "@/lib/seoHostPolicy";

const title = "Open Platform — Open-Source Cloud-Neutral Infrastructure Platform";
const description = openPlatformData.en.hero.subtitle;
const url = `${BRAND_ORIGIN}/en/products/open-platform`;
const zhUrl = `${BRAND_ORIGIN}/products/open-platform`;

// Static metadata (no request headers) so the Cloudflare Pages static export
// can serve the English Open Platform page directly.
export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: url,
    languages: {
      "zh-CN": zhUrl,
      en: url,
      "x-default": zhUrl,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: ["zh_CN"],
    url,
    title,
    description,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function EnglishOpenPlatformPage() {
  return <OpenPlatformSolutionView />;
}
