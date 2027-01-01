import { describe, expect, it } from "vitest";
import {
  buildAuthHref,
  buildOAuthHref,
  safeAuthDestination,
} from "./auth-navigation";
import { toConsoleHref } from "./consoleNavigation";

describe("referral authentication navigation", () => {
  it("retains the destination and code through registration, login and MFA links", () => {
    const register = new URL(
      toConsoleHref(buildAuthHref("/register", "/referrals", "ab12cd34")),
      "https://website.example",
    );
    expect(register.searchParams.get("returnTo")).toBe("/referrals");
    expect(register.searchParams.get("ref")).toBe("AB12CD34");
    const login = new URL(
      buildAuthHref(
        "/login",
        register.searchParams.get("returnTo"),
        register.searchParams.get("ref"),
        true,
      ),
      register,
    );
    expect(login.searchParams.get("redirect")).toBe("/referrals");
    expect(login.searchParams.get("ref")).toBe("AB12CD34");
    expect(login.searchParams.get("needMfa")).toBe("1");
  });
  it.each([
    "https://attacker.example",
    "//attacker.example",
    "/\\attacker.example",
    "/\n/attacker.example",
    "/path/..//attacker.example",
    "javascript:alert(1)",
  ])("rejects unsafe destination %j", (value) => {
    expect(safeAuthDestination(value)).toBeNull();
    expect(buildAuthHref("/login", value, "bad")).toBe("/login");
  });
  it("keeps safe local queries and hashes", () => {
    expect(safeAuthDestination("/referrals?tab=cash#history")).toBe(
      "/referrals?tab=cash#history",
    );
  });
  it("keeps the app completion destination across the manual sign-in link", () => {
    const target = safeAuthDestination("/register/complete");
    expect(buildAuthHref("/register", target)).toBe(
      "/register?returnTo=%2Fregister%2Fcomplete",
    );
    expect(buildAuthHref("/login", target)).toBe(
      "/login?redirect=%2Fregister%2Fcomplete",
    );
  });

  it("preserves relative /api/auth/ad-tier-handoff?return_to=... across login and register", () => {
    const handoffPath =
      "/api/auth/ad-tier-handoff?return_to=" +
      encodeURIComponent("https://xworktech.com/docs/getting-started/?lang=zh");
    expect(safeAuthDestination(handoffPath)).toBe(handoffPath);

    const loginHref = buildAuthHref("/login", handoffPath);
    const parsedLogin = new URL(loginHref, "https://console.svc.plus");
    expect(parsedLogin.pathname).toBe("/login");
    expect(parsedLogin.searchParams.get("redirect")).toBe(handoffPath);

    const registerHref = buildAuthHref("/register", handoffPath);
    const parsedRegister = new URL(registerHref, "https://console.svc.plus");
    expect(parsedRegister.pathname).toBe("/register");
    expect(parsedRegister.searchParams.get("returnTo")).toBe(handoffPath);
  });

  it("builds OAuth hrefs for apple with safe destination and referral code", () => {
    const href = buildOAuthHref("apple", "/panel/subscription", "ab12cd34");
    const parsed = new URL(href, "https://console.svc.plus");
    expect(parsed.pathname).toBe("/api/auth/token/exchange");
    expect(parsed.searchParams.get("provider")).toBe("apple");
    expect(parsed.searchParams.get("return_to")).toBe("/panel/subscription");
    expect(parsed.searchParams.get("ref")).toBe("AB12CD34");
  });

  it("allows normalized exact remote desktop HTTPS destination", () => {
    expect(
      safeAuthDestination(
        "https://xworkmate-remote-desktop.svc.plus/sessions?view=grid#active",
      ),
    ).toBe(
      "https://xworkmate-remote-desktop.svc.plus/sessions?view=grid#active",
    );
    expect(
      safeAuthDestination("HTTPS://XWORKMATE-REMOTE-DESKTOP.SVC.PLUS:443/"),
    ).toBe("https://xworkmate-remote-desktop.svc.plus/");
    expect(
      buildAuthHref(
        "/login",
        "https://xworkmate-remote-desktop.svc.plus/sessions",
      ),
    ).toBe(
      "/login?redirect=https%3A%2F%2Fxworkmate-remote-desktop.svc.plus%2Fsessions",
    );
    const oauth = new URL(
      buildOAuthHref(
        "google",
        "https://xworkmate-remote-desktop.svc.plus/sessions",
      ),
      "https://console.svc.plus",
    );
    expect(oauth.searchParams.get("return_to")).toBe(
      "https://xworkmate-remote-desktop.svc.plus/sessions",
    );
  });

  it.each([
    "http://xworkmate-remote-desktop.svc.plus/sessions",
    "https://evil.com/sessions",
    "https://xworkmate-remote-desktop.svc.plus.evil.com/sessions",
    "https://user:pass@xworkmate-remote-desktop.svc.plus/sessions",
    "https://user@xworkmate-remote-desktop.svc.plus/sessions",
    "https://xworkmate-remote-desktop.svc.plus\\@evil.com",
    "https://xworkmate-remote-desktop.svc.plus/sessions\nnext",
    "https://xworkmate-remote-desktop.svc.plus//evil.com",
    "https://xworkmate-remote-desktop.svc.plus:8443/sessions",
  ])("rejects disallowed cross-origin destination %j", (value) => {
    expect(safeAuthDestination(value)).toBeNull();
    expect(buildAuthHref("/login", value)).toBe("/login");
  });
});
