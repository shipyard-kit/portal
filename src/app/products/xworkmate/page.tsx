import type { Metadata } from "next";
import { headers } from "next/headers";
import landing from "@/data/content/xworkmate-landing.json";
import XWorkmateProductView from "@/components/products/XWorkmateProductView";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { buildProductPageJsonLd } from "@/lib/seoJsonLd";
import {
  BRAND_ORIGIN,
  SVC_PLUS_ORIGIN,
  XWORKMATE_ORIGIN,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

const title = "XWorkmate AI 工作空间 — 多模型与 Agent 协作平台";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin =
    profile === "xworkmate"
      ? XWORKMATE_ORIGIN
      : profile === "svc-plus"
        ? SVC_PLUS_ORIGIN
        : BRAND_ORIGIN;
  const url =
    profile === "xworkmate" ? origin : `${origin}/products/xworkmate/`;
  const imageUrl = `${origin}/marketing/xworkmate/desktop-overview.webp`;

  return {
    title,
    description: landing.zh.intro,
    alternates: {
      canonical: url,
      languages: {
        "zh-CN": url,
        en: url,
        "x-default": url,
      },
    },
    openGraph: {
      type: "website",
      url,
      title,
      description: landing.zh.intro,
      images: [
        {
          url: imageUrl,
          alt: landing.zh.dashboardAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: landing.zh.intro,
      images: [imageUrl],
    },
  };
}

export default function XworkmatePage() {
  return (
    <>
      <JsonLdScript data={buildProductPageJsonLd("xworkmate")} />
      <XWorkmateProductView />
    </>
  );
}
