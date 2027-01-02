import { describe, expect, it } from "vitest";
import { GET, HEAD } from "./route";
import {
  YANDEX_VERIFICATION,
  renderYandexVerificationHtml,
} from "@/lib/webmasterVerification";

describe("Yandex Webmaster verification route", () => {
  it("renders the exact verification HTML template", () => {
    const html = renderYandexVerificationHtml();
    expect(html).toContain('<meta http-equiv="Content-Type" content="text/html; charset=UTF-8">');
    expect(html).toContain(`<body>Verification: ${YANDEX_VERIFICATION.code}</body>`);
  });

  it("serves GET with 200 and text/html charset utf-8", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    const body = await res.text();
    expect(body).toBe(renderYandexVerificationHtml());
  });

  it("serves HEAD with 200 and empty body", async () => {
    const res = await HEAD();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await res.text()).toBe("");
  });
});
