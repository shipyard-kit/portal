"use client";

import { defineHomepageSection } from "../registry";
import type { LocalizedText, ValidationResult } from "../schema";
import {
  isNonEmptyString,
  isRecord,
  pickLocalizedText,
  validateLocalizedText,
  validateOptionalString,
} from "../schema";
import {
  Hexagon,
  isSectionIconKey,
  SectionIcon,
  VALID_ICON_KEYS,
  type ArchLayerItem,
} from "./shared";

export interface ArchitectureLayersProps {
  readonly sectionId?: string;
  readonly title: LocalizedText;
  readonly desc: LocalizedText;
  readonly layers: readonly ArchLayerItem[];
}

export function validateArchitectureLayersProps(
  raw: unknown,
  path: string,
): ValidationResult<ArchitectureLayersProps> {
  if (!isRecord(raw)) {
    return { ok: false, errors: [`${path}: expected object`] };
  }
  const errors: string[] = [
    ...validateOptionalString(raw.sectionId, `${path}.sectionId`),
    ...validateLocalizedText(raw.title, `${path}.title`),
    ...validateLocalizedText(raw.desc, `${path}.desc`),
  ];

  if (!Array.isArray(raw.layers) || raw.layers.length === 0) {
    errors.push(`${path}.layers: expected non-empty array`);
  } else {
    raw.layers.forEach((layer, idx) => {
      const layerPath = `${path}.layers[${idx}]`;
      if (!isRecord(layer)) {
        errors.push(`${layerPath}: expected object`);
        return;
      }
      if (!isNonEmptyString(layer.id)) {
        errors.push(`${layerPath}.id: expected non-empty string`);
      }
      if (!isSectionIconKey(layer.icon)) {
        errors.push(
          `${layerPath}.icon: expected one of ${VALID_ICON_KEYS.join(", ")}`,
        );
      }
      errors.push(...validateLocalizedText(layer.name, `${layerPath}.name`));
      errors.push(...validateLocalizedText(layer.desc, `${layerPath}.desc`));
      if (
        layer.highlighted !== undefined &&
        typeof layer.highlighted !== "boolean"
      ) {
        errors.push(`${layerPath}.highlighted: expected boolean`);
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: raw as unknown as ArchitectureLayersProps };
}

export const architectureLayersSection =
  defineHomepageSection<ArchitectureLayersProps>({
    type: "architecture.layers",
    version: "1.0.0",
    propsValidator: validateArchitectureLayersProps,
    supportsStaticExport: true,
    component: function ArchitectureLayersSection({ props, locale }) {
      return (
        <section id={props.sectionId ?? "architecture"}>
          <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="min-w-0 lg:col-span-4">
                <h2 className="text-3xl font-extrabold tracking-tight text-[#0F172A]">
                  {pickLocalizedText(props.title, locale)}
                </h2>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">
                  {pickLocalizedText(props.desc, locale)}
                </p>
              </div>
              <ol className="grid min-w-0 grid-cols-2 gap-4 md:flex md:items-center md:gap-0 lg:col-span-8">
                {props.layers.map((layer, index) => (
                  <li key={layer.id} className="contents">
                    <div className="relative mx-auto aspect-[200/176] w-full max-w-[180px] md:w-40 md:max-w-none md:shrink-0">
                      <Hexagon highlighted={Boolean(layer.highlighted)} />
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-8 text-center">
                        <SectionIcon name={layer.icon} size={26} />
                        <div className="text-base font-bold text-[#0F172A]">
                          {pickLocalizedText(layer.name, locale)}
                        </div>
                        <div className="text-xs leading-snug text-slate-600">
                          {pickLocalizedText(layer.desc, locale)}
                        </div>
                      </div>
                    </div>
                    {index < props.layers.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className="hidden min-w-4 flex-1 border-t-2 border-dashed border-[#818CF8]/70 md:block"
                      />
                    ) : null}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      );
    },
  });
