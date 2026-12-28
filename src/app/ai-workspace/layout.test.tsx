import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
  usePathname: () => "/ai-workspace",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/userStore", () => ({
  useUserStore: (
    select: (state: { user: null; isLoading: boolean }) => unknown,
  ) => select({ user: null, isLoading: false }),
}));

import AiWorkspaceBotTeamPage from "@/app/ai-workspace/bot-team/page";
import ConversationPage from "@/app/ai-workspace/conversation/[id]/page";
import AiWorkspaceLayout from "@/app/ai-workspace/layout";
import AiWorkspacePage from "@/app/ai-workspace/page";
import TasksPage from "@/app/ai-workspace/tasks/page";

describe("/ai-workspace", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    redirectMock.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ profile: {} })),
    );
  });

  it("renders ConsoleWorkspaceTopBar and the embedded DSH Cloud Workspace without the legacy sidebar", async () => {
    render(
      <AiWorkspaceLayout>
        <AiWorkspacePage />
      </AiWorkspaceLayout>,
    );

    expect(screen.getByTestId("console-topbar")).toBeInTheDocument();
    expect(screen.getByText("XWork Technologies")).toBeInTheDocument();
    expect(
      screen.queryByRole("complementary", { name: "任务导航" }),
    ).not.toBeInTheDocument();

    const iframe = await screen.findByTitle("XWorkmate Cloud Workspace (DSH)");
    expect(iframe).toHaveAttribute(
      "src",
      "https://xworkmate-remote-desktop.svc.plus",
    );
  });

  it("redirects retired /ai-workspace sub-routes to /ai-workspace", () => {
    AiWorkspaceBotTeamPage();
    TasksPage();
    ConversationPage();
    expect(redirectMock).toHaveBeenCalledTimes(3);
    expect(redirectMock).toHaveBeenNthCalledWith(1, "/ai-workspace");
    expect(redirectMock).toHaveBeenNthCalledWith(2, "/ai-workspace");
    expect(redirectMock).toHaveBeenNthCalledWith(3, "/ai-workspace");
  });
});
