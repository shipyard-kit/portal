"use client";

import type { ReactNode } from "react";
import type { LocalizedText } from "../schema";
import {
  isNonEmptyString,
  isRecord,
  validateHref,
  validateLocalizedText,
  validateOptionalString,
} from "../schema";

export const ICON_COLOR = "#3B49DF";

export const AI_GRADIENT_CLASS =
  "bg-gradient-to-r from-[#2F45E6] to-[#4F46E5] bg-clip-text text-transparent";

export type SectionIconKey =
  | "robot"
  | "tree"
  | "shield"
  | "cubes"
  | "rings"
  | "wrench";

export const VALID_ICON_KEYS: readonly SectionIconKey[] = [
  "robot",
  "tree",
  "shield",
  "cubes",
  "rings",
  "wrench",
];

export interface RichTitlePart {
  readonly text: LocalizedText;
  readonly highlight?: boolean;
  readonly block?: boolean;
}

export interface GoalStepItem {
  readonly title: LocalizedText;
  readonly caption: LocalizedText;
}

export interface OfferingCatalogItem {
  readonly id: string;
  readonly goal: LocalizedText;
  readonly name: string;
  readonly role: LocalizedText;
  readonly summary: LocalizedText;
  readonly short: LocalizedText;
  readonly platforms: string;
  readonly repo: string;
  readonly license: string;
  readonly productHref: string;
  readonly downloadHref: string;
  readonly guideLabel: LocalizedText;
  readonly downloadLabel: LocalizedText;
  readonly markSrc?: string;
  readonly icon?: SectionIconKey;
  readonly schemaType?: "SoftwareApplication" | "SoftwareSourceCode";
  readonly applicationCategory?: string;
  readonly steps: readonly GoalStepItem[];
}

export interface ArchLayerItem {
  readonly id: string;
  readonly icon: SectionIconKey;
  readonly name: LocalizedText;
  readonly desc: LocalizedText;
  readonly highlighted?: boolean;
}

export interface FaqEntry {
  readonly q: LocalizedText;
  readonly a: LocalizedText;
}

type IconProps = { size?: number; className?: string };

function iconProps({ size = 28, className }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 28 28",
    fill: "none",
    stroke: ICON_COLOR,
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    focusable: false as const,
    className,
  };
}

function RobotIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M14 3.5v3" />
      <circle cx="14" cy="3" r="1.1" />
      <rect x="5" y="7" width="18" height="14" rx="5" />
      <circle cx="10.5" cy="14" r="1.3" />
      <circle cx="17.5" cy="14" r="1.3" />
      <path d="M2.5 13v3M25.5 13v3" />
      <path d="M11.5 24.5h5" />
    </svg>
  );
}

function TreeIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <rect x="10.5" y="3" width="7" height="6" rx="1.5" />
      <path d="M14 9v4M7 17v-2.5a1.5 1.5 0 0 1 1.5-1.5h11a1.5 1.5 0 0 1 1.5 1.5V17" />
      <rect x="3.5" y="17" width="7" height="6" rx="1.5" />
      <rect x="17.5" y="17" width="7" height="6" rx="1.5" />
    </svg>
  );
}

function ShieldIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M14 3l8 3v6.5c0 5-3.4 8.7-8 10.5-4.6-1.8-8-5.5-8-10.5V6l8-3z" />
      <rect x="10.5" y="12.5" width="7" height="5.5" rx="1.2" />
      <path d="M12 12.5V11a2 2 0 0 1 4 0v1.5" />
    </svg>
  );
}

function cubePath(cx: number, cy: number, s: number): string {
  const w = s * 0.866;
  const h = s / 2;
  return [
    `M${cx} ${cy - s}L${cx + w} ${cy - h}V${cy + h}L${cx} ${cy + s}L${cx - w} ${cy + h}V${cy - h}Z`,
    `M${cx - w} ${cy - h}L${cx} ${cy}L${cx + w} ${cy - h}`,
    `M${cx} ${cy}V${cy + s}`,
  ].join("");
}

function CubesIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d={cubePath(14, 8, 5)} />
      <path d={cubePath(8.5, 18, 5)} />
      <path d={cubePath(19.5, 18, 5)} />
    </svg>
  );
}

function RingsIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <circle cx="14" cy="9.5" r="5" />
      <circle cx="9" cy="18" r="5" />
      <circle cx="19" cy="18" r="5" />
    </svg>
  );
}

function WrenchIcon({ size = 28, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={ICON_COLOR}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  );
}

export function SectionIcon({
  name,
  size,
}: {
  name: SectionIconKey;
  size?: number;
}) {
  switch (name) {
    case "robot":
      return <RobotIcon size={size} />;
    case "tree":
      return <TreeIcon size={size} />;
    case "shield":
      return <ShieldIcon size={size} />;
    case "cubes":
      return <CubesIcon size={size} />;
    case "rings":
      return <RingsIcon size={size} />;
    case "wrench":
      return <WrenchIcon size={size} />;
  }
}

export function ItemMark({
  src,
  icon = "cubes",
  size = 40,
}: {
  src?: string;
  icon?: SectionIconKey;
  size?: number;
}) {
  if (!src) {
    return <SectionIcon name={icon} size={size * 0.6} />;
  }
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-xl"
    />
  );
}

export function Hexagon({ highlighted }: { highlighted: boolean }) {
  return (
    <svg
      viewBox="0 0 200 176"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="absolute inset-0 h-full w-full"
    >
      <polygon
        points="52,6 148,6 194,88 148,170 52,170 6,88"
        fill={highlighted ? "#EEF2FF" : "#FFFFFF"}
        stroke={highlighted ? "#C7D2FE" : "#E2E8F0"}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function renderRichTitleParts(
  parts: readonly RichTitlePart[],
  locale: "zh" | "en",
): ReactNode {
  return parts.map((part, idx) => {
    const text = locale === "en" ? part.text.en : part.text.zh;
    if (part.highlight) {
      return (
        <span key={idx} className={AI_GRADIENT_CLASS}>
          {text}
        </span>
      );
    }
    if (part.block) {
      return (
        <span key={idx} className="block">
          {text}
        </span>
      );
    }
    return <span key={idx}>{text}</span>;
  });
}

export function validateOfferingItem(
  value: unknown,
  path: string,
): string[] {
  if (!isRecord(value)) {
    return [`${path}: expected object`];
  }
  const errors: string[] = [];
  if (!isNonEmptyString(value.id)) errors.push(`${path}.id: expected non-empty string`);
  errors.push(...validateLocalizedText(value.goal, `${path}.goal`));
  if (!isNonEmptyString(value.name)) errors.push(`${path}.name: expected non-empty string`);
  errors.push(...validateLocalizedText(value.role, `${path}.role`));
  errors.push(...validateLocalizedText(value.summary, `${path}.summary`));
  errors.push(...validateLocalizedText(value.short, `${path}.short`));
  if (!isNonEmptyString(value.platforms)) errors.push(`${path}.platforms: expected non-empty string`);
  if (!isNonEmptyString(value.repo)) errors.push(`${path}.repo: expected non-empty string`);
  if (!isNonEmptyString(value.license)) errors.push(`${path}.license: expected non-empty string`);
  errors.push(...validateHref(value.productHref, `${path}.productHref`));
  errors.push(...validateHref(value.downloadHref, `${path}.downloadHref`));
  errors.push(...validateLocalizedText(value.guideLabel, `${path}.guideLabel`));
  errors.push(...validateLocalizedText(value.downloadLabel, `${path}.downloadLabel`));
  errors.push(...validateOptionalString(value.markSrc, `${path}.markSrc`));
  if (
    value.icon !== undefined &&
    !VALID_ICON_KEYS.includes(value.icon as SectionIconKey)
  ) {
    errors.push(`${path}.icon: expected one of ${VALID_ICON_KEYS.join(", ")}`);
  }
  if (
    value.schemaType !== undefined &&
    value.schemaType !== "SoftwareApplication" &&
    value.schemaType !== "SoftwareSourceCode"
  ) {
    errors.push(
      `${path}.schemaType: expected "SoftwareApplication" or "SoftwareSourceCode"`,
    );
  }
  errors.push(
    ...validateOptionalString(
      value.applicationCategory,
      `${path}.applicationCategory`,
    ),
  );
  if (!Array.isArray(value.steps)) {
    errors.push(`${path}.steps: expected array`);
  } else {
    value.steps.forEach((step, idx) => {
      const stepPath = `${path}.steps[${idx}]`;
      if (!isRecord(step)) {
        errors.push(`${stepPath}: expected object`);
        return;
      }
      errors.push(...validateLocalizedText(step.title, `${stepPath}.title`));
      errors.push(...validateLocalizedText(step.caption, `${stepPath}.caption`));
    });
  }
  return errors;
}

export function isSectionIconKey(value: unknown): value is SectionIconKey {
  return VALID_ICON_KEYS.includes(value as SectionIconKey);
}
