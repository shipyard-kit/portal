"use client";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import BoundaryLink from "@/components/common/BoundaryLink";
import MarketingNav from "@/components/marketing/MarketingNav";
import XdsSiteFooter from "@/components/xds/XdsSiteFooter";
import { useLanguage } from "@/i18n/LanguageProvider";
import { publicDiscovery } from "@/data/content/public-discovery";
import styles from "./ProductDirectory.module.css";

const categories = [
  "collaboration",
  "connectivity",
  "workspace",
  "deployment",
] as const;
const entries = [
  { slug: "xworkmate", category: "collaboration" },
  { slug: "xconnect", category: "connectivity" },
  { slug: "xconnect-zero", category: "connectivity" },
  { slug: "ai-workspace", category: "workspace" },
  { slug: "open-platform", category: "deployment" },
] as const;

export default function ProductOverview() {
  const { language } = useLanguage();
  const locale = language === "en" ? "en" : "zh";
  const copy = publicDiscovery.overview;
  const label = (key: keyof typeof copy) => copy[key]?.[locale];
  const [filter, setFilter] = useState<(typeof categories)[number] | "all">(
    "all",
  );
  const products = entries.flatMap(({ slug, category }) => {
    const facts = publicDiscovery.products.find(
      (product) => product.slug === slug,
    );
    const name = facts?.name[locale] ?? label("zeroName");
    if (!name) return [];
    return [
      {
        slug,
        category,
        name,
        title: facts?.title[locale] ?? label("zeroTitle"),
        description: facts?.description[locale] ?? label("zeroDescription"),
        href: `/products/${slug}`,
        action:
          slug === "ai-workspace" ? "/panel" : `/download?product=${slug}`,
        actionLabel:
          slug === "ai-workspace"
            ? label("openWorkspace")
            : slug === "open-platform"
              ? label("deploymentResources")
              : publicDiscovery.labels.downloads[locale],
      },
    ];
  });

  return (
    <div className={styles.page}>
      <MarketingNav showGitHubOrganizations />
      <main>
        <header className={styles.hero}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>XWORK TECHNOLOGIES</p>
            <h1>{label("directoryTitle") ?? label("title")}</h1>
            <p>{label("directoryIntro") ?? label("description")}</p>
          </div>
        </header>
        <div className={styles.container}>
          <div className={styles.filters}>
            {(["all", ...categories] as const).map(
              (key) =>
                label(key) && (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                  >
                    {label(key)}
                  </button>
                ),
            )}
          </div>
          <div className={styles.entries}>
            {products
              .filter(({ category }) => filter === "all" || filter === category)
              .map((product) => (
                <article key={product.slug} className={styles.entry}>
                  <div className={styles.identity}>
                    <p>{label(product.category)}</p>
                    <h2>{product.name}</h2>
                  </div>
                  <div className={styles.details}>
                    <strong>{product.title}</strong>
                    <p>{product.description}</p>
                  </div>
                  <div className={styles.actions}>
                    <BoundaryLink
                      href={product.href}
                      aria-label={`${label("productCta")} ${product.name}`}
                    >
                      {label("productCta")} <ArrowRight size={16} aria-hidden />
                    </BoundaryLink>
                    <BoundaryLink
                      className={styles.button}
                      href={product.action}
                    >
                      {product.actionLabel}
                    </BoundaryLink>
                  </div>
                </article>
              ))}
          </div>
          <section
            id="compare"
            className={styles.compare}
            aria-labelledby="compare-title"
          >
            <h2 id="compare-title">{label("compareTitle")}</h2>
            <div
              className={styles.table}
              tabIndex={0}
              role="region"
              aria-labelledby="compare-title"
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">
                      {publicDiscovery.labels.products[locale]}
                    </th>
                    <th scope="col">{label("position")}</th>
                    {categories.map((key) => (
                      <th key={key} scope="col">
                        {label(key)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.slug}>
                      <th scope="row">
                        <BoundaryLink href={product.href}>
                          {product.name}
                        </BoundaryLink>
                      </th>
                      <td>{product.title}</td>
                      {categories.map((key) => (
                        <td key={key} className={styles.marker}>
                          {key === product.category ? (
                            <Check size={18} aria-label={label(key)} />
                          ) : (
                            "—"
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <div className={styles.closing}>
            <h2>{label("downloadsTitle")}</h2>
            <div className={styles.actions}>
              <BoundaryLink className={styles.button} href="/panel">
                {label("openWorkspace")}
              </BoundaryLink>
              <BoundaryLink href="/download">
                {label("downloadsCta")}
              </BoundaryLink>
            </div>
          </div>
        </div>
      </main>
      <XdsSiteFooter brand="XWork Technologies" catalogMode />
    </div>
  );
}
