import { html, raw, escapeHtml } from "../../src/html.js";

function isOwner(ctx, author) {
  const profile = ctx.model.profile;
  const names = [profile?.name?.en, profile?.name?.ko, ...(profile?.author_aliases ?? [])].filter(Boolean);
  return names.some((name) => name.toLowerCase() === author.toLowerCase());
}

function authorLine(ctx, pub) {
  return raw(
    pub.authors
      .map((author) => (isOwner(ctx, author) ? `<strong class="author-self">${escapeHtml(author)}</strong>` : escapeHtml(author)))
      .join(", ")
  );
}

/** Acceptance rate or impact factor, shown next to the short venue name. */
function venueMetric(ctx, pub) {
  const metrics = pub.metrics ?? {};
  const parts = [];
  const acc = metrics.acceptance;
  if (acc) {
    const percent = acc.percent ?? Math.round((acc.accepted * 100) / acc.submitted);
    parts.push(ctx.t("publications.accept_rate", { percent, accepted: acc.accepted, submitted: acc.submitted }));
  }
  if (metrics.impact) parts.push(metrics.impact);
  return parts.length ? html` <span class="venue-metric">(${parts.join("; ")})</span>` : "";
}

/** Short venue + year, metric, status, and full venue name (no volume/pages). */
function venueLine(ctx, pub) {
  const p = pub.publication;
  return html`<span class="venue-abbr">${pub.venue.name} ${p.year}</span>${venueMetric(ctx, pub)}${
    p.status !== "published" ? html` <span class="venue-status">${ctx.t(`publications.status.${p.status}`)}</span>` : ""
  } <span class="venue-full">${pub.venue.full_name}</span>`;
}

/** Compact [Paper] [DOI] [PDF] [Code] … links shown on the title line. */
function titleLinks(ctx, pub, abstractId) {
  const { t, asset } = ctx;
  const links = pub.links ?? {};
  const href = (value) => (value ? asset(value) : null);
  const doiHref = links.doi ? (links.doi.startsWith("http") ? links.doi : `https://doi.org/${links.doi}`) : null;
  const items = [
    { label: t("publications.links.paper"), href: href(links.paper) },
    { label: t("publications.links.doi"), href: doiHref },
    { label: t("publications.links.pdf"), href: ctx.contentFile("publications", pub.assets?.pdf) },
    { label: t("publications.links.code"), href: href(links.code) },
    { label: t("publications.links.arxiv"), href: href(links.arxiv) },
    { label: t("publications.links.project"), href: href(links.project) },
    { label: t("publications.links.slides"), href: href(links.slides) },
    { label: t("publications.links.presentation"), href: ctx.contentFile("publications", pub.assets?.presentation) },
    { label: t("publications.links.video"), href: href(links.video) },
  ].filter((item) => item.href);
  if (items.length === 0 && !abstractId) return "";
  return html`<span class="title-links">${items.map(
    (item) => html`<a href="${item.href}" target="_blank" rel="noopener noreferrer">${item.label}</a>`
  )}${abstractId
    ? html`<button type="button" class="abstract-toggle" aria-expanded="false" aria-controls="${abstractId}">${t("publications.abstract")}</button>`
    : ""}</span>`;
}

/** One publication entry (three lines: title + links, authors, venue). */
export function publicationItem(ctx, pub, { filterable = false } = {}) {
  const { l } = ctx;
  const p = pub.publication;
  const abstract = l(pub.abstract);
  const abstractId = abstract ? `abstract-${pub.id}` : null;
  const thumbnail = ctx.contentFile("publications", pub.assets?.thumbnail);
  const filterAttrs = filterable ? raw(` data-filter-item data-year="${p.year}" data-scope="${pub.scope}"`) : "";

  return html`<article class="publication${thumbnail ? " has-thumbnail" : ""}" id="pub-${pub.id}"${filterAttrs}>
  ${thumbnail ? html`<img class="publication-thumb" src="${thumbnail}" alt="" loading="lazy" />` : ""}
  <div class="publication-body">
    <h3 class="publication-title"><span class="title-text">${l(pub.title)}</span>${titleLinks(ctx, pub, abstractId)}</h3>
    <p class="publication-authors">${authorLine(ctx, pub)}</p>
    <p class="publication-venue" title="${pub.venue.full_name}">${venueLine(ctx, pub)}</p>
    ${abstractId ? html`<p class="publication-abstract" id="${abstractId}">${abstract}</p>` : ""}
  </div>
</article>`;
}

/** Publications grouped by year, used by the Publications page. */
export function publicationGroups(ctx, pubs) {
  const years = [...new Set(pubs.map((p) => p.publication.year))];
  return years.map(
    (year) => html`<div class="year-group" data-filter-group>
  <h3 class="year-heading">${year}</h3>
  <div class="publication-list">${pubs.filter((p) => p.publication.year === year).map((p) => publicationItem(ctx, p, { filterable: true }))}</div>
</div>`
  );
}
