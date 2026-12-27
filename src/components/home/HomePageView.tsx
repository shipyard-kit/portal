"use client";

import Footer from "@/components/Footer";
import MarketingNav from "@/components/marketing/MarketingNav";
import { COMPANY_BRAND_NAME } from "@/lib/company";
import {
  PageTemplateRenderer,
  resolveHomepageManifestForHost,
} from "@/modules/homepage";

export interface HomePageViewProps {
  host?: string | null;
  initialIntent?: string;
  campaign?: string;
}

export default function HomePageView({
  host = null,
  initialIntent,
  campaign,
}: HomePageViewProps = {}) {
  const { surface, manifest } = resolveHomepageManifestForHost(host);
  const footerBrand = surface.storeReviewSafe
    ? surface.brandName
    : `${COMPANY_BRAND_NAME} Technologies`;

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-900">
      <MarketingNav />
      <main>
        <PageTemplateRenderer
          manifest={manifest}
          host={host}
          initialIntent={initialIntent}
          campaign={campaign}
        />
      </main>
      <div className="pb-10">
        <Footer brand={footerBrand} />
      </div>
    </div>
  );
}
