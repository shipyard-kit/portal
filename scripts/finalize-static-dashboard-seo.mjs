import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Post-processes the `static-dashboard` Cloudflare Pages export.
//
// The export has a single root layout, so every page ships
// `<html lang="zh">`. English pages live under `/en/`; crawlers and screen
// readers need `lang="en"` there, which this step rewrites in the exported
// HTML only (no runtime or layout change).
//
// It also fails the build when the exported homepage regresses on the
// favicon declarations or the Organization JSON-LD logo.

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(projectRoot, "static-dashboard", "out");

async function exists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

async function collectHtml(directory, files = []) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) await collectHtml(absolute, files);
    else if (entry.isFile() && entry.name.endsWith(".html")) files.push(absolute);
  }
  return files;
}

const englishRoot = path.join(outDir, "en");
let rewritten = 0;
if (await exists(englishRoot)) {
  for (const file of await collectHtml(englishRoot)) {
    const html = await readFile(file, "utf8");
    const next = html.replace(/<html lang="zh(?:-CN)?"/, '<html lang="en"');
    if (next !== html) {
      await writeFile(file, next);
      rewritten += 1;
    }
  }
}
console.log(`Set lang="en" on ${rewritten} exported English page(s).`);

const failures = [];
const home = await readFile(path.join(outDir, "index.html"), "utf8");
if (!/<link[^>]+rel="icon"/.test(home)) failures.push("index.html is missing <link rel=\"icon\">");
if (!home.includes('"logo":"https://xworktech.com/icons/xwork-logo-512.png"')) {
  failures.push("index.html Organization JSON-LD logo is not /icons/xwork-logo-512.png");
}
if (!(await exists(path.join(outDir, "icons", "xwork-logo-512.png")))) {
  failures.push("icons/xwork-logo-512.png is missing from the export");
}
for (const file of await collectHtml(outDir)) {
  const html = await readFile(file, "utf8");
  if (html.includes("cloudnative_32.png")) {
    failures.push(`${path.relative(outDir, file)} still references cloudnative_32.png`);
  }
}
const englishHome = path.join(englishRoot, "index.html");
if (await exists(englishHome)) {
  const html = await readFile(englishHome, "utf8");
  if (!/<html lang="en"/.test(html)) failures.push('en/index.html is missing lang="en"');
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`::error::${failure}`);
  process.exit(1);
}
console.log("Verified static-dashboard favicon, Organization logo and English lang attributes.");
