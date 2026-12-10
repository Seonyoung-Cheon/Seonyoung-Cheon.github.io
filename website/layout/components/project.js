import { html } from "../../src/html.js";
import { formatPeriod, formatIsoDate } from "../../src/i18n.js";
import { badge, bulletList, linkList } from "./primitives.js";

export function projectItem(ctx, project) {
  const { t, l, items, md, locale, asset, linkTo, hasPage, model } = ctx;
  const highlights = items(project.highlights).map((item) => md.inline(item));
  const role = l(project.role);
  const related = (project.related_publications ?? []).map((id) => model.publicationsById.get(id)).filter(Boolean);
  const links = project.links ?? {};
  return html`<article class="project" id="${project.id}">
  <div class="project-when">${formatPeriod(project.start, project.end, locale, t("home.present"))}</div>
  <div class="project-body">
    <h3 class="project-title">${l(project.title)}</h3>
    ${role ? html`<div class="badges">${badge(role, project.lead ? "featured" : "")}</div>` : ""}
    ${project.last_updated
      ? html`<p class="project-updated">${t("research.project_updated", { date: formatIsoDate(project.last_updated, locale) })}</p>`
      : ""}
    ${bulletList(highlights)}
    ${linkList([
      { label: t("research.code"), href: links.code ? asset(links.code) : null },
      { label: t("research.project"), href: links.project ? asset(links.project) : null },
      { label: t("research.paper"), href: links.paper ? asset(links.paper) : null },
      ...related.map((pub) => ({
        label: `${pub.venue.name} ${pub.publication.year}`,
        href: hasPage("publications") ? linkTo("publications", `#pub-${pub.id}`) : null,
        external: false,
      })),
    ])}
  </div>
</article>`;
}
