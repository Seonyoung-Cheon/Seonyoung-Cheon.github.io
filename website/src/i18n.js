import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LOCALES_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "locales");
const cache = new Map();

export function loadMessages(locale) {
  if (!cache.has(locale)) {
    const file = path.join(LOCALES_DIR, `${locale}.json`);
    cache.set(locale, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {});
  }
  return cache.get(locale);
}

function lookup(messages, key) {
  return key.split(".").reduce((node, part) => (node == null ? undefined : node[part]), messages);
}

/**
 * Create translation helpers for one locale. Every lookup falls back to the
 * default locale, so a missing Korean string renders the English one.
 */
export function createI18n(locale, defaultLocale) {
  const messages = loadMessages(locale);
  const fallback = loadMessages(defaultLocale);

  function t(key, params = {}) {
    let value = lookup(messages, key);
    if (typeof value !== "string" || value === "") value = lookup(fallback, key);
    if (typeof value !== "string") return key;
    return value.replace(/\{(\w+)\}/g, (_, name) => (params[name] ?? `{${name}}`));
  }

  /** Pick the current language from a language-keyed object or plain string. */
  function l(value) {
    if (value == null) return "";
    if (typeof value === "string") return value;
    const own = value[locale];
    if (Array.isArray(own) ? own.length > 0 : own) return own;
    return value[defaultLocale] ?? (Array.isArray(own) ? [] : "");
  }

  /** Language-keyed list ({ en: [...], ko: [...] }) with English fallback; always an array. */
  function items(value) {
    if (!value) return [];
    const own = value[locale];
    if (Array.isArray(own) && own.length > 0) return own;
    return Array.isArray(value[defaultLocale]) ? value[defaultLocale] : [];
  }

  return { locale, t, l, items };
}

export function formatYearMonth(date, locale) {
  if (!date) return "";
  if (!date.month) return String(date.year);
  if (locale === "ko") return `${date.year}.${String(date.month).padStart(2, "0")}`;
  const month = new Date(Date.UTC(2000, date.month - 1, 1)).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  return `${month} ${date.year}`;
}

export function formatIsoDate(iso, locale) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (locale === "ko") return `${y}. ${m}. ${d}.`;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "2024-09-05".."2024-09-06" → "Sep 5–6, 2024" / "2024. 9. 5.–6." */
export function formatDateRange(startIso, endIso, locale) {
  if (!endIso || endIso === startIso) return formatIsoDate(startIso, locale);
  const [y1, m1, d1] = startIso.split("-").map(Number);
  const [y2, m2, d2] = endIso.split("-").map(Number);
  if (locale === "ko") {
    if (y1 !== y2) return `${formatIsoDate(startIso, locale)} – ${formatIsoDate(endIso, locale)}`;
    if (m1 !== m2) return `${y1}. ${m1}. ${d1}. – ${m2}. ${d2}.`;
    return `${y1}. ${m1}. ${d1}.–${d2}.`;
  }
  const month = (m) => new Date(Date.UTC(2000, m - 1, 1)).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  if (y1 !== y2) return `${formatIsoDate(startIso, locale)} – ${formatIsoDate(endIso, locale)}`;
  if (m1 !== m2) return `${month(m1)} ${d1} – ${month(m2)} ${d2}, ${y1}`;
  return `${month(m1)} ${d1}–${d2}, ${y1}`;
}

/** Year-month period such as "Sep 2021 – Aug 2026"; open-ended periods end with `presentLabel`. */
export function formatPeriod(start, end, locale, presentLabel) {
  const from = formatYearMonth(start, locale);
  if (!end) return presentLabel ? `${from} – ${presentLabel}` : from;
  const to = formatYearMonth(end, locale);
  return to === from ? from : `${from} – ${to}`;
}
