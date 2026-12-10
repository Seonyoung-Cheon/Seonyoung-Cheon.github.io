import { html } from "../html.js";
import { formatYearMonth } from "../i18n.js";
import { pageHeader, emptyState, badge, section } from "../../layout/components/primitives.js";
import { timeline } from "../../layout/components/timeline.js";

const CATEGORY_ORDER = [
  "conference-committee",
  "program-committee",
  "organizing-committee",
  "journal-reviewer",
  "conference-reviewer",
  "editorial-board",
  "workshop-organizer",
  "community",
  "other",
];

function period(item, locale) {
  if (item.start_date && item.end_date) return `${item.start_date.slice(0, 7)} – ${item.end_date.slice(0, 7)}`;
  if (item.start_date) return item.start_date.slice(0, 7);
  return formatYearMonth({ year: item.year, month: item.month }, locale);
}

export default {
  id: "academic-service",
  routes(ctx) {
    const { t, l, md, model, asset, locale } = ctx;
    const toItem = (item) => ({
      id: item.id,
      when: period(item, locale),
      title: l(item.role),
      subtitle: item.url
        ? html`<a href="${asset(item.url)}" target="_blank" rel="noopener noreferrer">${l(item.organization)}</a>`
        : l(item.organization),
      badges: item.scope ? html`<div class="badges">${badge(t(`scope.${item.scope}`), item.scope)}</div>` : "",
      description: l(item.description) ? md.block(l(item.description)) : "",
    });

    const categories = CATEGORY_ORDER.filter((c) => model.activities.some((a) => (a.category ?? "other") === c));
    const groups = categories.map((category) =>
      section({
        id: category,
        title: t(`service.category.${category}`),
        body: timeline(model.activities.filter((a) => (a.category ?? "other") === category).map(toItem)),
      })
    );

    const body = html`
${pageHeader({ title: t("pages.academic-service.title"), description: t("pages.academic-service.description") })}
${groups.length ? groups : emptyState(t("service.empty"))}`;

    return [
      {
        path: "/academic-service/",
        title: t("pages.academic-service.title"),
        description: t("pages.academic-service.description"),
        body,
      },
    ];
  },
};
