import { html, escapeHtml } from "../html.js";
import { formatYearMonth, formatDateRange } from "../i18n.js";
import { profileHero } from "../../layout/components/profile.js";
import { section, bulletList } from "../../layout/components/primitives.js";
import { timeline } from "../../layout/components/timeline.js";
import { publicationItem } from "../../layout/components/publication.js";
import { awardItem } from "../../layout/components/award.js";
import { newsList } from "../../layout/components/news.js";

function period(ctx, start, end, status) {
  const { t, locale } = ctx;
  const from = formatYearMonth(start, locale);
  const to = end
    ? `${formatYearMonth(end, locale)}${status === "expected" ? ` (${t("home.expected")})` : ""}`
    : t("home.present");
  return from ? `${from} – ${to}` : to;
}

export default {
  id: "home",
  routes(ctx) {
    const { t, l, items, md, model, site, hasPage, linkTo } = ctx;
    const limits = site.home ?? {};

    const education = model.education.map((item) => ({
      id: item.id,
      when: period(ctx, item.start, item.end, item.status),
      title: l(item.degree),
      subtitle: l(item.institution),
      meta: item.advisor && l(item.advisor) ? `${t("home.advisor")}: ${l(item.advisor)}` : "",
      description: [
        item.gpa ? `<p><strong>${t("home.gpa")}</strong> ${escapeHtml(item.gpa)}</p>` : "",
        items(item.coursework).length
          ? `<p><strong>${t("home.coursework")}</strong> ${items(item.coursework).map((c) => md.inline(c)).join(", ")}</p>`
          : "",
        bulletList(items(item.highlights).map((h) => md.inline(h))).toString(),
        l(item.description) ? md.block(l(item.description)) : "",
      ].join(""),
    }));

    const experience = model.experience.map((item) => ({
      id: item.id,
      when: period(ctx, item.start, item.end),
      title: l(item.position),
      subtitle: l(item.organization),
      meta: [item.advisor && l(item.advisor) ? `${t("home.advisor")}: ${l(item.advisor)}` : "", l(item.location)]
        .filter(Boolean)
        .join(" · "),
      description: [
        bulletList(items(item.highlights).map((h) => md.inline(h))).toString(),
        l(item.description) ? md.block(l(item.description)) : "",
      ].join(""),
    }));

    const teaching = model.teaching.map((item) => ({
      id: item.id,
      when: formatDateRange(item.start_date, item.end_date, ctx.locale),
      title: l(item.course),
      subtitle: l(item.organization),
      meta: l(item.role),
      description: l(item.description) ? md.block(l(item.description)) : "",
    }));

    const featuredPubs = model.publications
      .filter((p) => p.cv?.featured)
      .slice(0, limits.featured_publications_limit ?? 5);
    const featuredAwards = model.awards.filter((a) => a.featured).slice(0, limits.featured_awards_limit ?? 3);
    const news = model.news.slice(0, limits.news_limit ?? 3);

    const body = html`
${profileHero(ctx)}
${hasPage("news") && news.length
  ? section({
      id: "recent-news",
      title: t("home.recent_news"),
      action: { href: linkTo("news"), label: t("home.view_all") },
      body: newsList(ctx, news),
    })
  : ""}
${education.length ? section({ id: "education", title: t("home.education"), body: timeline(education) }) : ""}
${experience.length ? section({ id: "experience", title: t("home.experience"), body: timeline(experience) }) : ""}
${teaching.length ? section({ id: "teaching", title: t("home.teaching"), body: timeline(teaching) }) : ""}
${featuredPubs.length
  ? section({
      id: "selected-publications",
      title: t("home.selected_publications"),
      action: hasPage("publications") ? { href: linkTo("publications"), label: t("home.view_all") } : null,
      body: html`<div class="publication-list">${featuredPubs.map((p) => publicationItem(ctx, p, { compact: true }))}</div>`,
    })
  : ""}
${featuredAwards.length
  ? section({
      id: "selected-awards",
      title: t("home.honors"),
      action: hasPage("awards") ? { href: linkTo("awards"), label: t("home.view_all") } : null,
      body: html`<div class="award-list">${featuredAwards.map((a) => awardItem(ctx, a))}</div>`,
    })
  : ""}`;

    return [
      {
        path: "/",
        title: t("pages.home.title"),
        description: `${l(model.profile.name)} — ${l(model.profile.title)}, ${l(model.profile.affiliation)}`,
        body,
      },
    ];
  },
};
