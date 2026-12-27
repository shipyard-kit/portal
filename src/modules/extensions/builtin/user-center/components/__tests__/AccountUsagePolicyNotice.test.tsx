import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AccountUsagePolicyNotice from "../AccountUsagePolicyNotice";

describe("AccountUsagePolicyNotice", () => {
  it("renders all four Chinese policy points", () => {
    render(<AccountUsagePolicyNotice zh />);

    expect(screen.getByText("账号、试用与跨端订阅说明")).toBeInTheDocument();
    expect(
      screen.getByText(/导入自建配置永久免费、无需登录。/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/通过 Apple 订阅 Plus Go、Plus 或 Pro/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/3 天或 5\.00 GB（十进制 5,000,000,000 bytes）/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/accounts\.svc\.plus 邮箱并跨 iOS \/ macOS \/ Android \/ Windows \/ Linux 自动同步/),
    ).toBeInTheDocument();
  });

  it("renders all four English policy points", () => {
    render(<AccountUsagePolicyNotice zh={false} />);

    expect(
      screen.getByText("Account, Trial & Cross-Platform Subscription Notes"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/always free and does not require signing in/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/subscribe to Plus Go, Plus or Pro through Apple/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/3 days or 5\.00 GB \(decimal 5,000,000,000 bytes\)/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /accounts\.svc\.plus email and syncs automatically across iOS, macOS, Android, Windows, and Linux/i,
      ),
    ).toBeInTheDocument();
  });

  it("supports collapsible single-line mode on /panel overview", () => {
    render(<AccountUsagePolicyNotice zh collapsible />);

    const toggle = screen.getByRole("button", { name: /展开说明/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/十进制 5,000,000,000 bytes/)).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText(/3 天或 5\.00 GB（十进制 5,000,000,000 bytes）/),
    ).toBeInTheDocument();
  });
});
