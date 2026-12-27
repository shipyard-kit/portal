"use client";

import BoundaryLink from "@/components/common/BoundaryLink";
import { resolveCanonicalOrigin } from "@/lib/seoHostPolicy";
import { defineHomepageSection } from "../registry";
import type { LocalizedText, ValidationResult } from "../schema";
import {
  isRecord,
  pickLocalizedText,
  validateLocalizedText,
  validateOptionalString,
} from "../schema";
import { validateOfferingItem, type OfferingCatalogItem } from "./shared";

export interface ProductCatalogProps {
  readonly sectionId?: string;
  readonly title: LocalizedText;
  readonly subtitle: LocalizedText;
  readonly platformsKey: LocalizedText;
  readonly sourceKey: LocalizedText;
  readonly emitJsonLd?: boolean;
  readonly jsonLdName?: string;
  readonly items: readonly OfferingCatalogItem[];
}

export function validateProductCatalogProps(
  raw: unknown,
  path: string,
): ValidationResult<ProductCatalogProps> {
  if (!isRecord(raw)) {
    return { ok: false, errors: [`${path}: expected object`] };
  }
  const errors: string[] = [
    ...validateOptionalString(raw.sectionId, `${path}.sectionId`),
    ...validateLocalizedText(raw.title, `${path}.title`),
    ...validateLocalizedText(raw.subtitle, `${path}.subtitle`),
    ...validateLocalizedText(raw.platformsKey, `${path}.platformsKey`),
    ...validateLocalizedText(raw.sourceKey, `${path}.sourceKey`),
    ...validateOptionalString(raw.jsonLdName, `${path}.jsonLdName`),
  ];

  if (raw.emitJsonLd !== undefined && typeof raw.emitJsonLd !== "boolean") {
    errors.push(`${path}.emitJsonLd: expected boolean`);
  }

  if (!Array.isArray(raw.items) || raw.items.length === 0) {
    errors.push(`${path}.items: expected non-empty array`);
  } else {
    raw.items.forEach((item, idx) => {
      errors.push(...validateOfferingItem(item, `${path}.items[${idx}]`));
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: raw as unknown as ProductCatalogProps };
}

function toAbsoluteUrl(href: string, origin: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  return `${origin}${href.startsWith("/") ? href : `/${href}`}`;
}

export const productCatalogSection = defineHomepageSection<ProductCatalogProps>({
  type: "product.catalog",
  version: "1.0.0",
  propsValidator: validateProductCatalogProps,
  supportsStaticExport: true,
  jsonLdExtractor(props, locale, context) {
    if (props.emitJsonLd === false || props.items.length === 0) {
      return null;
    }
    const origin = resolveCanonicalOrigin(context.host);
    return {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: props.jsonLdName ?? pickLocalizedText(props.title, locale),
      itemListElement: props.items.map((item, idx) => {
        const absoluteUrl = toAbsoluteUrl(item.productHref, origin);
        if (item.schemaType === "SoftwareSourceCode") {
          return {
            "@type": "ListItem",
            position: idx + 1,
            item: {
              "@type": "SoftwareSourceCode",
              name: item.name,
              url: absoluteUrl,
              codeRepository: `https://github.com/${item.repo}`,
              description: pickLocalizedText(item.summary, locale),
            },
          };
        }
        return {
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "SoftwareApplication",
            name: item.name,
            url: absoluteUrl,
            applicationCategory:
              item.applicationCategory ?? "BusinessApplication",
            operatingSystem: item.platforms.replace(/\s*·\s*/g, ", "),
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            description: pickLocalizedText(item.summary, locale),
          },
        };
      }),
    };
  },
  component: function ProductCatalogSection({ props, locale }) {
    const gridColumnsClass =
      props.items.length <= 2
        ? "sm:grid-cols-2"
        : props.items.length === 3
          ? "sm:grid-cols-2 lg:grid-cols-3"
          : "sm:grid-cols-2 lg:grid-cols-4";

    return (
      <section
        id={props.sectionId ?? "products"}
        className="border-t border-slate-200/80"
      >
        <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {pickLocalizedText(props.title, locale)}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            {pickLocalizedText(props.subtitle, locale)}
          </p>
          <div className={`mt-8 grid gap-4 ${gridColumnsClass}`}>
            {props.items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 transition-colors hover:border-[#C7D2FE] hover:bg-[#FAFBFF]"
              >
                <div className="flex items-start justify-end">
                  <span className="rounded-full border border-[#DCE3FF] bg-[#F3F5FF] px-2 py-0.5 text-xs font-medium text-[#3B49DF]">
                    {item.license}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold tracking-tight text-[#0F172A]">
                  <BoundaryLink
                    href={item.productHref}
                    className="transition-colors hover:text-[#3B49DF]"
                  >
                    {item.name}
                  </BoundaryLink>
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {pickLocalizedText(item.role, locale)}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {pickLocalizedText(item.summary, locale)}
                </p>
                <dl className="mt-4 space-y-2 text-xs">
                  <div>
                    <dt className="text-slate-500">
                      {pickLocalizedText(props.platformsKey, locale)}
                    </dt>
                    <dd className="mt-0.5 font-medium text-slate-700">
                      {item.platforms}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">
                      {pickLocalizedText(props.sourceKey, locale)}
                    </dt>
                    <dd className="mt-0.5 break-all">
                      <a
                        href={`https://github.com/${item.repo}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-medium text-slate-700 transition-colors hover:text-[#3B49DF]"
                      >
                        github.com/{item.repo} ↗
                      </a>
                    </dd>
                  </div>
                </dl>
                <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5 text-sm">
                  <BoundaryLink
                    href={item.productHref}
                    className="font-semibold text-[#3B49DF] transition-colors hover:text-[#2835C3]"
                  >
                    {pickLocalizedText(item.guideLabel, locale)} →
                  </BoundaryLink>
                  <BoundaryLink
                    href={item.downloadHref}
                    className="font-medium text-slate-600 transition-colors hover:text-[#3B49DF]"
                  >
                    {pickLocalizedText(item.downloadLabel, locale)}
                  </BoundaryLink>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  },
});
