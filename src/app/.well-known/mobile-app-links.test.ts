// @vitest-environment node

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config.mjs";

const WELL_KNOWN_DIR = path.resolve(process.cwd(), "public", ".well-known");

describe("mobile app link well-known files", () => {
  it("provides a valid apple-app-site-association for XWorkmate iOS", () => {
    const filePath = path.join(WELL_KNOWN_DIR, "apple-app-site-association");
    const raw = fs.readFileSync(filePath, "utf8");
    const data = JSON.parse(raw) as {
      applinks: {
        apps: string[];
        details: Array<{
          appID?: string;
          appIDs?: string[];
          paths?: string[];
          components?: Array<{ "/": string }>;
        }>;
      };
      webcredentials?: { apps: string[] };
    };

    expect(data.applinks.apps).toEqual([]);
    const detail = data.applinks.details[0];
    expect(detail?.appID).toBe("N3G9T67W78.plus.svc.xworkmate");
    expect(detail?.appIDs).toContain("N3G9T67W78.plus.svc.xworkmate");
    expect(detail?.paths).toContain("/app/xworkmate/oauth/callback");
    expect(detail?.paths).toContain("/app/import/*");
    expect(detail?.components?.map((c) => c["/"])).toEqual(
      expect.arrayContaining(["/app/xworkmate/oauth/callback", "/app/import/*"]),
    );
    expect(data.webcredentials?.apps).toContain("N3G9T67W78.plus.svc.xworkmate");
  });

  it("provides a valid assetlinks.json template for XWorkmate Android", () => {
    const filePath = path.join(WELL_KNOWN_DIR, "assetlinks.json");
    const raw = fs.readFileSync(filePath, "utf8");
    const data = JSON.parse(raw) as Array<{
      relation: string[];
      target: {
        namespace: string;
        package_name: string;
        sha256_cert_fingerprints: string[];
      };
    }>;

    expect(Array.isArray(data)).toBe(true);
    expect(data[0]?.relation).toContain(
      "delegate_permission/common.handle_all_urls",
    );
    expect(data[0]?.target.namespace).toBe("android_app");
    expect(data[0]?.target.package_name).toBe("plus.svc.xworkmate");
    expect(data[0]?.target.sha256_cert_fingerprints.length).toBeGreaterThan(0);
  });

  it("serves both well-known files as application/json with no redirect", async () => {
    const headers = await nextConfig.headers();
    for (const source of [
      "/.well-known/apple-app-site-association",
      "/.well-known/assetlinks.json",
    ]) {
      const rule = headers.find((entry) => entry.source === source);
      expect(rule, `missing headers rule for ${source}`).toBeDefined();
      const contentType = rule?.headers.find(
        (h) => h.key.toLowerCase() === "content-type",
      );
      expect(contentType?.value).toContain("application/json");
    }

    const redirects = await nextConfig.redirects();
    for (const source of [
      "/.well-known/apple-app-site-association",
      "/.well-known/assetlinks.json",
    ]) {
      expect(
        redirects.some(
          (entry) =>
            entry.source === source || entry.source.startsWith("/.well-known"),
        ),
        `unexpected redirect affecting ${source}`,
      ).toBe(false);
    }
  });
});
