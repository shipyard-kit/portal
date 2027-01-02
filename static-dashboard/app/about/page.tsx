import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "About XWork Technologies LLC"
const description =
  "XWork Technologies LLC is a software development company building AI-powered productivity tools, cloud-neutral infrastructure, and developer platforms."
const url = `${COMPANY_SITE_URL}/about/`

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
}

export { default } from "../../../src/app/about/page"
