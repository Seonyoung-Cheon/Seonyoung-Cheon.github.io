import { html, raw } from "../../src/html.js";
import { bracketLinks } from "./primitives.js";
import { formatPeriod } from "../../src/i18n.js";

/** Award entry: date, name with [Certificate] [Photo] links, organization, description. */
export function awardItem(ctx, award, { filterable = false } = {}) {
  const { t, l, locale, contentFile } = ctx;
  const description = l(award.description);
  const photos = (award.assets?.photos ?? []).map((photo) => contentFile("awards", photo)).filter(Boolean);
  const links = [
    { label: t("awards.links.certificate"), href: contentFile("awards", award.assets?.certificate) },
    ...photos.map((href, i) => ({
      label: photos.length === 1 ? t("awards.links.photo") : t("awards.links.photo_n", { n: i + 1 }),
      href,
    })),
  ];
  const filterAttrs = filterable ? raw(` data-filter-item data-year="${award.date.year}"`) : "";
  return html`<article class="award" id="award-${award.id}"${filterAttrs}>
  <div class="award-date">${formatPeriod(award.date, award.end, locale)}</div>
  <div class="award-body">
    <h3 class="award-name"><span class="title-text">${l(award.name)}${award.rank ? ` · ${award.rank}` : ""}</span>${bracketLinks(links)}</h3>
    <p class="award-org">${l(award.organization)}</p>
    ${description ? html`<p class="award-description">${description}</p>` : ""}
  </div>
</article>`;
}
