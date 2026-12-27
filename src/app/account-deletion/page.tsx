import type { Metadata } from "next";
import AccountDeletionView from "@/modules/compliance/AccountDeletionView";

export const metadata: Metadata = {
  title: "Account & Data Deletion | XWork Technologies LLC",
  description:
    "How to delete your XConnect, XWorkmate, and Console account and associated personal data.",
  alternates: { canonical: "https://xworktech.com/account-deletion" },
  openGraph: {
    type: "website",
    url: "https://xworktech.com/account-deletion",
    title: "Account & Data Deletion | XWork Technologies LLC",
    description:
      "How to delete your XConnect, XWorkmate, and Console account and associated personal data.",
    images: [
      {
        url: "https://xworktech.com/marketing/xworkmate-suite-hero.png",
        width: 1600,
        height: 900,
        alt: "XWorkmate · XConnect · AI Workspace — XWork Technologies Open Platform",
      },
    ],
  },
};

export default function AccountDeletionPage() {
  return <AccountDeletionView />;
}
