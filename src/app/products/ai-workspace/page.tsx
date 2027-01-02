import type { Metadata } from "next";
import AiWorkspaceProductView from "@/components/products/AiWorkspaceProductView";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { buildProductPageJsonLd } from "@/lib/seoJsonLd";
import {
  DSH_PLUGIN_COVER_IMAGE,
  dshPluginsLanding,
} from "@/lib/dshPluginsLanding";

export const revalidate = 900;

const seo = dshPluginsLanding.zh.seo;
const url = "https://xworktech.com/products/ai-workspace/";
const imageUrl = `https://xworktech.com${DSH_PLUGIN_COVER_IMAGE}`;

export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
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
    title: seo.title,
    description: seo.description,
    images: [
      {
        url: imageUrl,
        alt: seo.imageAlt,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
    images: [imageUrl],
  },
};

export default function AiWorkspacePage() {
  return (
    <>
      <JsonLdScript data={buildProductPageJsonLd("ai-workspace")} />
      <AiWorkspaceProductView />
    </>
  );
}
