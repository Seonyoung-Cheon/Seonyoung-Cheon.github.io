import { html } from "../../src/html.js";

export function siteHeader(ctx, { currentId, path }) {
  const { navigation, l, t, pageUrl, pagePath, locales, locale, site, model } = ctx;
  const brand = model.profile?.initials ?? l(model.profile?.name);
  return html`<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="${pageUrl("/")}">
      <span class="brand-mark" aria-hidden="true">${brand}</span>
      <span class="brand-name">${l(model.profile?.name)}</span>
    </a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">
      <span class="visually-hidden">${t("a11y.toggle_navigation")}</span>
      <span class="nav-toggle-bar" aria-hidden="true"></span>
    </button>
    <nav id="site-nav" class="site-nav" aria-label="${t("a11y.main_navigation")}">
      <ul class="nav-list">${navigation.map(
        (item) => html`<li><a href="${pageUrl(pagePath(item.id))}"${
          item.id === currentId ? html` aria-current="page"` : ""
        }>${l(item.label)}</a></li>`
      )}</ul>
      ${locales.length > 1
        ? html`<ul class="lang-switch" aria-label="${t("a11y.language")}">${locales.map(
            (target) => html`<li><a href="${pageUrl(path, target)}" hreflang="${target}" lang="${target}"${
              target === locale ? html` aria-current="true"` : ""
            }>${site.locale_names?.[target] ?? target.toUpperCase()}</a></li>`
          )}</ul>`
        : ""}
    </nav>
  </div>
</header>`;
}
