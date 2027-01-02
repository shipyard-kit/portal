import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "定价方案 · Pricing"
const description =
  "XWork Technologies Plus、Pro 与定制（Custom）商业方案定价，支持新用户一次性 5 GB 公共节点体验与 Stripe 安全订阅结算。"
const url = `${COMPANY_SITE_URL}/prices/`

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

export { default } from "../../../src/app/prices/page"
