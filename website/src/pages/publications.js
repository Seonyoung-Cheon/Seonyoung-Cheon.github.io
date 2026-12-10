import { html } from "../html.js";
import { pageHeader, emptyState } from "../../layout/components/primitives.js";
import { filterBar } from "../../layout/components/filter-bar.js";
import { publicationGroups } from "../../layout/components/publication.js";

const TYPES = ["journal", "conference"];

export default {
  id: "publications",
  routes(ctx) {
    const { t, model } = ctx;
    const pubs = model.publications;
    const years = [...new Set(pubs.map((p) => p.publication.year))];
    const scopes = ["international", "domestic"].filter((s) => pubs.some((p) => p.scope === s));

    const sections = TYPES.map((type) => {
      const items = pubs.filter((p) => p.type === type);
      if (items.length === 0) return "";
      return html`<section class="pub-section" id="${type}" data-filter-group aria-labelledby="${type}-title">
  <div class="section-head"><h2 id="${type}-title">${t(`publications.${type}`)}</h2></div>
  ${publicationGroups(ctx, items)}
</section>`;
    });

    const body = html`
${pageHeader({ title: t("pages.publications.title"), description: t("pages.publications.description") })}
${pubs.length
  ? html`<div data-filter-root>
  ${filterBar(ctx, { years, scopes })}
  ${sections}
</div>`
  : emptyState(t("common.empty"))}`;

    return [{ path: "/publications/", title: t("pages.publications.title"), description: t("pages.publications.description"), body }];
  },
};
