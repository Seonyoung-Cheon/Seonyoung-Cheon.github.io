/** Notebook chrome: flag-tab navigation, page heading fields (NO. / DATE.), footer. */
import { html } from "../../src/html.js";
import { FONTS } from "./head.js";
import { linkList } from "./primitives.js";
import { profileBrief, profileLinks, emailText } from "./profile.js";
import { raw } from "../../src/html.js";

/** Menu as index flag stickers stuck to the edge of the page. */
export function flagTabs(ctx, { currentId }) {
  const { navigation, l, t, pageUrl, pagePath } = ctx;
  return html`<nav class="flag-tabs" aria-label="${t("a11y.main_navigation")}">
  <ul>${navigation.map(
    (item) => html`<li class="flag"><a href="${pageUrl(pagePath(item.id))}"${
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

/**
 * Home as the first page of a diary: the year, an owner nameplate
 * ("This diary belongs to …") with the profile fields, then the introduction.
 */
export function frontPage(ctx) {
  const { model, l, t, asset, md, buildDate } = ctx;
  const profile = model.profile;
  const name = l(profile.name);
  const image = profile.image ? asset(profile.image) : null;
  const fields = [
    [t("home.position"), l(profile.title)],
    [t("home.affiliation"), l(profile.affiliation)],
    [t("home.email"), profile.email ? emailText(profile.email) : ""],
    [t("home.location"), l(profile.location)],
  ].filter(([, value]) => value);
  const links = profileLinks(ctx);
  return html`<section class="front-page" aria-labelledby="profile-name">
  <p class="front-year">${buildDate.slice(0, 4)}</p>
  <div class="front-plate">
    ${image ? html`<div class="profile-media front-photo"><img class="profile-photo" src="${image}" alt="${t("a11y.profile_photo", { name })}" width="220" height="275" /></div>` : ""}
    <div class="front-owner">
      <p class="front-kicker">${t("home.diary_owner")}</p>
      <h1 id="profile-name" class="profile-name">${name}</h1>
      <dl class="front-fields">${fields.map(([label, value]) => html`<div><dt>${label}</dt><dd>${value}</dd></div>`)}</dl>
      ${linkList(links)}
    </div>
  </div>
</section>
<section class="front-about">
  <div class="profile-bio prose">${raw(md.block(l(profile.biography)))}</div>
  ${profileBrief(ctx)}
</section>`;
}
