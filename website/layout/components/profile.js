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

/** Short labels for the CV PDF links shown next to GitHub etc. */
const CV_LABELS = { en: "CV(Eng)", ko: "CV(Kor)" };

const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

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

/** Profile links (GitHub, …) followed by the CV PDFs. */
export function profileLinks(ctx) {
  const { model, asset, cvFiles } = ctx;
  const links = Object.entries(model.profile.links ?? {})
    .filter(([, href]) => href)
    .map(([key, href]) => ({ label: LINK_LABELS[key] ?? key, href: asset(href) }));
  for (const [cvLocale, href] of Object.entries(cvFiles)) {
    links.push({ label: CV_LABELS[cvLocale] ?? `CV(${cvLocale})`, href });
  }
  return links;
}

/** Email as a mailto link, or as plain text when deliberately obfuscated. */
export function emailText(email) {
  return EMAIL.test(email) ? html`<a href="mailto:${email}">${email}</a>` : email;
}

export function profileHero(ctx) {
  const { model, l, t, asset, md } = ctx;
  const profile = model.profile;
  const name = l(profile.name);
  const image = profile.image ? asset(profile.image) : null;
  const location = l(profile.location);
  const links = profileLinks(ctx);

  return html`<section class="profile" aria-labelledby="profile-name">
  <div class="profile-media">
    ${image
      ? html`<img class="profile-photo" src="${image}" alt="${t("a11y.profile_photo", { name })}" width="220" height="275" />`
      : html`<div class="profile-photo profile-initials" aria-hidden="true">${profile.initials ?? name.slice(0, 2)}</div>`}
  </div>
  <div class="profile-main">
    <h1 id="profile-name" class="profile-name">${name}</h1>
    <p class="profile-title">${l(profile.title)}</p>
    <p class="profile-affiliation">${l(profile.affiliation)}</p>
    <dl class="profile-facts">
      ${profile.email
        ? html`<div><dt>${t("home.email")}</dt><dd>${
            emailText(profile.email)
          }</dd></div>`
        : ""}
      ${location ? html`<div><dt>${t("home.location")}</dt><dd>${location}</dd></div>` : ""}
    </dl>
    ${linkList(links)}
    <div class="profile-bio prose">${raw(md.block(l(profile.biography)))}</div>
  </div>
  <div class="profile-details">
    ${profileBrief(ctx)}
  </div>
</section>`;
}
