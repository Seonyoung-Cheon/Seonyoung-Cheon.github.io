/**
 * Page registry: navigation id → page module.
 * To add a menu, create content/<id>/, a loader, a schema, a page module
 * here, and an entry in website/site.json.
 */
import home from "./home.js";
import research from "./research.js";
import publications from "./publications.js";
import awards from "./awards.js";
import news from "./news.js";
import academicService from "./academic-service.js";

export const pages = Object.fromEntries(
  [home, research, publications, awards, news, academicService].map((page) => [page.id, page])
);
