"use client";

import {
  ArrowRight,
  Layers,
  ShieldCheck,
  CircleCheck,
  GitFork,
  BookOpen,
  FileText,
  Newspaper,
} from "lucide-react";
import BoundaryLink from "@/components/common/BoundaryLink";
import MarketingNav from "@/components/marketing/MarketingNav";
import XdsSiteFooter from "@/components/xds/XdsSiteFooter";
import { useLanguage } from "@/i18n/LanguageProvider";
import { publicDiscovery } from "@/data/content/public-discovery";
import collectionsData from "@/data/content/open-platform-collections.json";
import OpenPlatformCollections from "./OpenPlatformCollections";
import openPlatformData from "@/data/content/open-platform.json";
import Image from "next/image";
import guide from "./OpenPlatformGuide.module.css";
import styles from "./ProductCatalog.module.css";

const CAPABILITY_ICONS = [Layers, ShieldCheck, CircleCheck];

export default function OpenPlatformSolutionView() {
  const { language } = useLanguage();
  const locale = language === "en" ? "en" : "zh";
  const product = openPlatformData[locale];
  const copy = publicDiscovery.overview;
  const zh = locale === "zh";
  const architecture = product.hero.cta.href;
  const steps = product.wizard.steps;
  const stepLinks = [
    architecture,
    "/blogs/02-iac-devops/",
    "/docs/reference/k3s-core-observability-whitepaper/",
  ];
  const collections = collectionsData[locale];
  const featuredColumn = collections.columns.find(
    (column) => column.id === "02",
  );
  const featuredBook = collections.ebookGroups
    .flatMap((group) => group.books)
    .find((book) => book.slug === "platform-engineering");
  const featuredPaper = collections.whitepapers.find(
    (paper) =>
      paper.href.replace(/\/$/, "") === architecture.replace(/\/$/, ""),
  );
  const resources = [
    {
      label: zh ? "工程博客" : "Engineering blog",
      href: "/blogs/",
      featured: featuredColumn,
      Icon: Newspaper,
    },
    {
      label: zh ? "开源电子书" : "Open-source ebooks",
      href: "/ebooks/",
      featured: featuredBook,
      Icon: BookOpen,
    },
    {
      label: zh ? "文档中心" : "Documentation",
      href: "/docs/",
      featured: featuredPaper,
      Icon: FileText,
    },
  ];
  const products = [
    ["XWorkmate", "xworkmate", zh ? "AI 协同工作台" : "AI workspace"],
    [
      "XConnect",
      "xconnect",
      zh ? "跨平台 AI 加速" : "Cross-platform AI connectivity",
    ],
    [
      "XConnect Zero",
      "xconnect-zero",
      zh ? "私有内网互联" : "Private network access",
    ],
  ];
  return (
    <div className={`xds ${styles.page}`}>
      <MarketingNav />
      <main>
        <section className={guide.hero}>
          <div className={`${styles.container} ${guide.heroGrid}`}>
            <div>
              <p className={styles.eyebrow}>
                {zh ? "Open Platform · 开放平台" : "Open Platform"}
              </p>
              <h1 className={guide.title}>
                {zh
                  ? "在自己的基础设施上，部署开放平台"
                  : "Deploy an open platform on your own infrastructure"}
              </h1>
              <p className={styles.lead}>{product.hero.subtitle}</p>
              <div className={styles.actions}>
                <a
                  href="#deployment-guide"
                  className={`${styles.primaryLink} ${guide.primary}`}
                >
                  {zh ? "查看部署指南" : "Explore the deployment guide"}{" "}
                  <ArrowRight size={16} aria-hidden />
                </a>
                <BoundaryLink
                  href="https://github.com/shipyard-platform/orchestrator"
                  className={styles.secondaryLink}
                >
                  <GitFork size={17} aria-hidden />
                  {zh ? "查看 GitHub" : "View on GitHub"}
                </BoundaryLink>
              </div>
            </div>
            <nav className={guide.navigator} aria-label={product.wizard.title}>
              <ol>
                {steps.map((step, index) => {
                  const Icon = CAPABILITY_ICONS[index] ?? Layers;
                  return (
                    <li key={step.step}>
                      <a href={`#deployment-step-${step.step}`}>
                        <span className={guide.icon}>
                          <Icon size={22} aria-hidden />
                        </span>
                        <span className={guide.stepText}>
                          <strong>{step.title}</strong>
                          <span>{step.description}</span>
                        </span>
                        <ArrowRight size={16} aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>
        </section>
        <div className={styles.container}>
          <ul
            className={guide.stack}
            aria-label={zh ? "技术栈" : "Technology stack"}
          >
            {[
              "Kubernetes / K3s",
              "Terraform / OpenTofu",
              "Flux + Flagger",
              "Vault",
            ].map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
        <section id="deployment-guide" className={styles.section}>
          <div className={styles.container}>
            <h2>{product.wizard.title}</h2>
            <ol className={guide.timeline}>
              {steps.map((step, index) => (
                <li key={step.step} id={`deployment-step-${step.step}`}>
                  <span className={guide.icon} aria-hidden>
                    {step.step}
                  </span>
                  <div>
                    <h3>{step.title}</h3>
                    <p className={styles.description}>{step.description}</p>
                    <BoundaryLink
                      href={stepLinks[index] ?? architecture}
                      className={styles.textLink}
                    >
                      {
                        (zh
                          ? [
                              "阅读方案架构",
                              "查看 IaC 与 DevOps 实践",
                              "阅读可观测性白皮书",
                            ]
                          : [
                              "Read the architecture",
                              "Explore IaC and DevOps",
                              "Read the observability whitepaper",
                            ])[index]
                      }
                      <ArrowRight size={16} aria-hidden />
                    </BoundaryLink>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section className={styles.solutionSection}>
          <div className={styles.container}>
            <h2>{copy.relatedTitle[locale]}</h2>
            <div className={guide.cards}>
              {products.map(([name, slug, description]) => (
                <BoundaryLink
                  key={slug}
                  href={`/products/${slug}`}
                  className={guide.product}
                >
                  <div>
                    <h3>{name}</h3>
                    <p className={styles.description}>{description}</p>
                  </div>
                  <ArrowRight size={18} aria-hidden />
                </BoundaryLink>
              ))}
            </div>
          </div>
        </section>
        <section className={styles.section}>
          <div className={styles.container}>
            <h2>{zh ? "开源资源" : "Open-source resources"}</h2>
            <div className={guide.cards}>
              {resources.map(({ label, href, featured, Icon }) => (
                <article key={href} className={guide.resource}>
                  <h3>
                    <Icon size={20} aria-hidden /> {label}
                  </h3>
                  {featured && (
                    <BoundaryLink
                      href={featured.href}
                      className={guide.feature}
                    >
                      {href === "/ebooks/" && (
                        <picture>
                          <source
                            media="(prefers-color-scheme: dark)"
                            srcSet="/marketing/open-platform-guide/platform-engineering-dark.webp"
                          />
                          <Image
                            src="/marketing/open-platform-guide/platform-engineering-light.webp"
                            alt=""
                            width={480}
                            height={640}
                            unoptimized
                            className={guide.cover}
                          />
                        </picture>
                      )}
                      <span>
                        <strong>{featured.title}</strong>
                        <span className={styles.description}>
                          {featured.description}
                        </span>
                      </span>
                    </BoundaryLink>
                  )}
                  <BoundaryLink href={href} className={styles.textLink}>
                    {zh ? `浏览${label}` : `Browse ${label.toLowerCase()}`}{" "}
                    <ArrowRight size={16} aria-hidden />
                  </BoundaryLink>
                </article>
              ))}
            </div>
          </div>
        </section>
        <OpenPlatformCollections
          locale={locale}
          solutions={product.solutions}
        />
        <section className={styles.section}>
          <div className={`${styles.container} ${styles.closing}`}>
            <div>
              <h2>{copy.closingTitle[locale]}</h2>
              <p className={styles.description}>
                {copy.closingDescription[locale]}
              </p>
            </div>
            <BoundaryLink
              href="/docs/reference/index"
              className={styles.primaryLink}
            >
              {copy.docsCta[locale]}
              <ArrowRight size={16} aria-hidden="true" />
            </BoundaryLink>
          </div>
        </section>
      </main>
      <XdsSiteFooter brand="XWork Technologies" catalogMode />
    </div>
  );
}
