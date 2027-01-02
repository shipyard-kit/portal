"use client";

import { publicDiscovery } from "@/data/content/public-discovery";
import BoundaryLink from "@/components/common/BoundaryLink";
import { defineHomepageSection } from "../registry";
import type {
  HomepageLocale,
  LocalizedText,
  ValidationResult,
} from "../schema";
import {
  isNonEmptyString,
  isRecord,
  pickLocalizedText,
  validateHref,
  validateLocalizedText,
  validateOptionalString,
} from "../schema";
import { AI_GRADIENT_CLASS } from "./shared";

interface HeroTitleSegment {
  readonly text: string;
  readonly highlight?: boolean;
  readonly block?: boolean;
}

interface HeroOrbitItem {
  readonly id: string;
  readonly name: string;
  readonly role: LocalizedText;
  readonly href: string;
  readonly positionClass: string;
}

interface HeroOrbitAnchor {
  readonly label: string;
  readonly href: string;
}

interface HeroCtaLink {
  readonly label: LocalizedText;
  readonly href: string;
}

export interface HeroOrbitProps {
  readonly sectionId?: string;
  readonly attribution: {
    readonly label: string;
    readonly srOnlySuffix?: string;
    readonly href: string;
  };
  readonly title: Record<HomepageLocale, readonly HeroTitleSegment[]>;
  readonly subtitle: LocalizedText;
  readonly primaryCta: HeroCtaLink;
  readonly secondaryCta?: HeroCtaLink;
  readonly backgroundImageSrc: string;
  readonly backgroundImageAlt?: string;
  readonly orbitItems: readonly HeroOrbitItem[];
  readonly anchorLink?: HeroOrbitAnchor;
}

function validateTitleSegments(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    return [`${path}: expected non-empty array of title segments`];
  }
  const errors: string[] = [];
  value.forEach((seg, idx) => {
    const segPath = `${path}[${idx}]`;
    if (!isRecord(seg)) {
      errors.push(`${segPath}: expected object`);
      return;
    }
    if (!isNonEmptyString(seg.text)) {
      errors.push(`${segPath}.text: expected non-empty string`);
    }
    if (seg.highlight !== undefined && typeof seg.highlight !== "boolean") {
      errors.push(`${segPath}.highlight: expected boolean`);
    }
    if (seg.block !== undefined && typeof seg.block !== "boolean") {
      errors.push(`${segPath}.block: expected boolean`);
    }
  });
  return errors;
}

function validateHeroOrbitProps(
  raw: unknown,
  path: string,
): ValidationResult<HeroOrbitProps> {
  if (!isRecord(raw)) {
    return { ok: false, errors: [`${path}: expected object`] };
  }
  const errors: string[] = [];
  errors.push(...validateOptionalString(raw.sectionId, `${path}.sectionId`));

  if (!isRecord(raw.attribution)) {
    errors.push(`${path}.attribution: expected object`);
  } else {
    if (!isNonEmptyString(raw.attribution.label)) {
      errors.push(`${path}.attribution.label: expected non-empty string`);
    }
    errors.push(
      ...validateOptionalString(
        raw.attribution.srOnlySuffix,
        `${path}.attribution.srOnlySuffix`,
      ),
    );
    errors.push(
      ...validateHref(raw.attribution.href, `${path}.attribution.href`),
    );
  }

  if (!isRecord(raw.title)) {
    errors.push(`${path}.title: expected { zh, en } title segments`);
  } else {
    errors.push(...validateTitleSegments(raw.title.zh, `${path}.title.zh`));
    errors.push(...validateTitleSegments(raw.title.en, `${path}.title.en`));
  }

  errors.push(...validateLocalizedText(raw.subtitle, `${path}.subtitle`));

  if (!isRecord(raw.primaryCta)) {
    errors.push(`${path}.primaryCta: expected object`);
  } else {
    errors.push(
      ...validateLocalizedText(
        raw.primaryCta.label,
        `${path}.primaryCta.label`,
      ),
    );
    errors.push(
      ...validateHref(raw.primaryCta.href, `${path}.primaryCta.href`),
    );
  }

  if (raw.secondaryCta !== undefined) {
    if (!isRecord(raw.secondaryCta)) {
      errors.push(`${path}.secondaryCta: expected object`);
    } else {
      errors.push(
        ...validateLocalizedText(
          raw.secondaryCta.label,
          `${path}.secondaryCta.label`,
        ),
      );
      errors.push(
        ...validateHref(raw.secondaryCta.href, `${path}.secondaryCta.href`),
      );
    }
  }

  if (!isNonEmptyString(raw.backgroundImageSrc)) {
    errors.push(`${path}.backgroundImageSrc: expected non-empty string`);
  }
  errors.push(
    ...validateOptionalString(
      raw.backgroundImageAlt,
      `${path}.backgroundImageAlt`,
    ),
  );

  if (!Array.isArray(raw.orbitItems)) {
    errors.push(`${path}.orbitItems: expected array`);
  } else {
    raw.orbitItems.forEach((item, idx) => {
      const itemPath = `${path}.orbitItems[${idx}]`;
      if (!isRecord(item)) {
        errors.push(`${itemPath}: expected object`);
        return;
      }
      if (!isNonEmptyString(item.id)) {
        errors.push(`${itemPath}.id: expected non-empty string`);
      }
      if (!isNonEmptyString(item.name)) {
        errors.push(`${itemPath}.name: expected non-empty string`);
      }
      errors.push(...validateLocalizedText(item.role, `${itemPath}.role`));
      errors.push(...validateHref(item.href, `${itemPath}.href`));
      if (!isNonEmptyString(item.positionClass)) {
        errors.push(`${itemPath}.positionClass: expected non-empty string`);
      }
    });
  }

  if (raw.anchorLink !== undefined) {
    if (!isRecord(raw.anchorLink)) {
      errors.push(`${path}.anchorLink: expected object`);
    } else {
      if (!isNonEmptyString(raw.anchorLink.label)) {
        errors.push(`${path}.anchorLink.label: expected non-empty string`);
      }
      errors.push(
        ...validateHref(raw.anchorLink.href, `${path}.anchorLink.href`),
      );
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: raw as unknown as HeroOrbitProps };
}

export const heroOrbitSection = defineHomepageSection<HeroOrbitProps>({
  type: "hero.orbit",
  version: "1.0.0",
  propsValidator: validateHeroOrbitProps,
  allowedSlots: ["eyebrowExtra", "afterCta"],
  supportsStaticExport: true,
  component: function HeroOrbitSection({ props, locale, slots }) {
    const titleSegments = props.title[locale];

    return (
      <section id={props.sectionId ?? "finder"}>
        <div className="relative isolate md:overflow-hidden md:bg-[#eef2ff]">
          <div className="mx-auto grid gap-7 px-6 pt-10 md:min-h-[56vw] md:items-start md:px-[4%] md:pt-[8vw]">
            <div className="relative z-10 md:max-w-[40%]">
              <BoundaryLink
                href={props.attribution.href}
                data-testid="hero-company-attribution"
                className="inline-flex items-center text-xs font-semibold uppercase tracking-[0.15em] text-[#3B49DF] transition-colors hover:text-[#2835C3]"
              >
                {props.attribution.label}
                {props.attribution.srOnlySuffix ? (
                  <span className="sr-only">
                    {props.attribution.srOnlySuffix}
                  </span>
                ) : null}
              </BoundaryLink>
              {slots?.eyebrowExtra ?? null}
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl md:text-[3.8vw] md:leading-[1.25] md:mt-[3vw]">
                {titleSegments.map((segment, idx) => {
                  if (segment.highlight) {
                    return (
                      <span key={idx} className={AI_GRADIENT_CLASS}>
                        {segment.text}
                      </span>
                    );
                  }
                  if (segment.block) {
                    return (
                      <span key={idx} className="block">
                        {segment.text}
                      </span>
                    );
                  }
                  return <span key={idx}>{segment.text}</span>;
                })}
              </h1>
              <p className="mt-5 max-w-[34ch] text-base leading-relaxed text-slate-600 sm:text-lg md:sr-only">
                {pickLocalizedText(props.subtitle, locale)}
              </p>
              <div className="mt-6 flex flex-wrap gap-4 md:mt-[5vw] md:text-[1.5vw] md:gap-1 lg:gap-4">
                <a
                  href={props.primaryCta.href}
                  className="inline-flex min-h-11 items-center rounded-lg bg-[#352CE5] px-5 py-2 font-semibold text-white transition-colors hover:bg-[#2835C3]"
                >
                  {pickLocalizedText(props.primaryCta.label, locale)}
                </a>
                {props.secondaryCta ? (
                  <a
                    href={props.secondaryCta.href}
                    className="inline-flex min-h-11 items-center px-2 font-semibold text-[#352CE5] underline underline-offset-4"
                  >
                    {pickLocalizedText(props.secondaryCta.label, locale)}
                  </a>
                ) : null}
              </div>
              {props.secondaryCta?.href === "#products" &&
                publicDiscovery.overview.compareLink && (
                  <BoundaryLink
                    href="/products#compare"
                    className="mt-3 inline-flex min-h-11 items-center font-semibold text-indigo-700 underline underline-offset-4"
                  >
                    {publicDiscovery.overview.compareLink[locale]}
                  </BoundaryLink>
                )}
              {slots?.afterCta ?? null}
            </div>
            <div className="relative overflow-hidden rounded-2xl bg-[#eef2ff] md:absolute md:inset-0 md:rounded-none">
              <img
                src={props.backgroundImageSrc}
                alt={props.backgroundImageAlt ?? ""}
                className="aspect-[3/2] w-full object-cover md:h-full md:object-[center_58%]"
                fetchPriority="high"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 hidden bg-[linear-gradient(90deg,white_0%,rgba(255,255,255,0.94)_21%,rgba(255,255,255,0.73)_36%,transparent_60%)] md:block"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 hidden h-20 bg-gradient-to-t from-white to-transparent md:block"
              />
            </div>
            {props.orbitItems.length > 0 ? (
              <ul className="pointer-events-none absolute inset-y-0 right-[5%] z-10 hidden w-[57%] md:block">
                {props.orbitItems.map((item) => (
                  <li key={item.id} className={item.positionClass}>
                    <BoundaryLink
                      href={item.href}
                      className="pointer-events-auto block rounded-lg px-1 py-1 text-[1.7vw] font-bold leading-tight text-slate-900 transition-colors hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"
                    >
                      {item.name}
                      <span className="mt-1 block text-[1.25vw] font-medium leading-snug text-slate-600">
                        {pickLocalizedText(item.role, locale)}
                      </span>
                    </BoundaryLink>
                  </li>
                ))}
              </ul>
            ) : null}
            {props.anchorLink ? (
              <BoundaryLink
                href={props.anchorLink.href}
                className="relative z-10 mb-2 w-fit justify-self-center rounded-full border border-white/90 bg-indigo-50/85 px-6 py-2 backdrop-blur-sm text-center text-sm font-bold text-indigo-950 transition-colors hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 md:absolute md:left-1/2 md:text-[1.65vw] md:bottom-[6%] md:mb-0 md:-translate-x-1/2"
              >
                {props.anchorLink.label}
              </BoundaryLink>
            ) : null}
          </div>
        </div>
      </section>
    );
  },
});
