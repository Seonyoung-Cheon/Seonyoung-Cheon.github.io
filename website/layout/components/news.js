import { html } from "../../src/html.js";
import { badge } from "./primitives.js";
import { formatIsoDate } from "../../src/i18n.js";
import { firstParagraph } from "../../src/markdown.js";

export function localizedArticle(ctx, article) {
  return article.locales[ctx.locale] ?? article.locales[ctx.defaultLocale];
}

export function newsUrl(ctx, article) {
  return ctx.pageUrl(`/news/${article.slug}/`);
}

export function newsCard(ctx, article, { showCover = true } = {}) {
  const { t, asset, locale } = ctx;
  const doc = localizedArticle(ctx, article);
  const summary = doc.summary ?? firstParagraph(doc.body);
  const cover = showCover && article.cover ? asset(article.cover) : null;
  return html`<article class="news-card${cover ? " has-cover" : ""}${article.featured ? " is-featured" : ""}">
  ${cover ? html`<img class="news-cover" src="${cover}" alt="" loading="lazy" />` : ""}
  <div class="news-card-body">
    <p class="news-meta">
      <time datetime="${article.date}">${formatIsoDate(article.date, locale)}</time>
      ${badge(t(`news.category.${article.category}`))}
      ${article.featured ? badge(t("common.featured"), "featured") : ""}
    </p>
    <h3 class="news-title"><a href="${newsUrl(ctx, article)}">${doc.title}</a></h3>
    ${summary ? html`<p class="news-summary">${summary}</p>` : ""}
  </div>
</article>`;
}

/** Compact one-line list used on the Home page. */
export function newsList(ctx, articles) {
  const { locale } = ctx;
  return html`<ul class="news-list">${articles.map((article) => {
    const doc = localizedArticle(ctx, article);
    return html`<li${article.featured ? html` class="is-featured"` : ""}>
  <time datetime="${article.date}">${formatIsoDate(article.date, locale)}</time>
  <a href="${newsUrl(ctx, article)}">${doc.title}</a>
</li>`;
  })}</ul>`;
}
