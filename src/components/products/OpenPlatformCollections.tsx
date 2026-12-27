"use client";

import {
  Activity,
  ArrowRight,
  BookOpen,
  Brain,
  FileText,
  GitBranch,
  Layers,
  Network,
  Newspaper,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import BoundaryLink from "@/components/common/BoundaryLink";
import collectionsData from "@/data/content/open-platform-collections.json";
import styles from "./OpenPlatformCollections.module.css";

type Locale = "zh" | "en";

type LinkItem = { label: string; href: string };

type SolutionGroup = {
  title: string;
  description: string;
  links: LinkItem[];
};

const TOPIC_ICONS: Record<string, LucideIcon> = {
  "git-branch": GitBranch,
  layers: Layers,
  "shield-check": ShieldCheck,
  activity: Activity,
  brain: Brain,
  network: Network,
};

const SECTION_IDS = ["topics", "columns", "ebooks", "whitepapers"] as const;

function CountBadge({ count, unit }: { count: number; unit: string }) {
  return (
    <span className={styles.badge}>
      <strong>{count}</strong> {unit}
    </span>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  badges,
  id,
}: {
  eyebrow: string;
  title: string;
  description: string;
  badges: { count: number; unit: string }[];
  id: string;
}) {
  return (
    <div className={styles.heading}>
      <p className={styles.eyebrow}>{eyebrow}</p>
      <div className={styles.headingRow}>
        <h2 id={`${id}-title`}>{title}</h2>
        <div className={styles.badges}>
          {badges.map((badge) => (
            <CountBadge key={badge.unit} {...badge} />
          ))}
        </div>
      </div>
      <p className={styles.lead}>{description}</p>
    </div>
  );
}

export default function OpenPlatformCollections({
  locale,
  solutions,
}: {
  locale: Locale;
  solutions: SolutionGroup[];
}) {
  const copy = collectionsData[locale];
  const { sections, labels } = copy;
  const bookCount = copy.ebookGroups.reduce(
    (total, group) => total + group.books.length,
    0,
  );
  const counts: Record<(typeof SECTION_IDS)[number], number> = {
    topics: copy.topics.length,
    columns: copy.columns.length,
    ebooks: bookCount,
    whitepapers: copy.whitepapers.length,
  };

  return (
    <div className={styles.collections} data-testid="open-platform-collections">
      <nav className={styles.anchorNav} aria-label={copy.navLabel}>
        <div className={styles.container}>
          <p className={styles.anchorLabel}>{copy.navLabel}</p>
          <ul className={styles.anchorList}>
            {SECTION_IDS.map((id, index) => (
              <li key={id}>
                <a href={`#${id}`} className={styles.anchorLink}>
                  <span className={styles.anchorIndex}>0{index + 1}</span>
                  <span>{sections[id].nav}</span>
                  <span className={styles.anchorCount}>{counts[id]}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <section
        id="topics"
        className={styles.section}
        aria-labelledby="topics-title"
      >
        <div className={styles.container}>
          <SectionHeading
            id="topics"
            eyebrow={sections.topics.eyebrow}
            title={sections.topics.title}
            description={sections.topics.description}
            badges={[
              { count: counts.topics, unit: sections.topics.unit },
            ]}
          />
          <div className={styles.topicGrid}>
            {copy.topics.map((topic) => {
              const Icon = TOPIC_ICONS[topic.icon] ?? Layers;
              return (
                <article key={topic.title} className={styles.card}>
                  <span className={styles.icon}>
                    <Icon size={24} aria-hidden="true" />
                  </span>
                  <h3>{topic.title}</h3>
                  <p className={styles.description}>{topic.description}</p>
                  <div className={styles.cardLinks}>
                    <BoundaryLink href={topic.href} className={styles.textLink}>
                      {topic.linkLabel}
                      <ArrowRight size={16} aria-hidden="true" />
                    </BoundaryLink>
                    {"repo" in topic && topic.repo ? (
                      <BoundaryLink
                        href={topic.repo.href}
                        className={styles.repoLink}
                      >
                        <GitBranch size={14} aria-hidden="true" />
                        {topic.repo.label}
                      </BoundaryLink>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="columns"
        className={`${styles.section} ${styles.muted}`}
        aria-labelledby="columns-title"
      >
        <div className={styles.container}>
          <SectionHeading
            id="columns"
            eyebrow={sections.columns.eyebrow}
            title={sections.columns.title}
            description={sections.columns.description}
            badges={[
              { count: counts.columns, unit: sections.columns.unit },
            ]}
          />
          <ol className={styles.columnGrid}>
            {copy.columns.map((column) => (
              <li key={column.id}>
                <BoundaryLink href={column.href} className={styles.columnCard}>
                  <span className={styles.columnTop}>
                    <span className={styles.columnId}>{column.id}</span>
                    <Newspaper size={18} aria-hidden="true" />
                  </span>
                  <span className={styles.columnTitle}>{column.title}</span>
                  <span className={styles.columnDescription}>
                    {column.description}
                  </span>
                  <span className={styles.columnCta}>
                    {labels.readColumn}
                    <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </BoundaryLink>
              </li>
            ))}
          </ol>
          <BoundaryLink
            href={sections.columns.cta.href}
            className={styles.secondaryLink}
          >
            {sections.columns.cta.label}
            <ArrowRight size={16} aria-hidden="true" />
          </BoundaryLink>
        </div>
      </section>

      <section
        id="ebooks"
        className={styles.section}
        aria-labelledby="ebooks-title"
      >
        <div className={styles.container}>
          <SectionHeading
            id="ebooks"
            eyebrow={sections.ebooks.eyebrow}
            title={sections.ebooks.title}
            description={sections.ebooks.description}
            badges={[{ count: bookCount, unit: sections.ebooks.unit }]}
          />
          {copy.ebookGroups.map((group) => (
            <div key={group.title} className={styles.bookGroup}>
              <div className={styles.groupHeader}>
                <h3>{group.title}</h3>
                <span className={styles.groupMeta}>
                  {group.subtitle} · {group.books.length}{" "}
                  {sections.ebooks.unit}
                </span>
              </div>
              <ul className={styles.bookGrid}>
                {group.books.map((book) => (
                  <li key={book.slug}>
                    <BoundaryLink href={book.href} className={styles.bookCard}>
                      <span className={styles.bookCover} aria-hidden="true">
                        <BookOpen size={20} />
                        <span>{book.version}</span>
                      </span>
                      <span className={styles.bookBody}>
                        <span className={styles.bookTitle}>{book.title}</span>
                        <span className={styles.bookDescription}>
                          {book.description}
                        </span>
                        <span className={styles.columnCta}>
                          {labels.readBook}
                          <ArrowRight size={16} aria-hidden="true" />
                        </span>
                      </span>
                    </BoundaryLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <BoundaryLink
            href={sections.ebooks.cta.href}
            className={styles.primaryLink}
          >
            {sections.ebooks.cta.label}
            <ArrowRight size={16} aria-hidden="true" />
          </BoundaryLink>
        </div>
      </section>

      <section
        id="whitepapers"
        className={`${styles.section} ${styles.muted}`}
        aria-labelledby="whitepapers-title"
      >
        <div className={styles.container}>
          <SectionHeading
            id="whitepapers"
            eyebrow={sections.whitepapers.eyebrow}
            title={sections.whitepapers.title}
            description={sections.whitepapers.description}
            badges={[
              {
                count: counts.whitepapers,
                unit: sections.whitepapers.unit,
              },
              {
                count: solutions.length,
                unit: sections.whitepapers.solutionsUnit,
              },
            ]}
          />
          <h3 className={styles.subheading}>{labels.whitepapersTitle}</h3>
          <ul className={styles.whitepaperGrid}>
            {copy.whitepapers.map((paper, index) => (
              <li key={paper.href}>
                <BoundaryLink
                  href={paper.href}
                  className={styles.whitepaperCard}
                >
                  <span className={styles.whitepaperTop}>
                    <FileText size={18} aria-hidden="true" />
                    <span className={styles.columnId}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </span>
                  <span className={styles.columnTitle}>{paper.title}</span>
                  <span className={styles.columnDescription}>
                    {paper.description}
                  </span>
                  <span className={styles.columnCta}>
                    {labels.readWhitepaper}
                    <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </BoundaryLink>
              </li>
            ))}
          </ul>
          <div className={styles.actions}>
            <BoundaryLink
              href={sections.whitepapers.cta.href}
              className={styles.primaryLink}
            >
              {sections.whitepapers.cta.label}
              <ArrowRight size={16} aria-hidden="true" />
            </BoundaryLink>
            <BoundaryLink
              href={sections.whitepapers.referenceCta.href}
              className={styles.secondaryLink}
            >
              {sections.whitepapers.referenceCta.label}
              <ArrowRight size={16} aria-hidden="true" />
            </BoundaryLink>
          </div>

          <div id="solutions" className={styles.solutions}>
            <h3 className={styles.subheading}>{labels.solutionsTitle}</h3>
            <p className={styles.lead}>{labels.solutionsDescription}</p>
            {copy.featuredSolutions?.length ? (
              <div
                className={styles.featuredSolutions}
                data-testid="open-platform-featured-solutions"
              >
                {copy.featuredSolutions.map((item) => (
                  <article key={item.href} className={styles.featuredSolution}>
                    <p className={styles.eyebrow}>
                      {item.eyebrow ?? labels.featuredSolutionLabel}
                    </p>
                    <h4 className={styles.solutionTitle}>{item.title}</h4>
                    <p className={styles.description}>{item.description}</p>
                    <BoundaryLink href={item.href} className={styles.textLink}>
                      {labels.readSolution}
                      <ArrowRight size={16} aria-hidden="true" />
                    </BoundaryLink>
                  </article>
                ))}
              </div>
            ) : null}
            <div className={styles.solutionGrid}>
              {solutions.map((group) => (
                <article key={group.title} className={styles.card}>
                  <h4 className={styles.solutionTitle}>{group.title}</h4>
                  <p className={styles.description}>{group.description}</p>
                  <ul className={styles.solutionLinks}>
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <BoundaryLink
                          href={link.href}
                          className={styles.textLink}
                        >
                          {link.label}
                          <ArrowRight size={16} aria-hidden="true" />
                        </BoundaryLink>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
