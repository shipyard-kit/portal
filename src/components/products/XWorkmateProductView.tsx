"use client";

import Image from "next/image";
import {
  ArrowLeftRight,
  ArrowRight,
  Blocks,
  Download,
  Menu,
  UserRound,
} from "lucide-react";
import BoundaryLink from "@/components/common/BoundaryLink";
import LanguageToggle from "@/components/LanguageToggle";
import { useLanguage } from "@/i18n/LanguageProvider";
import defaultContent from "@/data/content/xworkmate.json";
import landing from "@/data/content/xworkmate-landing.json";
import type { XWorkmateContent } from "@/lib/xworkmateContent";
import styles from "./XWorkmateProductView.module.css";

const dashboard = "/marketing/xworkmate/model-analysis.webp";
const scenarios = "/marketing/xworkmate/team-scenarios.webp";
const brand = "/marketing/xworkmate/brand-mark.png";
const downloads = "/download?product=xworkmate";

export default function XWorkmateProductView({
  content = defaultContent as unknown as XWorkmateContent,
}: {
  content?: XWorkmateContent;
}) {
  const { language } = useLanguage();
  const c = content[language] || content.zh;
  const copy = landing[language] || landing.zh;

  const links = c.navigation.links.map((link) => (
    <BoundaryLink key={link.href} href={link.href}>
      {link.label}
    </BoundaryLink>
  ));

  const actions = (
    <div className={styles.actions}>
      <BoundaryLink className={styles.primary} href={c.hero.cta.href}>
        {c.navigation.cta.label}
        <ArrowRight size={17} aria-hidden />
      </BoundaryLink>
      <BoundaryLink className={styles.secondary} href={downloads}>
        <Download size={17} aria-hidden />
        {c.hero.secondaryCta.label}
      </BoundaryLink>
    </div>
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <BoundaryLink href="#xworkmate-title" className={styles.brand}>
          <Image src={brand} alt="" width={36} height={36} />
          XWorkmate
        </BoundaryLink>
        <nav className={styles.nav} aria-label={c.navigation.label}>
          {links}
        </nav>
        <LanguageToggle size="md" />
        <BoundaryLink className={styles.headerCta} href={c.navigation.cta.href}>
          {c.navigation.cta.label}
        </BoundaryLink>
        <details
          className={styles.menu}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a"))
              event.currentTarget.open = false;
          }}
        >
          <summary aria-label={c.navigation.label}>
            <Menu aria-hidden size={22} />
          </summary>
          <nav aria-label={c.navigation.label}>{links}</nav>
        </details>
      </header>
      <main>
        <section className={styles.hero} aria-labelledby="xworkmate-title">
          <div>
            <p className={styles.kicker}>{c.hero.badge}</p>
            <h1 id="xworkmate-title">
              {c.hero.headline[0]} <span>{c.hero.headline[1]}</span>
            </h1>
            <p className={styles.intro}>{copy.intro}</p>
            {actions}
            <p className={styles.platforms}>{c.hero.supportedPlatforms}</p>
          </div>
          <a
            className={styles.shot}
            href={dashboard}
            target="_blank"
            rel="noreferrer"
          >
            <Image
              src={dashboard}
              alt={copy.dashboardAlt}
              width={1584}
              height={832}
              sizes="(max-width: 840px) 94vw, 52vw"
              priority
            />
          </a>
        </section>
        <section
          id="architecture"
          className={styles.section}
          aria-labelledby="architecture-title"
        >
          <p className={styles.kicker} id="agent-roles">
            {copy.architecture}
          </p>
          <h2 id="architecture-title">{copy.architectureTitle}</h2>
          <p className={styles.lead}>{copy.architectureLead}</p>
          <ol className={styles.diagram}>
            {copy.nodes.map(([name, detail], i) => (
              <li key={name}>
                {i === 0 ? (
                  <UserRound aria-hidden />
                ) : i === 1 ? (
                  <Image src={brand} width={38} height={38} alt="" />
                ) : (
                  <Blocks aria-hidden />
                )}
                <div>
                  <h3>{name}</h3>
                  <p>{detail}</p>
                </div>
                {i < 2 && (
                  <ArrowLeftRight
                    className={styles.connector}
                    size={22}
                    aria-hidden
                  />
                )}
              </li>
            ))}
          </ol>
        </section>
        <section className={styles.guide} aria-labelledby="guide-title">
          <div>
            <p className={styles.kicker}>{copy.scenarios}</p>
            <h2 id="guide-title">{copy.scenarioTitle}</h2>
            <p className={styles.lead}>{copy.scenarioLead}</p>
          </div>
          <a
            className={styles.shot}
            href={scenarios}
            target="_blank"
            rel="noreferrer"
          >
            <Image
              src={scenarios}
              alt={copy.scenarioAlt}
              width={1400}
              height={693}
              sizes="(max-width: 840px) 94vw, 52vw"
            />
          </a>
        </section>
        <section
          className={styles.start}
          id="source-and-downloads"
          aria-labelledby="source-title"
        >
          <h2 id="source-title">{copy.start}</h2>
          {actions}
        </section>
      </main>
      <footer className={styles.footer}>
        <span>{c.navigation.copyright}</span>
        <BoundaryLink href={c.source.cta.href}>
          {c.source.cta.label}
        </BoundaryLink>
        <BoundaryLink href={c.source.pricingCta.href}>
          {c.source.pricingCta.label}
        </BoundaryLink>
        {c.team && (
          <BoundaryLink href={c.team.contactHref}>
            {c.team.contactLabel}
          </BoundaryLink>
        )}
      </footer>
    </div>
  );
}
