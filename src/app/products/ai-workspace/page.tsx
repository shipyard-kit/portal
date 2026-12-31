import type { Metadata } from "next";
import AiWorkspaceProductView from "@/components/products/AiWorkspaceProductView";
import {
  DSH_PLUGIN_COVER_IMAGE,
  dshPluginsLanding,
} from "@/lib/dshPluginsLanding";

export const revalidate = 900;

const seo = dshPluginsLanding.zh.seo;
const url = "https://xworktech.com/products/ai-workspace";
const imageUrl = `https://xworktech.com${DSH_PLUGIN_COVER_IMAGE}`;

export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: { canonical: url },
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
  return <AiWorkspaceProductView />;
}
