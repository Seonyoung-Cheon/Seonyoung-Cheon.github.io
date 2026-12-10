import { html, raw } from "../html.js";
import { formatIsoDate } from "../i18n.js";
import { pageHeader, section, tagList, emptyState } from "../../layout/components/primitives.js";
import { projectItem } from "../../layout/components/project.js";

export default {
  id: "research",
  routes(ctx) {
    const { t, l, md, model, asset, linkTo, hasPage } = ctx;
    const research = model.research;
    const interests = (research?.interests ?? []).map((i) => l(i.name));
    const topics = research?.topics ?? [];

    const topicCard = (topic) => {
      const image = topic.image ? asset(topic.image) : null;
      const related = (topic.related_publications ?? []).map((id) => model.publicationsById.get(id)).filter(Boolean);
      return html`<article class="topic${image ? " has-image" : ""}" id="${topic.id}">
  <div>
    <h3>${l(topic.title)}</h3>
    <div class="prose">${raw(md.block(l(topic.description)))}</div>
    ${related.length
      ? html`<div class="topic-related">
      <h4>${t("research.related_publications")}</h4>
      <ul>${related.map(
        (pub) => html`<li>${
          hasPage("publications")
            ? html`<a href="${linkTo("publications", `#pub-${pub.id}`)}">${l(pub.title)}</a>`
            : l(pub.title)
        } <span class="venue-abbr">(${pub.venue.name} ${pub.publication.year})</span></li>`
      )}</ul>
    </div>`
      : ""}
  </div>
  ${image ? html`<img class="topic-image" src="${image}" alt="" loading="lazy" />` : ""}
</article>`;
    };

    const projectSection = (category, label) => {
      const items = model.projects.filter((p) => p.category === category);
      if (items.length === 0) return "";
      return section({
        id: `${category}-projects`,
        title: t(`research.${label}`),
        body: html`<div class="project-list">${items.map((p) => projectItem(ctx, p))}</div>`,
      });
    };

    const body = html`
${pageHeader({
  title: t("pages.research.title"),
  description: t("pages.research.description"),
  updated: model.researchUpdated
    ? t("research.last_updated", { date: formatIsoDate(model.researchUpdated, ctx.locale) })
    : null,
})}
${research
  ? html`<div class="research-overview prose">${raw(md.block(l(research.overview)))}</div>
${interests.length ? section({ id: "interests", title: t("research.interests"), body: tagList(interests) }) : ""}
${topics.length
  ? section({ id: "topics", title: t("research.topics"), body: html`<div class="topic-list">${topics.map(topicCard)}</div>` })
  : ""}`
  : ""}
${projectSection("research", "projects")}
${projectSection("additional", "additional_projects")}
${!research && model.projects.length === 0 ? emptyState(t("common.empty")) : ""}`;

    return [{ path: "/research/", title: t("pages.research.title"), description: t("pages.research.description"), body }];
  },
};
