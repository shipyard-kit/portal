"use client";

import Image from "next/image";
import Link from "next/link";
import BoundaryLink from "@/components/common/BoundaryLink";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { ChevronDown } from "lucide-react";

import { XWorkLogoMark } from "@/components/icons/brand";
import { resolveSurfaceManifest } from "@/config/surface-manifests";
import { usePublicNavigation } from "@/lib/use-public-navigation";
import { getExtensionRegistry } from "@extensions/loader";
import { isSidebarItemActive, resolveSubNavActiveKey } from "@extensions/sidebar";
import type { ResolvedSidebarItem, ResolvedSidebarSection } from "@extensions/types";
import { useLanguage } from "@i18n/LanguageProvider";
import { translations } from "@i18n/translations";
import { cn } from "@lib/utils";
import { useUserStore } from "@lib/userStore";

const PlaceholderIcon: ComponentType<{ className?: string }> = () => null;

export interface PanelSidebarContentProps {
  onNavigate?: () => void;
  collapsed?: boolean;
}

/**
 * Pure kernel-driven renderer for the /panel left sidebar.
 * All sections, items, labels, icons, ordering, RBAC guards, sub-trees,
 * collapsible defaults, and footer CTAs are declared by registered plugins
 * and resolved through the extension kernel.
 */
export function PanelSidebarContent({
  onNavigate,
  collapsed = false,
}: PanelSidebarContentProps) {
  const pathname = usePathname();
  const { language } = useLanguage();
  const { host } = usePublicNavigation();
  const surfaceManifest = useMemo(() => resolveSurfaceManifest(host), [host]);
  const user = useUserStore((state) => state.user);
  const registry = getExtensionRegistry();
  const copy = translations[language].userCenter;

  const sections = useMemo<ResolvedSidebarSection[]>(
    () =>
      registry.resolveSidebar({
        user,
        surfaceManifest,
        language,
      }),
    [language, registry, surfaceManifest, user],
  );

  const footerAction = useMemo(
    () =>
      registry.resolveFooterAction({
        user,
        surfaceManifest,
        language,
      }),
    [language, registry, surfaceManifest, user],
  );

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [subNavKeys, setSubNavKeys] = useState<Record<string, string>>({});

  const subNavItems = useMemo(() => {
    const items: Array<{ key: string; item: ResolvedSidebarItem }> = [];
    for (const section of sections) {
      for (const item of section.items) {
        if (item.subNav) {
          items.push({ key: item.id ?? item.href, item });
        }
      }
    }
    return items;
  }, [sections]);

  useEffect(() => {
    if (subNavItems.length === 0) {
      return;
    }

    const syncAll = () => {
      const search = typeof window !== "undefined" ? window.location.search : "";
      setSubNavKeys((prev) => {
        let changed = false;
        const next: Record<string, string> = { ...prev };
        for (const { key, item } of subNavItems) {
          const resolved = resolveSubNavActiveKey(item.subNav!, search);
          if (next[key] !== resolved) {
            next[key] = resolved;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    };

    syncAll();

    const syncEvents = new Set<string>();
    for (const { item } of subNavItems) {
      if (item.subNav?.syncEvent) {
        syncEvents.add(item.subNav.syncEvent);
      }
    }

    window.addEventListener("popstate", syncAll);
    for (const eventName of syncEvents) {
      window.addEventListener(eventName, syncAll);
    }

    return () => {
      window.removeEventListener("popstate", syncAll);
      for (const eventName of syncEvents) {
        window.removeEventListener(eventName, syncAll);
      }
    };
  }, [pathname, subNavItems]);

  const isSectionExpanded = (section: ResolvedSidebarSection) =>
    expandedSections[section.id] ?? section.defaultExpanded;

  const toggleSection = (section: ResolvedSidebarSection) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section.id]: !(prev[section.id] ?? section.defaultExpanded),
    }));
  };

  const renderItem = (item: ResolvedSidebarItem) => {
    const Icon = item.icon ?? PlaceholderIcon;
    const tooltip = item.description ? `${item.label} · ${item.description}` : item.label;
    const inner = (
      <>
        <Icon className="xds-ico" aria-hidden="true" />
        <span className="xds-nav-item-label truncate">{item.label}</span>
      </>
    );

    if (item.disabled) {
      return (
        <div
          key={item.href}
          className="xds-nav-item xds-is-disabled select-none"
          title={tooltip}
          aria-disabled="true"
        >
          {inner}
        </div>
      );
    }

    const isExternal = /^https?:\/\//i.test(item.href);
    if (isExternal) {
      return (
        <div key={item.href}>
          <a
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onNavigate?.()}
            title={tooltip}
            className="xds-nav-item"
          >
            {inner}
          </a>
        </div>
      );
    }

    const active = isSidebarItemActive(pathname, item.href, item.activeMatch);
    const subNav = item.subNav;
    const showSubNav = Boolean(subNav && !(subNav.hideWhenCollapsed && collapsed));
    const itemKey = item.id ?? item.href;
    const activeSubKey = subNav ? (subNavKeys[itemKey] ?? subNav.defaultKey) : undefined;
    const onItemSubTree = isSidebarItemActive(pathname, item.href, "startsWith");

    return (
      <div key={item.href}>
        <Link
          href={item.href}
          onClick={() => {
            if (subNav) {
              setSubNavKeys((prev) => ({ ...prev, [itemKey]: subNav.defaultKey }));
              if (subNav.syncEvent) {
                window.dispatchEvent(new Event(subNav.syncEvent));
              }
            }
            onNavigate?.();
          }}
          title={tooltip}
          className={cn(
            "xds-nav-item",
            active && !showSubNav && "xds-is-active",
            active && showSubNav && activeSubKey === subNav?.defaultKey && "xds-is-active",
          )}
        >
          {inner}
        </Link>
        {showSubNav && subNav ? (
          <div className="mt-0.5 ml-3 border-l border-[color:var(--color-surface-border)] pl-2 space-y-0.5">
            {subNav.items.map((sub) => {
              const SubIcon = sub.icon ?? PlaceholderIcon;
              const subActive = onItemSubTree && activeSubKey === sub.key;
              return (
                <Link
                  key={sub.key}
                  href={sub.href}
                  onClick={() => {
                    setSubNavKeys((prev) => ({ ...prev, [itemKey]: sub.key }));
                    if (subNav.syncEvent) {
                      window.dispatchEvent(new Event(subNav.syncEvent));
                    }
                    onNavigate?.();
                  }}
                  className={cn(
                    "xds-nav-item text-[13px] min-h-[34px]",
                    subActive && "xds-is-active",
                  )}
                >
                  <SubIcon className="xds-ico" aria-hidden="true" />
                  <span className="xds-nav-item-label truncate">{sub.label}</span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  };

  const renderSection = (section: ResolvedSidebarSection) => {
    if (section.collapsible) {
      const expanded = isSectionExpanded(section);
      const SectionIcon = section.icon ?? PlaceholderIcon;
      const tooltip = section.description
        ? `${section.label} · ${section.description}`
        : section.label;

      return (
        <div key={section.id} className="xds-nav-group">
          <button
            type="button"
            onClick={() => toggleSection(section)}
            aria-expanded={expanded}
            aria-controls={section.ariaId}
            title={tooltip}
            className="xds-nav-item w-full"
          >
            <SectionIcon className="xds-ico" aria-hidden="true" />
            <span className="xds-nav-item-label truncate">{section.label}</span>
            <ChevronDown
              className={cn("xds-ico xds-caret", expanded && "xds-is-open")}
              aria-hidden="true"
            />
          </button>
          {expanded ? (
            <div id={section.ariaId} className="mt-1">
              {section.items.map(renderItem)}
            </div>
          ) : null}
        </div>
      );
    }

    return (
      <div key={section.id} className="xds-nav-group">
        <div className="xds-nav-label">{section.label}</div>
        {section.items.map(renderItem)}
      </div>
    );
  };

  const FooterIcon = footerAction?.icon ?? PlaceholderIcon;

  return (
    <>
      <BoundaryLink
        href="/"
        className="xds-sidebar-brand block hover:opacity-85 transition-opacity"
        title={language === "zh" ? "返回主页" : "Back to homepage"}
      >
        <span className="xds-logo-mark p-0.5 bg-transparent">
          {surfaceManifest.brandMarkSrc ? (
            <Image
              src={surfaceManifest.brandMarkSrc}
              alt=""
              width={24}
              height={24}
              className="w-full h-full rounded-[inherit] object-cover"
              aria-hidden="true"
            />
          ) : (
            <XWorkLogoMark className="w-full h-full" aria-hidden="true" />
          )}
        </span>
        <div className="xds-sidebar-brand-text min-w-0">
          <div
            className="xds-t-body-sm"
            style={{ fontWeight: "var(--fw-semibold)" }}
          >
            {surfaceManifest.brandName}
          </div>
          <div className="xds-t-caption">{copy.overview.heading}</div>
        </div>
      </BoundaryLink>

      <nav className="xds-sidebar-nav">{sections.map(renderSection)}</nav>

      {footerAction ? (
        <div className="xds-sidebar-foot">
          <Link
            href={footerAction.href}
            onClick={onNavigate}
            className="xds-btn xds-btn-primary xds-btn-block"
            title={footerAction.description || footerAction.label}
          >
            <FooterIcon className="xds-ico" aria-hidden="true" />
            <span className="xds-nav-item-label">{footerAction.label}</span>
          </Link>
        </div>
      ) : null}
    </>
  );
}
