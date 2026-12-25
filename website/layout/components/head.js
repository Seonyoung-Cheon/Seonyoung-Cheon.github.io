/** Shared <head> contents for all page templates. */
import { html } from "../../src/html.js";

export function documentHead(ctx, { currentId, path, title, description }) {
  const { l, locales, asset, pageUrl, model, site, versions } = ctx;
  const name = l(model.profile?.name);
  const fullTitle = title && currentId !== "home" ? `${title} | ${name}` : name;
  const absolute = (href) => (site.site_url ? site.site_url.replace(/\/+$/, "") + href : href);
  return html`<meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${fullTitle}</title>
  <meta name="description" content="${description ?? ""}" />
  <meta property="og:title" content="${fullTitle}" />
  <meta property="og:description" content="${description ?? ""}" />
  <meta property="og:type" content="website" />
  ${locales.map((target) => html`<link rel="alternate" hreflang="${target}" href="${absolute(pageUrl(path, target))}" />`)}
  <link rel="alternate" hreflang="x-default" href="${absolute(pageUrl(path, ctx.defaultLocale))}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Tinos:ital@1&family=Noto+Sans+KR:wght@400;500;700&display=swap" />
  <link rel="stylesheet" href="${asset(`/assets/css/site.css?v=${versions.css ?? "0"}`)}" />
  <script>document.documentElement.classList.add("js");</script>`;
}
