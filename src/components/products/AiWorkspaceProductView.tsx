"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Blocks,
  Check,
  Copy,
  ExternalLink,
  Menu,
  Search,
  Terminal,
} from "lucide-react";
import BoundaryLink from "@/components/common/BoundaryLink";
import LanguageToggle from "@/components/LanguageToggle";
import { Github } from "@/components/icons/brand";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  CATEGORY_ORDER,
  DSH_PLUGINS,
  DSH_PLUGIN_COVER_IMAGE,
  INSTALL_PRESETS,
  dshPluginsLanding,
  formatInstallCommand,
  formatPresetScript,
  getCategoryCount,
  type InstallPreset,
  type PluginCategoryId,
} from "@/lib/dshPluginsLanding";
import styles from "./AiWorkspaceProductView.module.css";

const BRAND_MARK = "/marketing/ai-workspace/brand-mark.png";
const GITHUB_ORG_URL = "https://github.com/shipyard-products";

export default function AiWorkspaceProductView() {
  const { language } = useLanguage();
  const locale = language === "en" ? "en" : "zh";
  const copy = dshPluginsLanding[locale];

  const [activeCategory, setActiveCategory] = useState<PluginCategoryId>("all");
  const [query, setQuery] = useState("");
  const [activePreset, setActivePreset] =
    useState<InstallPreset["id"]>("cloud-web");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async (key: string, text: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // Clipboard may be blocked in restricted browser contexts; still avoid uncaught rejection.
      return;
    }

    setCopiedKey(key);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 2000);
  };

  const filteredPlugins = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return DSH_PLUGINS.filter((plugin) => {
      if (activeCategory !== "all" && plugin.category !== activeCategory) {
        return false;
      }
      if (!normalized) {
        return true;
      }
      const haystack = [
        plugin.id,
        plugin.name,
        plugin.shortName,
        plugin.version,
        plugin.description.zh,
        plugin.description.en,
        plugin.runtimes.join(" "),
        copy.catalog.categories[plugin.category],
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }, [activeCategory, query, copy.catalog.categories]);

  const currentPreset =
    INSTALL_PRESETS.find((preset) => preset.id === activePreset) ??
    INSTALL_PRESETS[0];
  const presetScript = useMemo(
    () => formatPresetScript(currentPreset.id),
    [currentPreset.id],
  );

  const navLinks = copy.navigation.links.map((link) => (
    <BoundaryLink
      key={link.href}
      href={link.href}
      target={link.external ? "_blank" : undefined}
      rel={link.external ? "noopener noreferrer" : undefined}
    >
      {link.label}
    </BoundaryLink>
  ));

  return (
    <div className={styles.page} lang={locale}>
      <header className={styles.header}>
        <BoundaryLink href="/products/ai-workspace" className={styles.brand}>
          <Image src={BRAND_MARK} alt="" width={36} height={36} />
          {copy.navigation.brand}
        </BoundaryLink>
        <nav className={styles.nav} aria-label={copy.navigation.label}>
          {navLinks}
        </nav>
        <LanguageToggle size="md" />
        <BoundaryLink
          className={styles.headerCta}
          href={copy.navigation.cta.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Github size={16} aria-hidden />
          {copy.navigation.cta.label}
        </BoundaryLink>
        <details
          className={styles.menu}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) {
              event.currentTarget.open = false;
            }
          }}
        >
          <summary aria-label={copy.navigation.label}>
            <Menu aria-hidden size={22} />
          </summary>
          <nav aria-label={copy.navigation.label}>{navLinks}</nav>
        </details>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="dsh-plugins-title">
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>{copy.hero.eyebrow}</p>
            <h1 id="dsh-plugins-title">
              {copy.hero.headline[0]} <span>{copy.hero.headline[1]}</span>
            </h1>
            <p className={styles.intro}>{copy.hero.subtitle}</p>
            <div className={styles.actions}>
              <a className={styles.primary} href="#catalog">
                <Blocks size={18} aria-hidden />
                {copy.hero.primaryCta}
              </a>
              <a className={styles.secondary} href="#presets">
                <Terminal size={18} aria-hidden />
                {copy.hero.secondaryCta}
              </a>
            </div>
            <ul className={styles.runtimePills} aria-label={copy.runtimes.title}>
              {copy.runtimes.cards.map((runtime) => (
                <li key={runtime.id}>
                  <Image
                    src={runtime.logo}
                    alt={runtime.logoAlt}
                    width={18}
                    height={18}
                  />
                  <span>{runtime.name}</span>
                </li>
              ))}
            </ul>
            <p className={styles.scopeNote}>{copy.hero.scopeNote}</p>
          </div>

          <figure className={styles.coverFrame}>
            <div className={styles.coverCard}>
              <Image
                src={DSH_PLUGIN_COVER_IMAGE}
                alt={copy.hero.coverAlt}
                width={1280}
                height={720}
                priority
                sizes="(max-width: 820px) 100vw, 48vw"
              />
            </div>
            <figcaption>{copy.hero.coverCaption}</figcaption>
          </figure>
        </section>

        <section
          id="runtimes"
          className={styles.runtimeSection}
          aria-labelledby="runtimes-title"
        >
          <div className={styles.sectionHeader}>
            <p className={styles.kicker}>{copy.runtimes.eyebrow}</p>
            <h2 id="runtimes-title">{copy.runtimes.title}</h2>
            <p className={styles.lead}>{copy.runtimes.lead}</p>
          </div>

          <div className={styles.metaBar}>
            {copy.runtimes.meta.map((item) => (
              <div key={item.label} className={styles.metaItem}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>

          <div className={styles.runtimeGrid}>
            {copy.runtimes.cards.map((runtime) => (
              <article key={runtime.id} className={styles.runtimeCard}>
                <div className={styles.runtimeCardTop}>
                  <span className={styles.runtimeLogo}>
                    <Image
                      src={runtime.logo}
                      alt={runtime.logoAlt}
                      width={28}
                      height={28}
                    />
                  </span>
                  <div>
                    <span className={styles.runtimeBadge}>{runtime.badge}</span>
                    <h3>{runtime.name}</h3>
                  </div>
                </div>
                <p className={styles.runtimeRole}>{runtime.role}</p>
                <p className={styles.runtimeDetail}>{runtime.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          id="catalog"
          className={styles.catalogSection}
          aria-labelledby="catalog-title"
        >
          <div className={styles.sectionHeader}>
            <p className={styles.kicker}>{copy.catalog.eyebrow}</p>
            <h2 id="catalog-title">{copy.catalog.title}</h2>
            <p className={styles.lead}>{copy.catalog.lead}</p>
          </div>

          <div className={styles.catalogToolbar}>
            <div
              className={styles.categoryTabs}
              role="tablist"
              aria-label={copy.catalog.title}
            >
              {CATEGORY_ORDER.map((categoryId) => {
                const isActive = activeCategory === categoryId;
                return (
                  <button
                    key={categoryId}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`${styles.categoryTab} ${
                      isActive ? styles.categoryTabActive : ""
                    }`}
                    onClick={() => setActiveCategory(categoryId)}
                  >
                    <span>{copy.catalog.categories[categoryId]}</span>
                    <span className={styles.categoryCount}>
                      {getCategoryCount(categoryId)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className={styles.searchWrap}>
              <Search
                size={16}
                className={styles.searchIcon}
                aria-hidden="true"
              />
              <input
                type="search"
                className={styles.searchInput}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={copy.catalog.searchPlaceholder}
                aria-label={copy.catalog.searchAriaLabel}
              />
            </div>
          </div>

          <p className={styles.resultSummary}>
            {filteredPlugins.length} {copy.catalog.countLabel}
          </p>

          {filteredPlugins.length > 0 ? (
            <div className={styles.pluginGrid}>
              {filteredPlugins.map((plugin) => {
                const command = formatInstallCommand(plugin);
                const isCopied = copiedKey === plugin.id;
                return (
                  <article
                    key={plugin.id}
                    className={styles.pluginCard}
                    data-plugin-id={plugin.id}
                  >
                    <div className={styles.pluginHeader}>
                      <div className={styles.pluginTitleWrap}>
                        <h3>{plugin.shortName}</h3>
                        <span className={styles.pluginSlug}>{plugin.name}</span>
                      </div>
                      <span className={styles.versionBadge}>
                        {plugin.version}
                      </span>
                    </div>

                    <div className={styles.pluginBadges}>
                      <span className={styles.categoryPill}>
                        {copy.catalog.categories[plugin.category]}
                      </span>
                      {plugin.runtimes.map((runtime) => (
                        <span key={runtime} className={styles.runtimeTag}>
                          {runtime}
                        </span>
                      ))}
                    </div>

                    <p className={styles.pluginDescription}>
                      {plugin.description[locale]}
                    </p>

                    <div className={styles.commandBox}>
                      <code
                        className={styles.commandCode}
                        title={command}
                        aria-label={`${copy.catalog.installLabel}: ${plugin.shortName}`}
                      >
                        {command}
                      </code>
                      <button
                        type="button"
                        className={styles.copyBtn}
                        aria-label={`${copy.catalog.copyLabel} ${plugin.shortName}`}
                        onClick={() => void handleCopy(plugin.id, command)}
                      >
                        {isCopied ? (
                          <Check size={14} aria-hidden />
                        ) : (
                          <Copy size={14} aria-hidden />
                        )}
                        <span>
                          {isCopied
                            ? copy.catalog.copiedLabel
                            : copy.catalog.copyLabel}
                        </span>
                      </button>
                    </div>

                    <div className={styles.pluginFooter}>
                      <a
                        className={styles.repoLink}
                        href={plugin.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Github size={15} aria-hidden />
                        <span>{copy.catalog.aboutLabel}</span>
                        <ExternalLink size={13} aria-hidden />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <h3>{copy.catalog.emptyTitle}</h3>
              <p>{copy.catalog.emptyDescription}</p>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => {
                  setQuery("");
                  setActiveCategory("all");
                }}
              >
                {copy.catalog.clearSearch}
              </button>
            </div>
          )}
        </section>

        <section
          id="presets"
          className={styles.presetsSection}
          aria-labelledby="presets-title"
        >
          <div className={styles.presetsCard}>
            <p className={styles.kicker}>{copy.presets.eyebrow}</p>
            <h2 id="presets-title">{copy.presets.title}</h2>
            <p className={styles.lead}>{copy.presets.lead}</p>

            <div
              className={styles.presetTabs}
              role="tablist"
              aria-label={copy.presets.title}
            >
              {INSTALL_PRESETS.map((preset) => {
                const isActive = preset.id === currentPreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`${styles.presetTab} ${
                      isActive ? styles.presetTabActive : ""
                    }`}
                    onClick={() => setActivePreset(preset.id)}
                  >
                    {preset.label[locale]}
                  </button>
                );
              })}
            </div>

            <div className={styles.presetSummaryRow}>
              <p>{currentPreset.summary[locale]}</p>
              <button
                type="button"
                className={styles.primary}
                onClick={() =>
                  void handleCopy(`preset:${currentPreset.id}`, presetScript)
                }
              >
                {copiedKey === `preset:${currentPreset.id}` ? (
                  <Check size={16} aria-hidden />
                ) : (
                  <Copy size={16} aria-hidden />
                )}
                <span>
                  {copiedKey === `preset:${currentPreset.id}`
                    ? copy.presets.copiedAllLabel
                    : copy.presets.copyAllLabel}
                </span>
              </button>
            </div>

            <pre className={styles.scriptPre}>
              <code>{presetScript}</code>
            </pre>
          </div>
        </section>

        <section
          className={styles.companionBanner}
          aria-labelledby="companion-title"
        >
          <p className={styles.kicker}>{copy.companion.eyebrow}</p>
          <h2 id="companion-title">{copy.companion.title}</h2>
          <p>{copy.companion.description}</p>
          <div className={styles.actions}>
            <BoundaryLink
              className={styles.primary}
              href={copy.companion.primaryCta.href}
            >
              {copy.companion.primaryCta.label}
              <ArrowRight size={17} aria-hidden />
            </BoundaryLink>
            <a
              className={styles.secondary}
              href={copy.companion.secondaryCta.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {copy.companion.secondaryCta.label}
              <ExternalLink size={16} aria-hidden />
            </a>
          </div>
          <p className={styles.companionNote}>
            <a href={GITHUB_ORG_URL} target="_blank" rel="noopener noreferrer">
              {copy.companion.note}
            </a>
          </p>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>{copy.navigation.copyright}</span>
        {copy.footerLinks.map((link) => (
          <BoundaryLink
            key={link.href}
            href={link.href}
            target={link.external ? "_blank" : undefined}
            rel={link.external ? "noopener noreferrer" : undefined}
          >
            {link.label}
          </BoundaryLink>
        ))}
      </footer>
    </div>
  );
}
