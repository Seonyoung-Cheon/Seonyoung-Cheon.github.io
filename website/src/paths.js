import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const ROOT = path.resolve(here, "..", "..");
export const CONTENT_DIR = path.join(ROOT, "content");
export const WEBSITE_DIR = path.join(ROOT, "website");
export const SITE_CONFIG = path.join(WEBSITE_DIR, "site.json");
export const SCHEMAS_DIR = path.join(WEBSITE_DIR, "schemas");
export const ASSETS_DIR = path.join(WEBSITE_DIR, "assets");
export const PUBLIC_DIR = path.join(WEBSITE_DIR, "public");
export const LAYOUT_DIR = path.join(WEBSITE_DIR, "layout");
export const DIST_DIR = path.join(WEBSITE_DIR, "dist");

export function rel(file) {
  return path.relative(ROOT, file).split(path.sep).join("/");
}

/**
 * Map a site-relative URL path (e.g. /assets/news/a.jpg or /cv/cv-en.pdf)
 * to the source file that will be published at that URL.
 */
export function resolvePublicPath(urlPath) {
  const clean = decodeURI(urlPath.split(/[?#]/)[0]).replace(/^\/+/, "");
  if (clean.startsWith("assets/")) {
    return path.join(ASSETS_DIR, clean.slice("assets/".length));
  }
  return path.join(PUBLIC_DIR, clean);
}

/** File types that may be stored next to content (published as-is). */
export const CONTENT_FILE_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"];

/**
 * Resolve a file reference written in a content JSON file.
 *  - "pdf/2025-asplos-halo.pdf" → relative to content/<section>/, published at /<section>/pdf/...
 *  - "/assets/images/x.png"     → site path (website/assets or website/public)
 * Returns { url, file } or null for empty values.
 */
export function resolveContentFile(section, value) {
  if (typeof value !== "string" || value === "") return null;
  if (value.startsWith("/")) return { url: value, file: resolvePublicPath(value), local: false };
  const clean = path.posix.normalize(value);
  if (clean.startsWith("..") || path.isAbsolute(clean)) return { url: null, file: null, invalid: true };
  return { url: `/${section}/${clean}`, file: path.join(CONTENT_DIR, section, ...clean.split("/")), local: true };
}
