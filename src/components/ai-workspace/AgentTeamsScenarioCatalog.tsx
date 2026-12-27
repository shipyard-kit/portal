"use client";

import {
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  FolderGit2,
  Pin,
  Plus,
  Puzzle,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";

import {
  AGENT_TEAM_SCENARIO_CATEGORIES,
  CURATED_AGENT_TEAM_SCENARIOS,
  filterAgentTeamScenarios,
  mergeAgentTeamScenarios,
  parseCustomScenarioTemplates,
  readCustomScenarioTemplates,
  readPinnedScenarioIds,
  resolveScenarioCoverBackground,
  sortAgentTeamScenariosByPinned,
  togglePinnedScenarioId,
  writeCustomScenarioTemplates,
  writePinnedScenarioIds,
  type AgentTeamScenarioFilterCategory,
  type AgentTeamScenarioTemplate,
} from "@/lib/ai-workspace/agent-teams/agent-teams-catalog";
import { cn } from "@/lib/utils";

type AgentTeamsScenarioCatalogProps = {
  onApplyTemplate: (template: AgentTeamScenarioTemplate) => void;
};

export function AgentTeamsScenarioCatalog({
  onApplyTemplate,
}: AgentTeamsScenarioCatalogProps) {
  const [customTemplates, setCustomTemplates] = useState<
    readonly AgentTeamScenarioTemplate[]
  >([]);
  const [pinnedIds, setPinnedIds] = useState<readonly string[]>([]);
  const [category, setCategory] =
    useState<AgentTeamScenarioFilterCategory>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importJson, setImportJson] = useState("");
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCustomTemplates(readCustomScenarioTemplates());
    setPinnedIds(readPinnedScenarioIds());
  }, []);

  const allTemplates = useMemo(
    () =>
      mergeAgentTeamScenarios(
        CURATED_AGENT_TEAM_SCENARIOS,
        [],
        customTemplates,
      ),
    [customTemplates],
  );

  const visibleTemplates = useMemo(() => {
    const filtered = filterAgentTeamScenarios(allTemplates, {
      category,
      query,
      pinnedIds,
    });
    return sortAgentTeamScenariosByPinned(filtered, pinnedIds);
  }, [allTemplates, category, pinnedIds, query]);

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const activeTemplate = useMemo(
    () =>
      selectedId
        ? (allTemplates.find((item) => item.id === selectedId) ?? null)
        : null,
    [allTemplates, selectedId],
  );

  const handleTogglePin = (templateId: string) => {
    setPinnedIds((current) => {
      const next = togglePinnedScenarioId(current, templateId);
      writePinnedScenarioIds(next);
      return next;
    });
  };

  const handleImportSubmit = () => {
    setImportError("");
    setImportSuccess("");
    const parsed = parseCustomScenarioTemplates(importJson);
    if (!parsed.ok) {
      setImportError(parsed.error);
      return;
    }
    const mergedMap = new Map<string, AgentTeamScenarioTemplate>();
    for (const item of customTemplates) {
      mergedMap.set(item.id, item);
    }
    for (const item of parsed.templates) {
      mergedMap.set(item.id, item);
    }
    const nextCustom = Array.from(mergedMap.values());
    setCustomTemplates(nextCustom);
    writeCustomScenarioTemplates(nextCustom);
    setImportJson("");
    setImportSuccess(`已成功导入 ${parsed.templates.length} 个场景模板。`);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const content = await file.text();
      setImportJson(content);
      setImportError("");
      setImportSuccess("");
    } catch (error) {
      setImportError(
        `读取文件失败：${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };

  const handleExport = () => {
    const exportPayload =
      customTemplates.length > 0 ? customTemplates : allTemplates;
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "agent-teams-scenarios.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleApply = (template: AgentTeamScenarioTemplate) => {
    onApplyTemplate(template);
    setCopiedId(template.id);
    setSelectedId(null);
    window.setTimeout(() => {
      setCopiedId((current) => (current === template.id ? null : current));
    }, 1800);
  };

  return (
    <section
      aria-label="AgentTeams 场景模板目录"
      data-testid="agent-teams-catalog"
      className="space-y-4"
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-lg font-semibold tracking-tight text-[#17181c] dark:text-text">
            AgentTeams 场景模板目录
          </h2>
          <span
            data-testid="agent-teams-count-badge"
            className="inline-flex items-center rounded-full bg-[#eef5fe] px-2.5 py-0.5 text-xs font-medium text-[#075ecc] dark:bg-primary-muted dark:text-primary"
          >
            {allTemplates.length} 个精选模板
          </span>
        </div>
        <p className="text-xs leading-5 text-[#697386] dark:text-text-muted">
          悬停卡片浮动查看详情，点击卡片查看完整配置与提示词，一键填充到 Bot 团队（支持导入 / 导出 JSON 模板）。
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            data-testid="agent-teams-import-toggle"
            onClick={() => {
              setImportOpen((open) => !open);
              setImportError("");
              setImportSuccess("");
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d7dde6] bg-white px-3 text-xs font-medium text-[#3d4553] transition hover:bg-[#f6f8fb] dark:border-surface-border dark:text-text dark:hover:bg-surface-muted"
          >
            <Plus className="size-3.5" />
            导入 JSON 模板
          </button>
          <button
            type="button"
            data-testid="agent-teams-export"
            onClick={handleExport}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d7dde6] bg-white px-3 text-xs font-medium text-[#3d4553] transition hover:bg-[#f6f8fb] dark:border-surface-border dark:text-text dark:hover:bg-surface-muted"
          >
            <Download className="size-3.5" />
            导出 JSON
          </button>
          <Link
            href="/ai-workspace?view=marketplace"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d7dde6] bg-white px-3 text-xs font-medium text-[#3d4553] transition hover:bg-[#f6f8fb] dark:border-surface-border dark:text-text dark:hover:bg-surface-muted"
          >
            <Puzzle className="size-3.5" />
            插件市场
          </Link>
        </div>
      </div>

      {importOpen ? (
        <div
          data-testid="agent-teams-import-panel"
          className="rounded-xl border border-[#d7dde6] bg-white p-4 shadow-sm dark:border-surface-border"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#17181c] dark:text-text">
              粘贴单个或数组形式的 JSON 场景模板
            </span>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(event) => void handleFileChange(event)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#d7dde6] px-2.5 text-xs text-[#3d4553] hover:bg-[#f6f8fb] dark:border-surface-border dark:text-text"
              >
                <Upload className="size-3.5" />
                选择文件
              </button>
              <button
                type="button"
                aria-label="关闭导入面板"
                onClick={() => setImportOpen(false)}
                className="grid size-7 place-items-center rounded-md text-[#697386] hover:bg-[#f6f8fb]"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
          <textarea
            value={importJson}
            onChange={(event) => setImportJson(event.target.value)}
            placeholder='{"id":"my-scenario","titleZh":"我的场景","promptZh":"..."}'
            className="h-28 w-full resize-y rounded-lg border border-[#d7dde6] bg-[#f8fafc] p-2.5 font-mono text-xs outline-none focus:border-[#075ecc] dark:border-surface-border dark:bg-surface"
          />
          {importError ? (
            <p role="alert" className="mt-2 text-xs text-red-600">
              {importError}
            </p>
          ) : null}
          {importSuccess ? (
            <p className="mt-2 text-xs text-emerald-700">{importSuccess}</p>
          ) : null}
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="h-8 rounded-lg border border-[#d7dde6] px-3 text-xs text-[#3d4553] hover:bg-[#f6f8fb]"
            >
              取消
            </button>
            <button
              type="button"
              data-testid="agent-teams-import-submit"
              onClick={handleImportSubmit}
              className="h-8 rounded-lg bg-[#075ecc] px-3.5 text-xs font-medium text-white hover:bg-[#0452b6]"
            >
              校验并导入
            </button>
          </div>
        </div>
      ) : null}

      <div className="space-y-3">
        <div
          role="tablist"
          aria-label="场景分类"
          className="flex flex-wrap items-center gap-1.5"
        >
          {AGENT_TEAM_SCENARIO_CATEGORIES.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`agent-teams-category-${item.id}`}
                onClick={() => setCategory(item.id)}
                className={cn(
                  "h-8 rounded-lg border px-3 text-xs font-medium transition",
                  active
                    ? "border-[#075ecc] bg-[#eef5fe] text-[#075ecc] dark:border-[color:var(--color-primary-border)] dark:bg-primary-muted dark:text-primary"
                    : "border-[#e4e8ef] bg-white text-[#566174] hover:bg-[#f6f8fb] dark:border-surface-border dark:text-text-muted dark:hover:bg-surface-muted",
                )}
              >
                {item.labelZh}
              </button>
            );
          })}
        </div>

        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8a93a2]" />
          <input
            type="search"
            value={query}
            data-testid="agent-teams-search"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索场景、插件、Skills 或工作空间..."
            className="h-9 w-full rounded-lg border border-[#d7dde6] bg-white pl-9 pr-3 text-sm text-[#17181c] outline-none transition placeholder:text-[#9aa3b2] focus:border-[#075ecc] dark:border-surface-border dark:text-text dark:placeholder:text-text-subtle"
          />
        </div>
      </div>

      {visibleTemplates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#d7dde6] bg-white px-6 py-12 text-center text-sm text-[#697386] dark:border-surface-border dark:text-text-muted">
          没有匹配的场景模板，请尝试切换分类或清空搜索词。
        </div>
      ) : (
        <div
          data-testid="agent-teams-grid"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {visibleTemplates.map((template) => {
            const isPinned = pinnedSet.has(template.id);
            const background = resolveScenarioCoverBackground(template);
            const skillCount = template.requiredSkills?.length ?? 0;
            const workspaceCount = template.workspaces?.length ?? 0;
            return (
              <div
                key={template.id}
                role="button"
                tabIndex={0}
                data-testid={`agent-teams-card-${template.id}`}
                onClick={() => setSelectedId(template.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedId(template.id);
                  }
                }}
                style={{
                  backgroundImage: background,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
                className="group relative flex min-h-56 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-slate-900/10 p-4 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#075ecc]"
              >
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-slate-950/20" />

                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full border border-white/25 bg-slate-950/45 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
                      {template.badgeZh}
                    </span>
                    {template.hasHumanGate ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-slate-950/50 px-2.5 py-0.5 text-xs font-medium text-amber-100 backdrop-blur-sm">
                        <ShieldCheck className="size-3" />
                        人工审批闸门
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    data-testid={`agent-teams-pin-${template.id}`}
                    aria-pressed={isPinned}
                    aria-label={isPinned ? `取消置顶 ${template.titleZh}` : `置顶 ${template.titleZh}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleTogglePin(template.id);
                    }}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm transition",
                      isPinned
                        ? "border-amber-300/70 bg-amber-400/25 text-amber-100"
                        : "border-white/25 bg-slate-950/45 text-white/90 hover:bg-white/20",
                    )}
                  >
                    <Pin className={cn("size-3", isPinned && "fill-current")} />
                    {isPinned ? "已置顶" : "置顶"}
                  </button>
                </div>

                <div className="relative z-10 mt-auto space-y-1.5 pt-10">
                  <h3 className="text-base font-semibold leading-snug text-white drop-shadow-sm">
                    {template.titleZh}
                  </h3>
                  <p className="text-xs text-white/80">
                    {template.roles.length} 角色 · {template.recommendedPlugins.length} 插件 · {skillCount} Skills · {workspaceCount} 工作空间
                  </p>
                </div>

                <div className="pointer-events-none absolute inset-x-3 bottom-3 top-12 z-20 flex flex-col justify-between rounded-xl border border-white/60 bg-white/95 p-3.5 text-[#17181c] opacity-0 shadow-xl backdrop-blur-md transition duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                  <div className="space-y-2 overflow-hidden">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="truncate text-sm font-semibold text-[#17181c]">
                        {template.titleZh}
                      </h4>
                      {copiedId === template.id ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-700">
                          <Check className="size-3.5" />
                          已填充
                        </span>
                      ) : null}
                    </div>
                    <p className="line-clamp-3 text-xs leading-5 text-[#475467]">
                      {template.summaryZh}
                    </p>
                    {template.roles.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1">
                        {template.roles.map((role, index) => (
                          <span
                            key={role.id}
                            className="inline-flex items-center gap-1 text-xs text-[#344054]"
                          >
                            {index > 0 ? (
                              <ArrowRight className="size-3 text-[#98a2b3]" />
                            ) : null}
                            <span className="rounded bg-[#f2f4f7] px-1.5 py-0.5">
                              {role.labelZh}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <p className="mt-2 truncate border-t border-[#eaecf0] pt-2 text-xs text-[#344054]">
                    <span className="font-semibold">交付物：</span>
                    {template.deliverableZh}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTemplate ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeTemplate.titleZh}
          data-testid="agent-teams-detail-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#e4e8ef] bg-white shadow-2xl dark:border-surface-border"
            onClick={(event) => event.stopPropagation()}
          >
            <div
              style={{
                backgroundImage: resolveScenarioCoverBackground(activeTemplate),
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
              className="relative shrink-0 p-6 text-white"
            >
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/55 to-slate-950/40" />
              <div className="relative z-10 flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-white/25 bg-slate-950/45 px-2.5 py-0.5 text-xs font-medium">
                      {activeTemplate.badgeZh}
                    </span>
                    {activeTemplate.hasHumanGate ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-slate-950/50 px-2.5 py-0.5 text-xs font-medium text-amber-100">
                        <ShieldCheck className="size-3.5" />
                        人工审批闸门
                      </span>
                    ) : null}
                  </div>
                  <h3 className="text-xl font-semibold">
                    {activeTemplate.titleZh}
                  </h3>
                  <p className="max-w-2xl text-sm leading-6 text-white/85">
                    {activeTemplate.summaryZh}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="返回模板目录"
                  data-testid="agent-teams-detail-close"
                  onClick={() => setSelectedId(null)}
                  className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/25 bg-slate-950/45 text-white hover:bg-white/20"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
              {activeTemplate.roles.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#697386]">
                    协同角色链
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeTemplate.roles.map((role, index) => (
                      <div key={role.id} className="flex items-center gap-2">
                        {index > 0 ? (
                          <ArrowRight className="size-4 text-[#98a2b3]" />
                        ) : null}
                        <span className="rounded-lg border border-[#e4e8ef] bg-[#f8fafc] px-3 py-1.5 text-xs font-medium text-[#17181c]">
                          {role.labelZh}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#697386]">
                  预期交付物
                </h4>
                <p className="rounded-lg border border-[#e4e8ef] bg-[#f8fafc] px-3 py-2 text-sm text-[#17181c]">
                  {activeTemplate.deliverableZh}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#697386]">
                    <Puzzle className="size-3.5" />
                    推荐插件 ({activeTemplate.recommendedPlugins.length})
                  </h4>
                  <ul className="space-y-1.5">
                    {activeTemplate.recommendedPlugins.map((plugin) => (
                      <li
                        key={plugin.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#eef1f5] px-3 py-1.5 text-xs"
                      >
                        <span className="truncate font-mono text-[#17181c]">
                          {plugin.id}
                        </span>
                        {plugin.required ? (
                          <span className="shrink-0 rounded bg-[#eef5fe] px-1.5 py-0.5 text-xs text-[#075ecc]">
                            必需
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#697386]">
                    <Sparkles className="size-3.5" />
                    依赖 Skills ({activeTemplate.requiredSkills?.length ?? 0})
                  </h4>
                  <ul className="space-y-1.5">
                    {(activeTemplate.requiredSkills ?? []).map((skill) => (
                      <li
                        key={skill.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#eef1f5] px-3 py-1.5 text-xs"
                      >
                        <span className="truncate font-mono text-[#17181c]">
                          {skill.label}
                        </span>
                        {skill.required ? (
                          <span className="shrink-0 rounded bg-[#eef5fe] px-1.5 py-0.5 text-xs text-[#075ecc]">
                            必需
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {(activeTemplate.workspaces?.length ?? 0) > 0 ? (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#697386]">
                    <FolderGit2 className="size-3.5" />
                    关联工作空间 ({activeTemplate.workspaces?.length ?? 0})
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(activeTemplate.workspaces ?? []).map((ws) => (
                      <div
                        key={ws.id}
                        className="rounded-lg border border-[#eef1f5] bg-[#f8fafc] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#17181c]">
                            {ws.labelZh}
                          </span>
                          {ws.readOnly ? (
                            <span className="rounded bg-[#e4e8ef] px-1.5 py-0.5 text-xs text-[#475467]">
                              只读
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[#697386]">
                          {ws.pathHint}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#697386]">
                  场景启动提示词
                </h4>
                <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#e4e8ef] bg-[#f8fafc] p-3 font-mono text-xs leading-5 text-[#17181c]">
                  {activeTemplate.promptZh}
                </pre>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[#eef1f5] bg-[#f8fafc] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="h-9 rounded-lg border border-[#d7dde6] bg-white px-4 text-sm text-[#3d4553] hover:bg-[#f6f8fb]"
              >
                关闭
              </button>
              <Link
                href="/ai-workspace"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d7dde6] bg-white px-4 text-sm text-[#3d4553] hover:bg-[#f6f8fb]"
              >
                <ExternalLink className="size-4" />
                在对话工作流中打开
              </Link>
              <button
                type="button"
                data-testid="agent-teams-apply-template"
                onClick={() => handleApply(activeTemplate)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#075ecc] px-4 text-sm font-medium text-white hover:bg-[#0452b6]"
              >
                <Sparkles className="size-4" />
                一键填充到 Bot 团队
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
