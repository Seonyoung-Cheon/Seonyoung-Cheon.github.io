import { html, raw } from "../html.js";
import { formatIsoDate } from "../i18n.js";
import { firstParagraph } from "../markdown.js";
import { pageHeader, emptyState, badge, linkList } from "../../layout/components/primitives.js";
import { newsCard, localizedArticle } from "../../layout/components/news.js";

export default {
  id: "news",
  routes(ctx) {
    const { t, model, md, asset, linkTo, locale } = ctx;

    const index = {
      path: "/news/",
      title: t("pages.news.title"),
      description: t("pages.news.description"),
      body: html`
${pageHeader({ title: t("pages.news.title"), description: t("pages.news.description") })}
${model.news.length
  ? html`<div class="news-grid">${model.news.map((article) => newsCard(ctx, article))}</div>`
  : emptyState(t("common.empty"))}`,
    };

    const articles = model.news.map((article) => {
      const doc = localizedArticle(ctx, article);
      const cover = article.cover ? asset(article.cover) : null;
      const links = (article.links ?? []).map((link) => ({ label: link.label, href: asset(link.url) }));
      return {
        path: `/news/${article.slug}/`,
        title: doc.title,
        description: doc.summary ?? firstParagraph(doc.body),
        body: html`<article class="article">
  <header class="article-header">
    <p class="news-meta">
      <time datetime="${article.date}">${formatIsoDate(article.date, locale)}</time>
      ${badge(t(`news.category.${article.category}`))}
    </p>
    <h1>${doc.title}</h1>
  </header>
  ${cover ? html`<img class="article-cover" src="${cover}" alt="" />` : ""}
  <div class="prose">${raw(md.block(doc.body))}</div>
  ${links.length
    ? html`<aside class="article-links"><h2>${t("news.links")}</h2>${linkList(links)}</aside>`
    : ""}
  <a class="back-link" href="${linkTo("news")}"><span aria-hidden="true">←</span> ${t("news.back")}</a>
</article>`,
      };
    });

    return [index, ...articles];
  },
};
