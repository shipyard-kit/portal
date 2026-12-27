import type { ComponentType, ReactNode } from "react";
import type {
  HomepageLocale,
  HomepageManifest,
  HomepageThemeTokens,
  ValidationResult,
} from "./schema";
import { validateHomepageManifest } from "./schema";

export interface HomepageJsonLdContext {
  readonly host?: string | null;
}

export interface HomepageSectionComponentProps<TProps = unknown> {
  readonly id: string;
  readonly props: TProps;
  readonly locale: HomepageLocale;
  readonly host?: string | null;
  readonly campaign?: string;
  readonly initialIntent?: string;
  readonly themeTokens?: HomepageThemeTokens;
  readonly slots?: Readonly<Record<string, ReactNode>>;
}

export interface HomepageSectionDefinition<TProps = unknown> {
  readonly type: string;
  readonly version: string;
  readonly propsValidator?: (
    raw: unknown,
    path: string,
  ) => ValidationResult<TProps>;
  readonly allowedSlots?: readonly string[];
  readonly supportsStaticExport: boolean;
  readonly component: ComponentType<HomepageSectionComponentProps<TProps>>;
  readonly jsonLdExtractor?: (
    props: TProps,
    locale: HomepageLocale,
    context: HomepageJsonLdContext,
  ) => Record<string, unknown> | null;
}

export type AnyHomepageSectionDefinition = HomepageSectionDefinition<any>;

export function defineHomepageSection<TProps>(
  definition: HomepageSectionDefinition<TProps>,
): HomepageSectionDefinition<TProps> {
  return definition;
}

export interface HomepageSectionRegistry {
  register<TProps>(definition: HomepageSectionDefinition<TProps>): void;
  get(type: string): AnyHomepageSectionDefinition | undefined;
  has(type: string): boolean;
  list(): readonly AnyHomepageSectionDefinition[];
  validateManifest(raw: unknown): ValidationResult<HomepageManifest>;
}

export function createHomepageSectionRegistry(
  definitions: readonly AnyHomepageSectionDefinition[] = [],
): HomepageSectionRegistry {
  const map = new Map<string, AnyHomepageSectionDefinition>();

  const register = <TProps>(
    definition: HomepageSectionDefinition<TProps>,
  ): void => {
    map.set(definition.type, definition as AnyHomepageSectionDefinition);
  };

  for (const definition of definitions) {
    register(definition);
  }

  return {
    register,
    get: (type) => map.get(type),
    has: (type) => map.has(type),
    list: () => Array.from(map.values()),
    validateManifest(raw) {
      const base = validateHomepageManifest(raw);
      if (!base.ok) {
        return base;
      }

      const errors: string[] = [];
      base.data.sections.forEach((section, index) => {
        const path = `manifest.sections[${index}]`;
        const definition = map.get(section.type);
        if (!definition) {
          errors.push(
            `${path}.type: unregistered section type "${section.type}"`,
          );
          return;
        }
        if (definition.propsValidator) {
          const propResult = definition.propsValidator(
            section.props,
            `${path}.props`,
          );
          if (!propResult.ok) {
            errors.push(...propResult.errors);
          }
        }
        if (section.slotOverrides && definition.allowedSlots) {
          const allowed = new Set(definition.allowedSlots);
          for (const slotKey of Object.keys(section.slotOverrides)) {
            if (!allowed.has(slotKey)) {
              errors.push(
                `${path}.slotOverrides.${slotKey}: slot is not declared in allowedSlots for "${section.type}"`,
              );
            }
          }
        }
      });

      if (errors.length > 0) {
        return { ok: false, errors };
      }

      return base;
    },
  };
}
