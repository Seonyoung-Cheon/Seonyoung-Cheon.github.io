import { html, raw } from "../../src/html.js";
import { formatPeriod } from "../../src/i18n.js";
import { linkList } from "./primitives.js";

const LINK_LABELS = {
  github: "GitHub",
  scholar: "Google Scholar",
  linkedin: "LinkedIn",
  dblp: "DBLP",
  orcid: "ORCID",
  twitter: "X",
  homepage: "Website",
};

const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function cvButtons(ctx) {
  const { t, cvFiles, locale, site } = ctx;
  const available = Object.entries(cvFiles);
  if (available.length === 0) return "";
  // Current language first, then the rest.
  available.sort(([a], [b]) => (a === locale ? -1 : b === locale ? 1 : 0));
  return html`<div class="cv-buttons">${available.map(
    ([cvLocale, href], i) =>
      html`<a class="button${i === 0 ? "" : " button-secondary"}" href="${href}" target="_blank" rel="noopener">${
        available.length === 1 ? t("cv.download") : t("cv.download_locale", { locale: site.locale_names?.[cvLocale] ?? cvLocale })
      }</a>`
  )}</div>`;
}

/** One-line education / experience summary shown inside the Home introduction. */
function briefList(title, items) {
  if (items.length === 0) return "";
  return html`<div class="profile-brief">
  <h2 class="profile-brief-title">${title}</h2>
  <ul>${items.map(
    (item) => html`<li><span class="brief-main">${item.main}</span>${item.sub ? html`<span class="brief-sub">, ${item.sub}</span>` : ""}<span class="brief-when">${item.when}</span></li>`
  )}</ul>
</div>`;
}

export function profileBrief(ctx) {
  const { t, l, model, locale } = ctx;
  const present = t("home.present");
  const education = model.education.map((e) => ({
    main: l(e.degree),
    sub: l(e.institution),
    when: formatPeriod(e.start, e.end, locale, present),
  }));
  const experience = model.experience
    .filter((e) => e.type !== "teaching")
    .map((e) => ({
      main: l(e.position),
      sub: l(e.organization),
      when: formatPeriod(e.start, e.end, locale, present),
    }));
  return html`${briefList(t("home.education"), education)}${briefList(t("home.experience"), experience)}`;
}

export function profileHero(ctx) {
  const { model, l, t, asset, md } = ctx;
  const profile = model.profile;
  const name = l(profile.name);
  const image = profile.image ? asset(profile.image) : null;
  const location = l(profile.location);
  const links = Object.entries(profile.links ?? {})
    .filter(([, href]) => href)
    .map(([key, href]) => ({ label: LINK_LABELS[key] ?? key, href: asset(href) }));
  const interests = (model.research?.interests ?? []).map((i) => l(i.name));

  return html`<section class="profile" aria-labelledby="profile-name">
  <div class="profile-media">
    ${image
      ? html`<img class="profile-photo" src="${image}" alt="${t("a11y.profile_photo", { name })}" width="200" height="200" />`
      : html`<div class="profile-photo profile-initials" aria-hidden="true">${profile.initials ?? name.slice(0, 2)}</div>`}
  </div>
  <div class="profile-main">
    <h1 id="profile-name" class="profile-name">${name}</h1>
    <p class="profile-title">${l(profile.title)}</p>
    <p class="profile-affiliation">${l(profile.affiliation)}</p>
    <dl class="profile-facts">
      ${profile.email
        ? html`<div><dt>${t("home.email")}</dt><dd>${
            EMAIL.test(profile.email) ? html`<a href="mailto:${profile.email}">${profile.email}</a>` : profile.email
          }</dd></div>`
        : ""}
      ${location ? html`<div><dt>${t("home.location")}</dt><dd>${location}</dd></div>` : ""}
    </dl>
    ${linkList(links)}
    <div class="profile-bio prose">${raw(md.block(l(profile.biography)))}</div>
    ${interests.length
      ? html`<ul class="tag-list" aria-label="${t("research.interests")}">${interests.map((i) => html`<li>${i}</li>`)}</ul>`
      : ""}
    ${profileBrief(ctx)}
    ${cvButtons(ctx)}
  </div>
</section>`;
}
