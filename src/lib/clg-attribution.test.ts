import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  appendClgAttributionToUrl,
  buildClgGa4SignUpParams,
  CLG_ATTRIBUTION_COOKIE_NAME,
  deserializeClgAttribution,
  emitClgSignUpEvent,
  parseClgAttributionFromSearch,
  persistClgAttribution,
  readStoredClgAttribution,
  serializeClgAttribution,
} from "./clg-attribution";

describe("clg-attribution", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    document.cookie = `${CLG_ATTRIBUTION_COOKIE_NAME}=; Path=/; Max-Age=0`;
  });

  it("uses a cookie name that never contains 'session'", () => {
    expect(CLG_ATTRIBUTION_COOKIE_NAME).toBe("xw_clg_attr");
    expect(CLG_ATTRIBUTION_COOKIE_NAME.toLowerCase()).not.toContain("session");
  });

  it("parses and sanitizes valid zero-PII CLG attribution params", () => {
    const parsed = parseClgAttributionFromSearch(
      "?utm_source=xworktech_content&utm_medium=house_ad&utm_campaign=xworkmate-workspace&xw_src_path=%2Fblogs%2Fai-guide%2F&xw_ad_card=xworkmate-workspace&xw_exp_group=treatment&email=leak@example.com",
    );
    expect(parsed).toEqual({
      utm_source: "xworktech_content",
      utm_medium: "house_ad",
      utm_campaign: "xworkmate-workspace",
      xw_src_path: "/blogs/ai-guide/",
      xw_ad_card: "xworkmate-workspace",
      xw_exp_group: "treatment",
    });
    expect(JSON.stringify(parsed)).not.toContain("leak@example.com");

    // Rejects non-content sources or traversal paths
    expect(
      parseClgAttributionFromSearch("?utm_source=google&utm_medium=cpc"),
    ).toBeNull();
    const badPath = parseClgAttributionFromSearch(
      "?utm_source=xworktech_content&utm_medium=house_ad&xw_src_path=%2Fdocs%2Fsecret",
    );
    expect(badPath?.xw_src_path).toBeUndefined();
  });

  it("round-trips serialization and decorates outbound auth/register links only", () => {
    const attr = parseClgAttributionFromSearch(
      "?utm_source=xworktech_content&utm_medium=house_ad&utm_campaign=xconnect-network&xw_src_path=/ebooks/net/ch1/&xw_ad_card=xconnect-network&xw_exp_group=treatment",
    );
    expect(attr).not.toBeNull();
    expect(deserializeClgAttribution(serializeClgAttribution(attr!))).toEqual(
      attr,
    );

    const decoratedConsole = appendClgAttributionToUrl(
      "https://console.svc.plus/register?returnTo=%2Fpanel",
      attr,
    );
    const parsedConsole = new URL(decoratedConsole);
    expect(parsedConsole.searchParams.get("returnTo")).toBe("/panel");
    expect(parsedConsole.searchParams.get("utm_source")).toBe(
      "xworktech_content",
    );
    expect(parsedConsole.searchParams.get("xw_ad_card")).toBe(
      "xconnect-network",
    );
    expect(parsedConsole.searchParams.get("xw_src_path")).toBe(
      "/ebooks/net/ch1/",
    );

    const decoratedRel = appendClgAttributionToUrl("/register", attr);
    expect(decoratedRel).toContain("xw_ad_card=xconnect-network");

    // Does NOT touch external third-party domains or non-auth paths
    expect(
      appendClgAttributionToUrl("https://evil.example/register", attr),
    ).toBe("https://evil.example/register");
    expect(
      appendClgAttributionToUrl("https://xworktech.com/about", attr),
    ).toBe("https://xworktech.com/about");
  });

  it("persists to sessionStorage + cookie and attaches attribution to GA4 sign_up", () => {
    const attr = parseClgAttributionFromSearch(
      "?utm_source=xworktech_content&utm_medium=house_ad&utm_campaign=xwork-suite&xw_src_path=/blogs/gitops/&xw_ad_card=xwork-suite&xw_exp_group=treatment",
    )!;
    persistClgAttribution(attr);
    expect(readStoredClgAttribution()).toEqual(attr);
    expect(document.cookie).toContain(`${CLG_ATTRIBUTION_COOKIE_NAME}=`);

    const gtagMock = vi.fn();
    (window as Window & { gtag?: typeof gtagMock }).gtag = gtagMock;

    emitClgSignUpEvent("email");
    expect(gtagMock).toHaveBeenCalledWith(
      "event",
      "sign_up",
      buildClgGa4SignUpParams(attr, "email"),
    );

    delete (window as Window & { gtag?: typeof gtagMock }).gtag;
  });
});
