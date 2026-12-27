import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/ai-workspace/bot-team",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/userStore", () => ({
  useUserStore: (
    select: (state: { user: null; isLoading: boolean }) => unknown,
  ) => select({ user: null, isLoading: false }),
}));

vi.mock("@/lib/ai-workspace/sessionApi", () => ({
  listTaskNamespaces: vi.fn(async () => []),
  listTaskSessions: vi.fn(async () => []),
}));

import { BotTeamPage } from "@/components/ai-workspace/BotTeamPage";
import { CURATED_AGENT_TEAM_SCENARIOS } from "@/lib/ai-workspace/agent-teams/agent-teams-catalog";

describe("BotTeamPage AgentTeams 11 scenario catalog", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders all 11 curated scenario templates", () => {
    render(<BotTeamPage />);

    expect(screen.getByText("AgentTeams 场景模板目录")).toBeInTheDocument();
    expect(screen.getByTestId("agent-teams-count-badge")).toHaveTextContent(
      "11 个精选模板",
    );

    const grid = screen.getByTestId("agent-teams-grid");
    for (const title of [
      "观测驱动 SRE 自动闭环",
      "五端协同构建 & 合规发版闭环",
      "FinOps 多云成本归因与协作闭环",
      "官网增长、SEO/GEO 与投放交付闭环",
      "静态分析、代码质量与架构约束治理闭环",
      "开源 PG DBA 工具矩阵审计与优化",
    ]) {
      expect(within(grid).getAllByText(title).length).toBeGreaterThan(0);
    }
  });

  it("filters by category, search query, and pinned state", () => {
    render(<BotTeamPage />);

    fireEvent.click(screen.getByTestId("agent-teams-category-finops"));
    const grid = screen.getByTestId("agent-teams-grid");
    expect(
      within(grid).getByTestId("agent-teams-card-finops-cost-governance"),
    ).toBeInTheDocument();
    expect(
      within(grid).queryByTestId("agent-teams-card-sre-closed-loop"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("agent-teams-category-all"));
    fireEvent.change(screen.getByTestId("agent-teams-search"), {
      target: { value: "PG DBA" },
    });
    expect(
      within(grid).getByTestId("agent-teams-card-pg-dba-audit-optimization"),
    ).toBeInTheDocument();
    expect(
      within(grid).queryByTestId("agent-teams-card-finops-cost-governance"),
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId("agent-teams-search"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByTestId("agent-teams-pin-sre-closed-loop"));
    fireEvent.click(screen.getByTestId("agent-teams-category-pinned"));
    expect(
      within(grid).getByTestId("agent-teams-card-sre-closed-loop"),
    ).toBeInTheDocument();
    expect(
      within(grid).queryByTestId("agent-teams-card-pg-dba-audit-optimization"),
    ).not.toBeInTheDocument();
  });

  it("opens scenario detail modal and fills composer prompt on apply", () => {
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    render(<BotTeamPage />);
    const sre = CURATED_AGENT_TEAM_SCENARIOS.find(
      (item) => item.id === "sre-closed-loop",
    );
    expect(sre).toBeDefined();

    fireEvent.click(screen.getByTestId("agent-teams-card-sre-closed-loop"));
    expect(
      screen.getByTestId("agent-teams-detail-modal"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("agent-teams-apply-template"));
    expect(
      screen.queryByTestId("agent-teams-detail-modal"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(
        "描述要在后台完成的任务，Bot 团队会持续执行并把结果写回会话。",
      ),
    ).toHaveValue(sre?.promptZh);
    expect(scrollIntoViewMock).toHaveBeenCalled();
  });
});
