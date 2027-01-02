import Image from "next/image";
import { COMPANY_SITE_URL } from "@/lib/company";

export default function OpenPlatformBookCover({
  slug,
  className,
}: {
  slug: string;
  className: string;
}) {
  const source = `${COMPANY_SITE_URL}/ebooks/covers/${slug}`;

  return (
    <picture className={className}>
      <source
        media="(prefers-color-scheme: dark)"
        srcSet={`${source}-dark.webp`}
      />
      <Image
        src={`${source}-light.webp`}
        alt=""
        width={480}
        height={640}
        unoptimized
      />
    </picture>
  );
}
