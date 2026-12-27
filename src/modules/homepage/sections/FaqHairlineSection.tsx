"use client";

import { defineHomepageSection } from "../registry";
import type { LocalizedText, ValidationResult } from "../schema";
import {
  isRecord,
  pickLocalizedText,
  validateLocalizedText,
  validateOptionalString,
} from "../schema";
import type { FaqEntry } from "./shared";

export interface FaqHairlineProps {
  readonly headingId?: string;
  readonly title: LocalizedText;
  readonly items: readonly FaqEntry[];
  readonly emitJsonLd?: boolean;
}

export function validateFaqHairlineProps(
  raw: unknown,
  path: string,
): ValidationResult<FaqHairlineProps> {
  if (!isRecord(raw)) {
    return { ok: false, errors: [`${path}: expected object`] };
  }
  const errors: string[] = [
    ...validateOptionalString(raw.headingId, `${path}.headingId`),
    ...validateLocalizedText(raw.title, `${path}.title`),
  ];

  if (raw.emitJsonLd !== undefined && typeof raw.emitJsonLd !== "boolean") {
    errors.push(`${path}.emitJsonLd: expected boolean`);
  }

  if (!Array.isArray(raw.items) || raw.items.length === 0) {
    errors.push(`${path}.items: expected non-empty array`);
  } else {
    raw.items.forEach((item, idx) => {
      const itemPath = `${path}.items[${idx}]`;
      if (!isRecord(item)) {
        errors.push(`${itemPath}: expected object`);
        return;
      }
      errors.push(...validateLocalizedText(item.q, `${itemPath}.q`));
      errors.push(...validateLocalizedText(item.a, `${itemPath}.a`));
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: raw as unknown as FaqHairlineProps };
}

export const faqHairlineSection = defineHomepageSection<FaqHairlineProps>({
  type: "faq.hairline",
  version: "1.0.0",
  propsValidator: validateFaqHairlineProps,
  supportsStaticExport: true,
  jsonLdExtractor(props, locale) {
    if (props.emitJsonLd === false || props.items.length === 0) {
      return null;
    }
    return {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: props.items.map((item) => ({
        "@type": "Question",
        name: pickLocalizedText(item.q, locale),
        acceptedAnswer: {
          "@type": "Answer",
          text: pickLocalizedText(item.a, locale),
        },
      })),
    };
  },
  component: function FaqHairlineSection({ props, locale }) {
    const headingId = props.headingId ?? "home-faq-title";
    return (
      <section
        aria-labelledby={headingId}
        className="border-t border-slate-200/80"
      >
        <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
          <h2
            id={headingId}
            className="text-2xl font-bold tracking-tight text-[#0F172A]"
          >
            {pickLocalizedText(props.title, locale)}
          </h2>
          <div className="mt-6 max-w-3xl divide-y divide-slate-200/80 border-y border-slate-200/80">
            {props.items.map((item, idx) => {
              const question = pickLocalizedText(item.q, locale);
              return (
                <details key={question} className="group py-4" open={idx === 0}>
                  <summary className="flex cursor-pointer list-none select-none items-center gap-2.5 text-sm font-semibold text-[#0F172A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B49DF]">
                    <span
                      aria-hidden="true"
                      className="inline-block shrink-0 text-xs text-[#3B49DF] transition-transform group-open:rotate-90"
                    >
                      ▸
                    </span>
                    <span>{question}</span>
                  </summary>
                  <p className="mt-2.5 pl-5 text-sm leading-relaxed text-slate-600">
                    {pickLocalizedText(item.a, locale)}
                  </p>
                </details>
              );
            })}
          </div>
        </div>
      </section>
    );
  },
});
