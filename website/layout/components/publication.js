import { html, raw, escapeHtml } from "../../src/html.js";
import { badge, linkList } from "./primitives.js";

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

function venueLine(pub) {
  const p = pub.publication;
  const details = [
    p.volume != null && p.volume !== "" ? `vol. ${p.volume}` : null,
    p.issue != null && p.issue !== "" ? `no. ${p.issue}` : null,
    p.pages ? `pp. ${String(p.pages).replace(/-+/g, "–")}` : null,
  ].filter(Boolean);
  return html`<span class="venue-abbr">${pub.venue.name} ${p.year}</span>
    <span class="venue-full">${pub.venue.full_name}${details.length ? `, ${details.join(", ")}` : ""}</span>`;
}

function metricBadges(ctx, pub) {
  const metrics = pub.metrics ?? {};
  const out = [];
  const acc = metrics.acceptance;
  if (acc) {
    const percent = acc.percent ?? Math.round((acc.accepted * 100) / acc.submitted);
    out.push(badge(ctx.t("publications.accept_rate", { percent, accepted: acc.accepted, submitted: acc.submitted }), "metric"));
  }
  if (metrics.impact) out.push(badge(metrics.impact, "metric"));
  return out;
}

export function publicationLinks(ctx, pub) {
  const { t, asset } = ctx;
  const links = pub.links ?? {};
  const doiHref = links.doi ? (links.doi.startsWith("http") ? links.doi : `https://doi.org/${links.doi}`) : null;
  const href = (value) => (value ? asset(value) : null);
  return linkList([
    { label: t("publications.links.paper"), href: href(links.paper) },
    { label: t("publications.links.pdf"), href: ctx.contentFile("publications", pub.assets?.pdf) },
    { label: t("publications.links.doi"), href: doiHref },
    { label: t("publications.links.arxiv"), href: href(links.arxiv) },
    { label: t("publications.links.project"), href: href(links.project) },
    { label: t("publications.links.code"), href: href(links.code) },
    { label: t("publications.links.slides"), href: href(links.slides) },
    { label: t("publications.links.presentation"), href: ctx.contentFile("publications", pub.assets?.presentation) },
    { label: t("publications.links.video"), href: href(links.video) },
  ]);
}

/** One publication entry. `compact` omits abstract and thumbnail (Home page). */
export function publicationItem(ctx, pub, { compact = false, filterable = false } = {}) {
  const { t, l, asset } = ctx;
  const p = pub.publication;
  const abstract = l(pub.abstract);
  const thumbnail = compact ? null : ctx.contentFile("publications", pub.assets?.thumbnail);
  const filterAttrs = filterable ? raw(` data-filter-item data-year="${p.year}" data-scope="${pub.scope}"`) : "";

  return html`<article class="publication${thumbnail ? " has-thumbnail" : ""}" id="pub-${pub.id}"${filterAttrs}>
  ${thumbnail ? html`<img class="publication-thumb" src="${thumbnail}" alt="" loading="lazy" />` : ""}
  <div class="publication-body">
    <h3 class="publication-title">${l(pub.title)}</h3>
    <p class="publication-authors">${authorLine(ctx, pub)}</p>
    <p class="publication-venue">${venueLine(pub)}</p>
    <div class="badges">
      ${badge(t(`scope.${pub.scope}`), pub.scope)}
      ${p.status !== "published" ? badge(t(`publications.status.${p.status}`), "status") : ""}
      ${pub.author_roles.first_author ? badge(t("publications.first_author"), "role") : ""}
      ${pub.author_roles.equal_contribution ? badge(t("publications.equal_contribution"), "role") : ""}
      ${pub.author_roles.corresponding_author ? badge(t("publications.corresponding_author"), "role") : ""}
      ${metricBadges(ctx, pub)}
    </div>
    ${publicationLinks(ctx, pub)}
    ${!compact && abstract
      ? html`<details class="publication-abstract"><summary>${t("publications.abstract")}</summary><p>${abstract}</p></details>`
      : ""}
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
