/** Notebook chrome: flag-tab navigation, page heading fields (NO. / DATE.), footer. */
import { html } from "../../src/html.js";
import { FONTS } from "./head.js";

/** Menu as index flag stickers stuck to the edge of the page. */
export function flagTabs(ctx, { currentId }) {
  const { navigation, l, t, pageUrl, pagePath } = ctx;
  return html`<nav class="flag-tabs" aria-label="${t("a11y.main_navigation")}">
  <ul>${navigation.map(
    (item, i) => html`<li class="flag flag-${(i % 6) + 1}"><a href="${pageUrl(pagePath(item.id))}"${
      item.id === currentId ? html` aria-current="page"` : ""
    }>${l(item.label)}</a></li>`
  )}</ul>
</nav>`;
}

/** Top of the page: name on the left; language switch and NO. / DATE. fields on the right. */
export function noteHead(ctx, { currentId, path }) {
  const { navigation, l, t, pageUrl, locales, locale, site, model, buildDate } = ctx;
  const index = navigation.findIndex((item) => item.id === currentId);
  const no = index >= 0 ? String(index + 1).padStart(2, "0") : "";
  const date = `${buildDate.slice(0, 10).replaceAll("-", ". ")}.`;
  return html`<header class="note-head">
  <a class="note-brand" href="${pageUrl("/")}">${l(model.profile?.name)}</a>
  <div class="note-meta">
    ${locales.length > 1
      ? html`<ul class="note-lang" aria-label="${t("a11y.language")}">${locales.map(
          (target) => html`<li><a href="${pageUrl(path, target)}" hreflang="${target}" lang="${target}"${
            target === locale ? html` aria-current="true"` : ""
          }>${site.locale_names?.[target] ?? target.toUpperCase()}</a></li>`
        )}</ul>`
      : ""}
    ${fontPicker(ctx)}
    <dl class="note-fields">
      <div><dt>NO.</dt><dd>${no}</dd></div>
      <div><dt>DATE.</dt><dd><time datetime="${buildDate.slice(0, 10)}">${date}</time></dd></div>
    </dl>
  </div>
</header>`;
}

export function noteFoot(ctx) {
  const { t, l, model, buildDate } = ctx;
  return html`<footer class="note-foot">
  <p>${t("footer.rights", { year: buildDate.slice(0, 4), name: l(model.profile?.name) })}</p>
</footer>`;
}

/** Font switcher: lists the presets from themes/fonts.json (works only with JavaScript). */
function fontPicker(ctx) {
  const { t, site } = ctx;
  const current = FONTS.presets[site.layout?.font] ? site.layout.font : FONTS.default;
  return html`<label class="note-font" data-font-picker-wrap hidden>
  <span aria-hidden="true">Aa</span>
  <span class="visually-hidden">${t("a11y.font")}</span>
  <select data-font-picker>${Object.entries(FONTS.presets).map(
    ([id, preset]) => html`<option value="${id}"${id === current ? html` selected` : ""}>${preset.label}</option>`
  )}</select>
</label>`;
}
