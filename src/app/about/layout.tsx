import { Metadata } from "next";
import { COMPANY_SITE_URL } from "@/lib/company";

const url = `${COMPANY_SITE_URL}/about/`;
const title = "About XWork Technologies LLC";
const description =
  "XWork Technologies LLC is a software development company building AI-powered productivity tools, cloud-neutral infrastructure, and developer platforms.";

export const metadata: Metadata = {
  title,
  description,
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
    description,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
