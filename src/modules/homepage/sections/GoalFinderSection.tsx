"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import BoundaryLink from "@/components/common/BoundaryLink";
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
  ItemMark,
  validateOfferingItem,
  type OfferingCatalogItem,
} from "./shared";

export interface GoalFinderProps {
  readonly headingId?: string;
  readonly title: LocalizedText;
  readonly stepsLabel: LocalizedText;
  readonly defaultItemId?: string;
  readonly items: readonly OfferingCatalogItem[];
}

export function validateGoalFinderProps(
  raw: unknown,
  path: string,
): ValidationResult<GoalFinderProps> {
  if (!isRecord(raw)) {
    return { ok: false, errors: [`${path}: expected object`] };
  }
  const errors: string[] = [
    ...validateOptionalString(raw.headingId, `${path}.headingId`),
    ...validateLocalizedText(raw.title, `${path}.title`),
    ...validateLocalizedText(raw.stepsLabel, `${path}.stepsLabel`),
    ...validateOptionalString(raw.defaultItemId, `${path}.defaultItemId`),
  ];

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
  return { ok: true, data: raw as unknown as GoalFinderProps };
}

function IntentQuerySync({
  allowedIds,
  onSelect,
}: {
  allowedIds: readonly string[];
  onSelect: (id: string) => void;
}) {
  const searchParams = useSearchParams();
  const intent = searchParams.get("intent") || searchParams.get("focus");

  useEffect(() => {
    if (intent && allowedIds.includes(intent)) {
      onSelect(intent);
    }
  }, [intent, allowedIds, onSelect]);

  return null;
}

function GoalTitle({ goal, name }: { goal: string; name: string }) {
  return (
    <>
      {goal} — <span className="text-[#3B49DF]">{name}</span>
    </>
  );
}

function ExpandedGoal({
  item,
  locale,
  guideHref,
  stepsLabel,
}: {
  item: OfferingCatalogItem;
  locale: "zh" | "en";
  guideHref: string;
  stepsLabel: string;
}) {
  return (
    <div
      id={`goal-panel-${item.id}`}
      className="relative overflow-hidden rounded-2xl border border-[#DCE3FF] bg-[#F3F5FF] px-5 py-5 shadow-[0_2px_12px_rgba(59,73,223,0.05)] sm:px-7 sm:py-6"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1.5 bg-[#3B49DF]"
      />
      <div className="grid gap-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0">
            <h3 className="text-lg font-bold tracking-tight text-[#0F172A]">
              <GoalTitle
                goal={pickLocalizedText(item.goal, locale)}
                name={item.name}
              />
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {pickLocalizedText(item.summary, locale)}
            </p>
          </div>
        </div>

        <div className="min-w-0 lg:border-l lg:border-indigo-200/80 lg:pl-6">
          <p className="sr-only">{stepsLabel}</p>
          <ol className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-2">
            {item.steps.map((step, index) => {
              const title = pickLocalizedText(step.title, locale);
              return (
                <li key={title} className="contents">
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#3B49DF] text-xs font-semibold text-[#3B49DF]">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0F172A]">
                        {title}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {pickLocalizedText(step.caption, locale)}
                      </p>
                    </div>
                  </div>
                  {index < item.steps.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="hidden shrink-0 self-center text-base text-[#3B49DF]/70 sm:block"
                    >
                      ›
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>

        <div className="lg:pl-2">
          <BoundaryLink
            href={guideHref}
            className="inline-flex items-center whitespace-nowrap text-sm font-semibold text-[#3B49DF] transition-colors hover:text-[#2835C3]"
          >
            {pickLocalizedText(item.guideLabel, locale)} →
          </BoundaryLink>
        </div>
      </div>
    </div>
  );
}

export const goalFinderSection = defineHomepageSection<GoalFinderProps>({
  type: "goal.finder",
  version: "1.0.0",
  propsValidator: validateGoalFinderProps,
  supportsStaticExport: true,
  component: function GoalFinderSection({
    props,
    locale,
    campaign = "",
    initialIntent,
  }) {
    const allowedIds = props.items.map((item) => item.id);
    const resolvedDefault =
      (initialIntent && allowedIds.includes(initialIntent)
        ? initialIntent
        : undefined) ??
      (props.defaultItemId && allowedIds.includes(props.defaultItemId)
        ? props.defaultItemId
        : undefined) ??
      props.items[0].id;

    const [selectedId, setSelectedId] = useState<string>(resolvedDefault);
    const selected =
      props.items.find((item) => item.id === selectedId) ?? props.items[0];
    const separator = selected.productHref.includes("?") ? "&" : "?";
    const guideHref = `${selected.productHref}${campaign ? `${separator}${campaign}` : ""}`;

    return (
      <section aria-labelledby={props.headingId ?? "goal-choices"}>
        <Suspense fallback={null}>
          <IntentQuerySync allowedIds={allowedIds} onSelect={setSelectedId} />
        </Suspense>
        <div className="mx-auto max-w-6xl px-6 pb-8 sm:pb-10 lg:px-8">
          <h2
            id={props.headingId ?? "goal-choices"}
            className="mb-5 mt-8 scroll-mt-24 text-2xl font-bold tracking-tight"
          >
            {pickLocalizedText(props.title, locale)}
          </h2>
          <div className="grid overflow-hidden rounded-2xl border border-slate-200 md:grid-cols-[minmax(210px,1fr)_2.5fr]">
            <div className="grid grid-cols-2 bg-slate-50 md:grid-cols-1">
              {props.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item.id === selectedId}
                  aria-controls="guided-result"
                  onClick={() => setSelectedId(item.id)}
                  className="flex min-h-12 items-center gap-2 border-b border-slate-200 px-3 py-3 text-left text-sm font-semibold hover:bg-indigo-50 focus-visible:outline focus-visible:-outline-offset-2 aria-pressed:shadow-[inset_3px_0_0_#4f46e5] aria-pressed:bg-indigo-100 md:px-5"
                >
                  <ItemMark src={item.markSrc} icon={item.icon} size={28} />
                  <span className="min-w-0">
                    {pickLocalizedText(item.goal, locale)}
                    <span className="block break-words text-xs font-medium text-slate-600">
                      <span className="sr-only"> — </span>
                      {item.name}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <div id="guided-result" aria-live="polite">
              <ExpandedGoal
                item={selected}
                locale={locale}
                stepsLabel={pickLocalizedText(props.stepsLabel, locale)}
                guideHref={guideHref}
              />
            </div>
          </div>
        </div>
      </section>
    );
  },
});

export function extractGoalFinderItemIds(
  props: unknown,
): readonly string[] | undefined {
  if (!isRecord(props) || !Array.isArray(props.items)) {
    return undefined;
  }
  const ids = props.items
    .map((item) => (isRecord(item) && isNonEmptyString(item.id) ? item.id : null))
    .filter((id): id is string => id !== null);
  return ids.length > 0 ? ids : undefined;
}
