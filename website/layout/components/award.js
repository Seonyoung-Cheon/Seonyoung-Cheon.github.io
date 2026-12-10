import { html, raw } from "../../src/html.js";
import { badge, linkList } from "./primitives.js";
import { formatPeriod } from "../../src/i18n.js";

export function awardItem(ctx, award, { filterable = false } = {}) {
  const { t, l, asset, locale, contentFile } = ctx;
  const description = l(award.description);
  const photos = (award.assets?.photos ?? []).map((photo) => contentFile("awards", photo)).filter(Boolean);
  const filterAttrs = filterable ? raw(` data-filter-item data-year="${award.date.year}" data-scope="${award.scope}"`) : "";
  return html`<article class="award" id="award-${award.id}"${filterAttrs}>
  <div class="award-date">${formatPeriod(award.date, award.end, locale)}</div>
  <div class="award-body">
    <h3 class="award-name">${l(award.name)}${award.rank ? html` <span class="award-rank">· ${award.rank}</span>` : ""}</h3>
    <p class="award-org">${l(award.organization)}</p>
    <div class="badges">
      ${badge(t(`scope.${award.scope}`), award.scope)}
      ${badge(t(`awards.category.${award.category}`))}
    </div>
    ${description ? html`<p class="award-description">${description}</p>` : ""}
    ${linkList([
      { label: t("awards.links.official"), href: award.links?.official ? asset(award.links.official) : null },
      { label: t("awards.links.announcement"), href: award.links?.announcement ? asset(award.links.announcement) : null },
      { label: t("awards.links.certificate"), href: contentFile("awards", award.assets?.certificate) },
    ])}
  </div>
  ${photos.length
    ? html`<ul class="award-photos">${photos.map(
        (src, i) =>
          html`<li><a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="${l(award.name)} (${i + 1})" loading="lazy" /></a></li>`
      )}</ul>`
    : ""}
</article>`;
}
