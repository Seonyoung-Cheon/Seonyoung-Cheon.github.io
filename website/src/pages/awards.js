import { html } from "../html.js";
import { pageHeader, emptyState } from "../../layout/components/primitives.js";
import { filterBar } from "../../layout/components/filter-bar.js";
import { awardItem } from "../../layout/components/award.js";

export default {
  id: "awards",
  routes(ctx) {
    const { t, model } = ctx;
    const awards = model.awards;
    const years = [...new Set(awards.map((a) => a.date.year))];
    const scopes = ["international", "domestic"].filter((s) => awards.some((a) => a.scope === s));

    const body = html`
${pageHeader({ title: t("pages.awards.title"), description: t("pages.awards.description") })}
${awards.length
  ? html`<div data-filter-root>
  ${filterBar(ctx, { years, scopes })}
  <div class="award-list" data-filter-group>${awards.map((a) => awardItem(ctx, a, { filterable: true }))}</div>
</div>`
  : emptyState(t("common.empty"))}`;

    return [{ path: "/awards/", title: t("pages.awards.title"), description: t("pages.awards.description"), body }];
  },
};
