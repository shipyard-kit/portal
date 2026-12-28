import { beforeEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

import AiWorkspaceBotTeamPage from "@/app/ai-workspace/bot-team/page";
import ConversationPage from "@/app/ai-workspace/conversation/[id]/page";
import AiWorkspacePage from "@/app/ai-workspace/page";
import TasksPage from "@/app/ai-workspace/tasks/page";

const TARGET_URL = "https://xworkmate-remote-desktop.svc.plus/";

describe("/ai-workspace", () => {
  beforeEach(() => {
    redirectMock.mockReset();
  });

  it("redirects /ai-workspace and retired sub-routes directly to XWorkmate Cloud Workspace", () => {
    AiWorkspacePage();
    AiWorkspaceBotTeamPage();
    TasksPage();
    ConversationPage();
    expect(redirectMock).toHaveBeenCalledTimes(4);
    expect(redirectMock).toHaveBeenNthCalledWith(1, TARGET_URL);
    expect(redirectMock).toHaveBeenNthCalledWith(2, TARGET_URL);
    expect(redirectMock).toHaveBeenNthCalledWith(3, TARGET_URL);
    expect(redirectMock).toHaveBeenNthCalledWith(4, TARGET_URL);
  });
});
