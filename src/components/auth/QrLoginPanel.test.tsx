import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("qrcode", () => ({
  toDataURL: vi.fn().mockResolvedValue("data:image/png;base64,fakeqr"),
}));

vi.mock("@i18n/LanguageProvider", async () => {
  const actual = await vi.importActual<typeof import("@i18n/LanguageProvider")>(
    "@i18n/LanguageProvider",
  );
  return {
    ...actual,
    useLanguage: () => ({ language: "zh", setLanguage: vi.fn() }),
  };
});

import QrLoginPanel from "./QrLoginPanel";

const TX_ID = "a".repeat(64);
const TX_ID_2 = "b".repeat(64);

describe("QrLoginPanel", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders QR image, 6-digit matching code, and countdown", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          txId: TX_ID,
          qrUrl: `https://accounts.svc.plus/app/qr-auth?tx=${TX_ID}`,
          confirmCode: "482913",
          expiresAt: new Date(Date.now() + 90_000).toISOString(),
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<QrLoginPanel redirectTo="/panel" />);

    await waitFor(() =>
      expect(screen.getByTestId("qr-login-image")).toHaveAttribute(
        "src",
        "data:image/png;base64,fakeqr",
      ),
    );
    expect(screen.getByTestId("qr-login-confirm-code")).toHaveTextContent(
      "482 913",
    );
    expect(screen.getByTestId("qr-login-countdown")).toHaveTextContent(/秒后过期/);
  });

  it("handles rejection and refreshes a new transaction", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            txId: TX_ID,
            qrUrl: `https://accounts.svc.plus/app/qr-auth?tx=${TX_ID}`,
            confirmCode: "123456",
            expiresAt: new Date(Date.now() + 90_000).toISOString(),
          }),
          { status: 201 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: "qr_tx_rejected", status: "rejected" }),
          { status: 409 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            txId: TX_ID_2,
            qrUrl: `https://accounts.svc.plus/app/qr-auth?tx=${TX_ID_2}`,
            confirmCode: "654321",
            expiresAt: new Date(Date.now() + 90_000).toISOString(),
          }),
          { status: 201 },
        ),
      );

    render(<QrLoginPanel />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      vi.advanceTimersByTime(2100);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId("qr-login-terminal-status")).toHaveTextContent(
      "已在手机端拒绝本次登录",
    );

    fireEvent.click(screen.getByTestId("qr-login-refresh"));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(screen.getByTestId("qr-login-confirm-code")).toHaveTextContent(
      "654 321",
    );
  });

  it("calls onSuccess once approved redeem returns 200", async () => {
    vi.useFakeTimers();
    const onSuccess = vi.fn();
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            txId: TX_ID,
            qrUrl: `https://accounts.svc.plus/app/qr-auth?tx=${TX_ID}`,
            confirmCode: "998877",
            expiresAt: new Date(Date.now() + 90_000).toISOString(),
          }),
          { status: 201 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, authenticated: true }),
          { status: 200 },
        ),
      );

    render(<QrLoginPanel onSuccess={onSuccess} />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      vi.advanceTimersByTime(2100);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("qr-login-status")).toHaveTextContent(
      "已确认，正在登录",
    );
  });
});
