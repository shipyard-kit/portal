"use client";

import Image from "next/image";
import {
  ArrowLeftRight,
  ArrowRight,
  Bot,
  CheckSquare,
  ChevronDown,
  Layers,
  UsersRound,
  Zap,
  Download,
  Menu,
  UserRound,
} from "lucide-react";
import BoundaryLink from "@/components/common/BoundaryLink";
import LanguageToggle from "@/components/LanguageToggle";
import { useLanguage } from "@/i18n/LanguageProvider";
import landing from "@/data/content/xworkmate-landing.json";
import styles from "./XWorkmateProductView.module.css";

const dashboard = "/marketing/xworkmate/model-analysis.webp";
const platforms = ["Windows", "macOS", "Linux", "iOS", "Android", "Web"];
const capabilityIcons = [CheckSquare, Layers, UsersRound];
const benefitIcons = [Zap, Layers, UsersRound];
const brand = "/marketing/xworkmate/brand-mark.png";
const downloads = "/download?product=xworkmate";

export default function XWorkmateProductView() {
  const { language } = useLanguage();
  const copy = landing[language] || landing.zh;

  const links = copy.navigation.links.map((link) => (
    <BoundaryLink key={link.href} href={link.href}>
      {link.label}
    </BoundaryLink>
  ));

  const actions = (primaryLabel: string) => (
    <div className={styles.actions}>
      <BoundaryLink className={styles.primary} href={copy.navigation.cta.href}>
        {primaryLabel}
        <ArrowRight size={17} aria-hidden />
      </BoundaryLink>
      <BoundaryLink className={styles.secondary} href={downloads}>
        <Download size={17} aria-hidden />
        {copy.downloadLabel}
      </BoundaryLink>
    </div>
  );

  return (
    <div className={styles.page} lang={language}>
      <header className={styles.header}>
        <BoundaryLink href="#xworkmate-title" className={styles.brand}>
          <Image src={brand} alt="" width={36} height={36} />
          XWorkmate
        </BoundaryLink>
        <nav className={styles.nav} aria-label={copy.navigation.label}>
          {links}
        </nav>
        <LanguageToggle size="md" />
        <BoundaryLink
          className={styles.headerCta}
          href={copy.navigation.cta.href}
        >
          {copy.navigation.cta.label}
        </BoundaryLink>
        <details
          className={styles.menu}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a"))
              event.currentTarget.open = false;
          }}
        >
          <summary aria-label={copy.navigation.label}>
            <Menu aria-hidden size={22} />
          </summary>
          <nav aria-label={copy.navigation.label}>{links}</nav>
        </details>
      </header>
      <main>
        <section className={styles.hero} aria-labelledby="xworkmate-title">
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>{copy.hero.badge}</p>
            <h1 id="xworkmate-title">
              {copy.hero.headline[0]} <span>{copy.hero.headline[1]}</span>
            </h1>
            <p className={styles.intro}>{copy.intro}</p>
            {actions(copy.heroAction)}
            <ul className={styles.platforms}>
              {platforms.map((name) => (
                <li key={name}>
                  <Image
                    src={`/marketing/xworkmate/platform-${name.toLowerCase()}.webp`}
                    width={17}
                    height={18}
                    alt=""
                  />
                  {name}
                </li>
              ))}
            </ul>
          </div>
          <a
            className={styles.scene}
            href={dashboard}
            target="_blank"
            rel="noreferrer"
            aria-label={copy.fullDashboardLabel}
          >
            <Image
              src="/marketing/xworkmate/desktop-scene.webp"
              width={523}
              height={432}
              sizes="(max-width: 760px) 100vw, 51vw"
              alt={copy.dashboardAlt}
              priority
            />
          </a>
          <a
            className={styles.down}
            href="#architecture"
            aria-label={copy.architecture}
          >
            <ChevronDown size={25} />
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
          <div className={styles.diagram}>
            <div className={styles.actor}>
              <i>
                <UserRound aria-hidden />
              </i>
              <div>
                <h3>{copy.person[0]}</h3>
                <p>{copy.person[1]}</p>
              </div>
            </div>
            <ArrowLeftRight className={styles.connector} aria-hidden />
            <div className={styles.hub}>
              <div className={styles.hubName}>
                <Image src={brand} width={56} height={56} alt="" />
                <div>
                  <h3>XWorkmate</h3>
                  <p>{copy.workspace}</p>
                </div>
              </div>
              <ul>
                {copy.capabilities.map((label, index) => {
                  const Icon = capabilityIcons[index];
                  return (
                    <li key={label}>
                      <Icon aria-hidden />
                      {label}
                    </li>
                  );
                })}
              </ul>
            </div>
            <ArrowLeftRight className={styles.connector} aria-hidden />
            <div className={styles.peers}>
              {[copy.agent, copy.team].map(([title, description], index) => {
                const Icon = index === 0 ? Bot : UsersRound;
                return (
                  <div key={title}>
                    <i>
                      <Icon aria-hidden />
                    </i>
                    <div>
                      <h3>{title}</h3>
                      <p>{description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        <section className={styles.guide} aria-labelledby="guide-title">
          <div>
            <p className={styles.kicker}>{copy.work}</p>
            <h2 id="guide-title">
              {copy.workTitle.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h2>
            <p className={styles.lead}>{copy.workLead}</p>
            <ul className={styles.benefits}>
              {copy.benefits.map((label, index) => {
                const Icon = benefitIcons[index];
                return (
                  <li key={label}>
                    <Icon aria-hidden />
                    {label}
                  </li>
                );
              })}
            </ul>
          </div>
          <Image
            className={styles.photo}
            src="/marketing/xworkmate/focused-work.webp"
            alt={copy.photoAlt}
            width={482}
            height={301}
            sizes="(max-width: 760px) 94vw, 47vw"
          />
        </section>
        <section
          className={styles.start}
          id="source-and-downloads"
          aria-labelledby="source-title"
        >
          <h2 id="source-title">{copy.start}</h2>
          {actions(copy.navigation.cta.label)}
          <p className={styles.support}>
            {copy.supports}　{platforms.join("　·　")}
          </p>
        </section>
      </main>
      <footer className={styles.footer}>
        <span>{copy.navigation.copyright}</span>
        {copy.footerLinks.map((link) => (
          <BoundaryLink key={link.href} href={link.href}>
            {link.label}
          </BoundaryLink>
        ))}
      </footer>
    </div>
  );
}
