"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, RefreshCw, Smartphone } from "lucide-react";

import { AUTH_SECONDARY_BUTTON_CLASS } from "@components/auth/AuthLayout";
import { useLanguage } from "@i18n/LanguageProvider";
import {
  safeAuthDestination,
  XCONNECT_APP_REGISTRATION_COMPLETE,
} from "@/lib/auth-navigation";
import {
  markXConnectReturnNoticePending,
  USER_CENTER_PATH,
} from "@/lib/xconnect-return-notice";

type QrTxStatus =
  | "loading"
  | "pending"
  | "approved"
  | "expired"
  | "rejected"
  | "error";

type QrTxPayload = {
  txId: string;
  qrUrl: string;
  confirmCode: string;
  expiresAt: string;
};

type QrLoginPanelProps = {
  redirectTo?: string | null;
  onSuccess?: () => void;
};

const POLL_INTERVAL_MS = 2000;

const COPY = {
  zh: {
    heading: "使用 XWorkmate 手机端扫码登录",
    subtitle: "打开 XWorkmate 手机 App，扫描下方二维码并核对 6 位确认码",
    loading: "正在生成安全二维码…",
    pending: "等待手机端扫码确认…",
    approved: "已确认，正在登录…",
    expired: "二维码已过期，请刷新重试",
    rejected: "已在手机端拒绝本次登录",
    error: "二维码登录服务暂不可用，请重试",
    confirmCodeLabel: "安全核对码",
    countdown: (sec: number) => `${sec} 秒后过期`,
    refresh: "刷新二维码",
    qrAlt: "手机扫码登录二维码",
  },
  en: {
    heading: "Scan with XWorkmate Mobile",
    subtitle:
      "Open the XWorkmate mobile app, scan the code below, and verify the 6-digit matching code",
    loading: "Generating secure QR code…",
    pending: "Waiting for mobile confirmation…",
    approved: "Approved, signing you in…",
    expired: "QR code expired. Refresh to try again.",
    rejected: "Sign-in request was rejected on mobile.",
    error: "QR sign-in is temporarily unavailable. Please retry.",
    confirmCodeLabel: "Matching code",
    countdown: (sec: number) => `Expires in ${sec}s`,
    refresh: "Refresh QR code",
    qrAlt: "QR code for mobile sign-in",
  },
} as const;

function formatConfirmCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

export default function QrLoginPanel({
  redirectTo,
  onSuccess,
}: QrLoginPanelProps) {
  const { language } = useLanguage();
  const copy = language === "en" ? COPY.en : COPY.zh;

  const [status, setStatus] = useState<QrTxStatus>("loading");
  const [tx, setTx] = useState<QrTxPayload | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const generationRef = useRef(0);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimers = useCallback(() => {
    if (pollingRef.current !== null) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
    if (countdownRef.current !== null) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
  }, []);

  const createTransaction = useCallback(async () => {
    const gen = ++generationRef.current;
    stopTimers();
    setStatus("loading");
    setTx(null);
    setQrDataUrl("");
    setRemainingSeconds(0);

    try {
      const response = await fetch("/api/auth/qr/tx", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        cache: "no-store",
      });
      const data = (await response.json().catch(() => ({}))) as Partial<QrTxPayload>;
      if (gen !== generationRef.current) return;

      if (
        !response.ok ||
        typeof data.txId !== "string" ||
        typeof data.qrUrl !== "string" ||
        typeof data.confirmCode !== "string" ||
        typeof data.expiresAt !== "string"
      ) {
        setStatus("error");
        return;
      }

      const nextTx: QrTxPayload = {
        txId: data.txId,
        qrUrl: data.qrUrl,
        confirmCode: data.confirmCode,
        expiresAt: data.expiresAt,
      };

      const { toDataURL } = await import("qrcode");
      const dataUrl = await toDataURL(nextTx.qrUrl, {
        width: 196,
        margin: 1,
        errorCorrectionLevel: "M",
        color: {
          dark: "#141920",
          light: "#FFFFFF",
        },
      });
      if (gen !== generationRef.current) return;

      setTx(nextTx);
      setQrDataUrl(dataUrl);
      const initialRemaining = Math.max(
        0,
        Math.ceil((new Date(nextTx.expiresAt).getTime() - Date.now()) / 1000),
      );
      setRemainingSeconds(initialRemaining);
      setStatus(initialRemaining > 0 ? "pending" : "expired");
    } catch {
      if (gen !== generationRef.current) return;
      setStatus("error");
    }
  }, [stopTimers]);

  useEffect(() => {
    void createTransaction();
    return () => {
      generationRef.current += 1;
      stopTimers();
    };
  }, [createTransaction, stopTimers]);

  useEffect(() => {
    if (status !== "pending" || !tx) {
      stopTimers();
      return;
    }

    const gen = generationRef.current;
    const expiresMs = new Date(tx.expiresAt).getTime();

    const updateCountdown = () => {
      if (gen !== generationRef.current) return;
      const secs = Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0) {
        stopTimers();
        setStatus("expired");
      }
    };

    const pollRedeem = async () => {
      if (gen !== generationRef.current) return;
      if (Date.now() >= expiresMs) {
        stopTimers();
        setStatus("expired");
        return;
      }
      try {
        const res = await fetch(
          `/api/auth/qr/tx/${encodeURIComponent(tx.txId)}/redeem`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            cache: "no-store",
          },
        );
        if (gen !== generationRef.current) return;

        if (res.ok) {
          stopTimers();
          setStatus("approved");
          if (onSuccess) {
            onSuccess();
            return;
          }
          const safeDest = safeAuthDestination(redirectTo);
          if (safeDest === XCONNECT_APP_REGISTRATION_COMPLETE) {
            markXConnectReturnNoticePending();
            window.location.assign(USER_CENTER_PATH);
            return;
          }
          window.location.assign(safeDest ?? USER_CENTER_PATH);
          return;
        }

        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
          status?: string;
        };
        if (
          res.status === 409 &&
          errData.error === "qr_tx_not_approved" &&
          errData.status === "pending"
        ) {
          return;
        }
        stopTimers();
        if (res.status === 410 || errData.error === "qr_tx_expired") {
          setStatus("expired");
        } else if (errData.error === "qr_tx_rejected") {
          setStatus("rejected");
        } else {
          setStatus("error");
        }
      } catch {
        // Transient network hiccup; keep polling until expiration.
      }
    };

    countdownRef.current = setInterval(updateCountdown, 1000);
    pollingRef.current = setInterval(() => {
      void pollRedeem();
    }, POLL_INTERVAL_MS);

    return stopTimers;
  }, [onSuccess, redirectTo, status, stopTimers, tx]);

  const showRefresh =
    status === "expired" || status === "rejected" || status === "error";

  return (
    <div
      data-testid="qr-login-panel"
      className="flex flex-col items-center gap-3.5 rounded-2xl border border-[#e3e7ee] bg-[#f8f9fa] p-4 text-center dark:border-[#414e62] dark:bg-[#1e2430]"
    >
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#141920] dark:text-[#e1e6ef]">
          <Smartphone className="h-4 w-4 text-[#0058bd] dark:text-[#a1c0e8]" aria-hidden="true" />
          <span>{copy.heading}</span>
        </div>
        <p className="text-xs leading-5 text-[#525c6e] dark:text-[#bac4d3]">
          {copy.subtitle}
        </p>
      </div>

      <div className="relative flex h-[212px] w-[212px] items-center justify-center rounded-2xl border border-[#e3e7ee] bg-white p-2 shadow-sm dark:border-[#414e62]">
        {status === "loading" ? (
          <Loader2
            className="h-7 w-7 animate-spin text-[#0058bd]"
            aria-label={copy.loading}
          />
        ) : qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt={copy.qrAlt}
            data-testid="qr-login-image"
            className={
              showRefresh ? "h-[196px] w-[196px] opacity-25 blur-[2px]" : "h-[196px] w-[196px]"
            }
          />
        ) : null}

        {status === "approved" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/90 text-[#0f766e]">
            <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
            <span className="text-xs font-semibold">{copy.approved}</span>
          </div>
        ) : null}

        {showRefresh ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/85 px-3">
            <span
              data-testid="qr-login-terminal-status"
              className="text-xs font-medium text-[#525c6e]"
            >
              {status === "expired"
                ? copy.expired
                : status === "rejected"
                  ? copy.rejected
                  : copy.error}
            </span>
            <button
              type="button"
              onClick={() => void createTransaction()}
              data-testid="qr-login-refresh"
              className={`${AUTH_SECONDARY_BUTTON_CLASS} h-9 px-4 text-xs`}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.refresh}</span>
            </button>
          </div>
        ) : null}
      </div>

      {tx ? (
        <div className="flex w-full items-center justify-between rounded-xl border border-[#d7e4f7] bg-[#e8f0fb] px-3.5 py-2 dark:border-[#4a6381] dark:bg-[#2a3c53]">
          <span className="text-xs font-medium text-[#525c6e] dark:text-[#bac4d3]">
            {copy.confirmCodeLabel}
          </span>
          <span
            data-testid="qr-login-confirm-code"
            className="font-mono text-base font-bold tracking-[0.18em] text-[#0058bd] dark:text-[#e1e6ef]"
          >
            {formatConfirmCode(tx.confirmCode)}
          </span>
        </div>
      ) : null}

      <div
        role="status"
        aria-live="polite"
        data-testid="qr-login-status"
        className="flex items-center gap-2 text-xs text-[#525c6e] dark:text-[#bac4d3]"
      >
        {status === "loading" ? (
          <span>{copy.loading}</span>
        ) : status === "pending" ? (
          <>
            <span>{copy.pending}</span>
            <span className="text-[#8290a5]" aria-hidden="true">
              ·
            </span>
            <span data-testid="qr-login-countdown" className="tabular-nums font-medium">
              {copy.countdown(remainingSeconds)}
            </span>
          </>
        ) : status === "approved" ? (
          <span>{copy.approved}</span>
        ) : status === "expired" ? (
          <span>{copy.expired}</span>
        ) : status === "rejected" ? (
          <span>{copy.rejected}</span>
        ) : (
          <span>{copy.error}</span>
        )}
      </div>
    </div>
  );
}
