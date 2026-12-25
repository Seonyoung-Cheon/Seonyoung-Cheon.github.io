import { html } from "../html.js";
import { profileHero } from "../../layout/components/profile.js";
import { section } from "../../layout/components/primitives.js";
import { newsList } from "../../layout/components/news.js";
import { frontPage } from "../../layout/components/notebook.js";

/**
 * Home: introduction (profile, brief education/experience, CV links) and recent news.
 * Publications, awards, and other records live on their own menu pages.
 */
export default {
  id: "home",
  routes(ctx) {
    const { t, l, model, site, hasPage, linkTo } = ctx;
    const news = model.news.slice(0, site.home?.news_limit ?? 3);

    const body = html`
${site.layout?.template === "notebook" ? frontPage(ctx) : profileHero(ctx)}
${hasPage("news") && news.length
  ? section({
      id: "recent-news",
      title: t("home.recent_news"),
      action: { href: linkTo("news"), label: t("home.view_all") },
      body: newsList(ctx, news),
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
