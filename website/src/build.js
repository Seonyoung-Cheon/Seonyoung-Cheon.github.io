#!/usr/bin/env node
/**
 * Static site build: content/ → validate → model → pages → website/dist/.
 */
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { loadContent } from "./content-loader.js";
import { validateContent } from "../scripts/lib/validate-content.js";
import { buildModel, emptyChecks } from "./model.js";
import { createContext } from "./context.js";
import { pages } from "./pages/index.js";
import {
  ASSETS_DIR,
  PUBLIC_DIR,
  LAYOUT_DIR,
  DIST_DIR,
  CONTENT_DIR,
  CONTENT_FILE_EXTENSIONS,
  resolvePublicPath,
} from "./paths.js";

export class BuildError extends Error {}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.cpSync(from, to, { recursive: true, filter: (src) => path.basename(src) !== ".gitkeep" });
}

/** Copy PDFs/images kept in content/<section>/ (e.g. publications/pdf/) to /<section>/ on the site. */
function copyContentFiles(outDir) {
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (CONTENT_FILE_EXTENSIONS.includes(path.extname(entry.name).toLowerCase())) {
        const target = path.join(outDir, path.relative(CONTENT_DIR, full));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(full, target);
      }
    }
  };
  if (fs.existsSync(CONTENT_DIR)) walk(CONTENT_DIR);
}

function writeFile(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
}

function bundleCss(layout) {
  const parts = [
    path.join(LAYOUT_DIR, "themes", `${layout.theme}.css`),
    path.join(LAYOUT_DIR, "templates", `${layout.template}.css`),
    ...fs
      .readdirSync(path.join(LAYOUT_DIR, "components"))
      .filter((f) => f.endsWith(".css"))
      .sort()
      .map((f) => path.join(LAYOUT_DIR, "components", f)),
  ];
  return parts
    .filter((file) => fs.existsSync(file))
    .map((file) => `/* ${path.relative(LAYOUT_DIR, file)} */\n${fs.readFileSync(file, "utf8")}`)
    .join("\n");
}

function resolveNavigation(site, model) {
  return site.navigation
    .filter((item) => item.enabled)
    .filter((item) => !(item.hide_when_empty && emptyChecks[item.id]?.(model)))
    .sort((a, b) => a.order - b.order);
}

export async function build({ dev = false, outDir = DIST_DIR, log = console } = {}) {
  const started = Date.now();
  const loaded = loadContent();
  const { errors, warnings } = validateContent(loaded);
  for (const w of warnings) log.warn(`⚠  ${w}`);
  if (errors.length > 0) {
    throw new BuildError(`Content validation failed:\n${errors.map((e) => `  ✖ ${e}`).join("\n")}`);
  }

  const site = loaded.site.data;
  const model = buildModel(loaded);
  const navigation = resolveNavigation(site, model);
  for (const item of navigation) {
    if (!pages[item.id]) throw new BuildError(`No page module for navigation id "${item.id}" (add one in website/src/pages/).`);
  }

  const templateFile = path.join(LAYOUT_DIR, "templates", `${site.layout?.template ?? "default"}.js`);
  const { renderDocument } = await import(pathToFileURL(templateFile).href);

  const cvFiles = {};
  if (site.cv?.enabled) {
    for (const [locale, file] of Object.entries(site.cv.files ?? {})) {
      if (fs.existsSync(resolvePublicPath(file))) cvFiles[locale] = file;
    }
  }

  fs.rmSync(outDir, { recursive: true, force: true });
  copyDir(PUBLIC_DIR, outDir);
  copyDir(ASSETS_DIR, path.join(outDir, "assets"));
  copyContentFiles(outDir);
  const css = bundleCss(site.layout ?? { template: "default", theme: "default" });
  writeFile(path.join(outDir, "assets", "css", "site.css"), css);
  // Content hashes appended to CSS/JS URLs so browsers fetch new versions after each deploy.
  const hash = (text) => crypto.createHash("sha256").update(text).digest("hex").slice(0, 10);
  const jsFile = path.join(ASSETS_DIR, "js", "main.js");
  const versions = {
    css: hash(css),
    js: fs.existsSync(jsFile) ? hash(fs.readFileSync(jsFile)) : "0",
  };

  const buildDate = new Date().toISOString().slice(0, 10);
  let count = 0;
  for (const locale of site.supported_locales) {
    const ctx = createContext({ site, model, navigation, locale, cvFiles, buildDate, dev, versions });
    const prefix = locale === site.default_locale ? "" : `/${locale}`;
    for (const item of navigation) {
      for (const route of pages[item.id].routes(ctx)) {
        const document = renderDocument(ctx, { currentId: item.id, ...route });
        writeFile(path.join(outDir, `${prefix}${route.path}`, "index.html"), document);
        count += 1;
      }
    }
  }

  // Minimal 404 page in the default locale.
  const notFoundCtx = createContext({ site, model, navigation, locale: site.default_locale, cvFiles: {}, buildDate, dev, versions });
  writeFile(
    path.join(outDir, "404.html"),
    renderDocument(notFoundCtx, {
      currentId: null,
      path: "/",
      title: "404",
      description: "Page not found",
      body: `<header class="page-header"><h1>404</h1><p class="page-lede">Page not found. <a href="${notFoundCtx.pageUrl("/")}">Go home</a></p></header>`,
    })
  );

  log.log(`✔  Built ${count} pages in ${Date.now() - started} ms → ${path.relative(process.cwd(), outDir) || "."}`);
  return { count, warnings };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  build().catch((err) => {
    console.error(err instanceof BuildError ? err.message : err);
    process.exit(1);
  });
}
