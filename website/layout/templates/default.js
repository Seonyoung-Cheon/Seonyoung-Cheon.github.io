/**
 * Default page template: document shell, header, main, footer.
 * Swap templates via site.json → layout.template.
 */
import { html, raw } from "../../src/html.js";
import { siteHeader } from "../components/header.js";
import { siteFooter } from "../components/footer.js";

export function renderDocument(ctx, { currentId, path, title, description, body }) {
  const { t, l, locale, locales, asset, pageUrl, model, site, dev, versions } = ctx;
  const name = l(model.profile?.name);
  const fullTitle = title && currentId !== "home" ? `${title} | ${name}` : name;
  const absolute = (href) => (site.site_url ? site.site_url.replace(/\/+$/, "") + href : href);

  return `<!doctype html>
${html`<html lang="${locale}">
<head>
  <meta charset="utf-8" />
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
  <script>document.documentElement.classList.add("js");</script>
</head>
<body data-page="${currentId}">
  <a class="skip-link" href="#main">${t("a11y.skip_to_content")}</a>
  ${siteHeader(ctx, { currentId, path })}
  <main id="main" class="container main" tabindex="-1">
    ${body}
  </main>
  ${siteFooter(ctx)}
  <script src="${asset(`/assets/js/main.js?v=${versions.js ?? "0"}`)}" defer></script>
  ${dev ? raw('<script src="/__dev/reload.js"></script>') : ""}
</body>
</html>`}
`;
}
