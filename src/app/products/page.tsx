import type { Metadata } from "next";

import ProductOverview from "@/components/products/ProductOverview";
import { publicDiscovery } from "@/data/content/public-discovery";

export const metadata: Metadata = {
  title: "Products",
  description: publicDiscovery.overview.description.en,
  alternates: {
    canonical: "https://xworktech.com/products",
  },
  openGraph: {
    type: "website",
    url: "https://xworktech.com/products/",
    title: "Products",
    description: publicDiscovery.overview.description.en,
    images: [
      {
        url: "https://xworktech.com/marketing/xworkmate-suite-hero.png",
        width: 1600,
        height: 900,
        alt: "XWorkmate · XConnect · AI Workspace — XWork Technologies Open Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Products",
    description: publicDiscovery.overview.description.en,
    images: ["https://xworktech.com/marketing/xworkmate-suite-hero.png"],
  },
};

export default function ProductsPage() {
  return <ProductOverview />;
}
