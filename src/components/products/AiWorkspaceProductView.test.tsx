import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DSH_PLUGINS, formatInstallCommand } from "@/lib/dshPluginsLanding";
import AiWorkspaceProductView from "./AiWorkspaceProductView";

const languageState = vi.hoisted(() => ({ current: "zh" as "zh" | "en" }));

vi.mock("next/image", () => ({
  default: ({
    priority: _priority,
    ...props
  }: React.ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} alt={props.alt ?? ""} />
  ),
}));

vi.mock("@/components/LanguageToggle", () => ({
  default: () => <div data-testid="language-toggle" />,
}));

vi.mock("@/i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: languageState.current, setLanguage: vi.fn() }),
}));

describe("AiWorkspaceProductView", () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    languageState.current = "zh";
    writeTextMock.mockReset();
    writeTextMock.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  it("renders all 17 published plugins with shipyard-products links and tarball commands", () => {
    render(<AiWorkspaceProductView />);

    const cards = document.querySelectorAll("[data-plugin-id]");
    expect(cards).toHaveLength(17);

    for (const plugin of DSH_PLUGINS) {
      const card = document.querySelector(`[data-plugin-id="${plugin.id}"]`);
      expect(card).not.toBeNull();
      const scope = within(card as HTMLElement);
      expect(scope.getByRole("link", { name: /GitHub About/i })).toHaveAttribute(
        "href",
        plugin.repoUrl,
      );
      expect(card?.textContent).toContain(formatInstallCommand(plugin));
    }
  });

  it("strictly scopes runtimes to GPT, Codex, and AGY with no Claude or Grok mentions", () => {
    const { container } = render(<AiWorkspaceProductView />);
    const text = container.textContent ?? "";

    expect(text).toContain("GPT");
    expect(text).toContain("Codex");
    expect(text).toContain("AGY");
    expect(text).toContain("Antigravity");
    expect(text).not.toMatch(/claude|grok/i);
  });

  it("filters plugins by category tab and restores all 17 when switching back to All", () => {
    render(<AiWorkspaceProductView />);

    const catalog = within(document.querySelector("#catalog") as HTMLElement);
    fireEvent.click(catalog.getByRole("tab", { name: /工作台与界面/ }));
    expect(document.querySelectorAll("[data-plugin-id]")).toHaveLength(2);

    fireEvent.click(catalog.getByRole("tab", { name: /多端同步/ }));
    expect(document.querySelectorAll("[data-plugin-id]")).toHaveLength(4);

    fireEvent.click(catalog.getByRole("tab", { name: /全部/ }));
    expect(document.querySelectorAll("[data-plugin-id]")).toHaveLength(17);
  });

  it("filters plugins by search query and resets via the empty state clear button", () => {
    render(<AiWorkspaceProductView />);

    const input = screen.getByRole("searchbox", { name: "搜索 DSH 插件" });
    fireEvent.change(input, { target: { value: "owl" } });
    expect(document.querySelectorAll("[data-plugin-id]")).toHaveLength(2);
    expect(
      document.querySelector('[data-plugin-id="dsh-connector-owl"]'),
    ).not.toBeNull();
    expect(
      document.querySelector('[data-plugin-id="dsh-sre-agent-loop"]'),
    ).not.toBeNull();

    fireEvent.change(input, { target: { value: "connector-owl" } });
    expect(document.querySelectorAll("[data-plugin-id]")).toHaveLength(1);

    fireEvent.change(input, { target: { value: "nonexistent-plugin-xyz" } });
    expect(document.querySelectorAll("[data-plugin-id]")).toHaveLength(0);
    expect(screen.getByText("未找到匹配的插件")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "清空筛选" }));
    expect(document.querySelectorAll("[data-plugin-id]")).toHaveLength(17);
  });

  it("copies the exact install command for an individual plugin", async () => {
    render(<AiWorkspaceProductView />);

    const target = DSH_PLUGINS[0];
    fireEvent.click(
      screen.getByRole("button", { name: `复制命令 ${target.shortName}` }),
    );

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(formatInstallCommand(target));
    });
  });

  it("switches scenario batch install presets accurately", () => {
    render(<AiWorkspaceProductView />);

    const pre = document.querySelector("#presets pre code");
    expect(pre?.textContent?.split("\n")).toHaveLength(4);

    fireEvent.click(screen.getByRole("tab", { name: /全部 17 插件/ }));
    expect(pre?.textContent?.split("\n")).toHaveLength(17);
  });

  it("links to XWorkmate client and awesome-dsh-plugin and renders English copy cleanly", () => {
    languageState.current = "en";
    const { container } = render(<AiWorkspaceProductView />);

    expect(
      screen.getByRole("link", { name: /Open XWorkmate Client/i }),
    ).toHaveAttribute("href", "/products/xworkmate");
    expect(
      screen.getByRole("link", { name: /Visit awesome-dsh-plugin/i }),
    ).toHaveAttribute("href", "https://awesome-dsh-plugin.com");
    expect(container.textContent).not.toMatch(/claude|grok/i);
  });
});
