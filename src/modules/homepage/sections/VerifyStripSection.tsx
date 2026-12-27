"use client";

import BoundaryLink from "@/components/common/BoundaryLink";
import { defineHomepageSection } from "../registry";
import type { LocalizedText, ValidationResult } from "../schema";
import {
  isNonEmptyString,
  isRecord,
  pickLocalizedText,
  validateHref,
  validateLocalizedText,
} from "../schema";

export interface VerifyStripLink {
  readonly label: string | LocalizedText;
  readonly href: string;
  readonly external?: boolean;
}

export interface VerifyStripProps {
  readonly ariaLabel: LocalizedText;
  readonly links: readonly VerifyStripLink[];
}

export function validateVerifyStripProps(
  raw: unknown,
  path: string,
): ValidationResult<VerifyStripProps> {
  if (!isRecord(raw)) {
    return { ok: false, errors: [`${path}: expected object`] };
  }
  const errors: string[] = [
    ...validateLocalizedText(raw.ariaLabel, `${path}.ariaLabel`),
  ];

  if (!Array.isArray(raw.links) || raw.links.length === 0) {
    errors.push(`${path}.links: expected non-empty array`);
  } else {
    raw.links.forEach((link, idx) => {
      const linkPath = `${path}.links[${idx}]`;
      if (!isRecord(link)) {
        errors.push(`${linkPath}: expected object`);
        return;
      }
      if (typeof link.label === "string") {
        if (!isNonEmptyString(link.label)) {
          errors.push(`${linkPath}.label: expected non-empty string`);
        }
      } else {
        errors.push(
          ...validateLocalizedText(link.label, `${linkPath}.label`),
        );
      }
      errors.push(...validateHref(link.href, `${linkPath}.href`));
      if (link.external !== undefined && typeof link.external !== "boolean") {
        errors.push(`${linkPath}.external: expected boolean`);
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: raw as unknown as VerifyStripProps };
}

const VERIFY_LINK_CLASS =
  "font-medium text-slate-700 transition-colors hover:text-[#3B49DF]";

export const verifyStripSection = defineHomepageSection<VerifyStripProps>({
  type: "verify.strip",
  version: "1.0.0",
  propsValidator: validateVerifyStripProps,
  supportsStaticExport: true,
  component: function VerifyStripSection({ props, locale }) {
    return (
      <section aria-label={pickLocalizedText(props.ariaLabel, locale)}>
        <div className="mx-auto max-w-6xl px-6 pb-12 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200/80 bg-[#F8FAFF] px-5 py-3.5 text-sm">
            {props.links.map((link) => {
              const label =
                typeof link.label === "string"
                  ? link.label
                  : pickLocalizedText(link.label, locale);
              if (link.external || /^https?:\/\//i.test(link.href)) {
                return (
                  <a
                    key={`${link.href}:${label}`}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={VERIFY_LINK_CLASS}
                  >
                    {label}
                  </a>
                );
              }
              return (
                <BoundaryLink
                  key={`${link.href}:${label}`}
                  href={link.href}
                  className={VERIFY_LINK_CLASS}
                >
                  {label}
                </BoundaryLink>
              );
            })}
          </div>
        </div>
      </section>
    );
  },
});
