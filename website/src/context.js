/**
 * Per-locale rendering context shared by pages, templates, and components.
 */
import { createI18n } from "./i18n.js";
import fs from "node:fs";
import { createMarkdown } from "./markdown.js";
import { resolveContentFile } from "./paths.js";

export function createContext({ site, model, navigation, locale, cvFiles, buildDate, dev, versions = {} }) {
  const defaultLocale = site.default_locale;
  const base = (site.base_path ?? "/").replace(/\/+$/, "");
  const { t, l, items } = createI18n(locale, defaultLocale);

  /** Base-path aware URL for a static file (assets, CV PDFs). */
  const asset = (p) => (p && p.startsWith("/") ? `${base}${p}` : p);

  /** URL of a page path ("/", "/research/") in a given locale. */
  const pageUrl = (p, targetLocale = locale) =>
    targetLocale === defaultLocale ? `${base}${p}` : `${base}/${targetLocale}${p}`;

  /** URL of a file referenced from content/<section>/*.json, or null if it is missing. */
  const contentFile = (section, value) => {
    const resolved = resolveContentFile(section, value);
    if (!resolved || resolved.invalid || !fs.existsSync(resolved.file)) return null;
    return asset(encodeURI(resolved.url));
  };

  const pagePath = (id) => (id === "home" ? "/" : `/${id}/`);
  const hasPage = (id) => navigation.some((item) => item.id === id);
  const md = createMarkdown(asset);

  return {
    site,
    model,
    navigation,
    locale,
    defaultLocale,
    locales: site.supported_locales,
    t,
    l,
    items,
    md,
    asset,
    contentFile,
    pageUrl,
    pagePath,
    hasPage,
    linkTo: (id, hash = "") => pageUrl(pagePath(id)) + hash,
    cvFiles: Object.fromEntries(Object.entries(cvFiles ?? {}).map(([key, file]) => [key, asset(file)])),
    buildDate,
    dev,
    versions,
  };
}
