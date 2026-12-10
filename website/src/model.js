/**
 * Turns validated raw content into sorted, presentation-ready collections.
 * Pure data shaping: no HTML here.
 */
import { splitTitle } from "./markdown.js";

const ym = (d) => (d ? d.year * 100 + (d.month ?? 0) : 0);
const byDesc = (key) => (a, b) => key(b) - key(a);

export function buildModel({ site, content }) {
  const home = content.home ?? {};
  const profile = home.profile?.data;
  const education = [...(home.education?.data?.education ?? [])].sort(
    (a, b) => ym(b.end ?? { year: 9999 }) - ym(a.end ?? { year: 9999 }) || ym(b.start) - ym(a.start)
  );
  const experience = [...(home.experience?.data?.experience ?? [])].sort(
    (a, b) => ym(b.end ?? { year: 9999 }) - ym(a.end ?? { year: 9999 }) || ym(b.start) - ym(a.start)
  );

  const publications = (content.publications ?? [])
    .map((p) => p.data)
    .sort(
      (a, b) =>
        b.publication.year - a.publication.year ||
        (b.publication.month ?? 0) - (a.publication.month ?? 0) ||
        a.title.en.localeCompare(b.title.en)
    );

  // Awards with a period (e.g. scholarships) are ordered by their end date.
  const awards = (content.awards ?? [])
    .map((a) => a.data)
    .sort(byDesc((a) => ym(a.end ?? a.date)));

  const teaching = [...(home.teaching?.data?.teaching ?? [])].sort((a, b) => b.start_date.localeCompare(a.start_date));

  const defaultLocale = site.data.default_locale;
  const news = (content.news ?? [])
    .filter((article) => article.locales[defaultLocale])
    .map((article) => {
      const base = article.locales[defaultLocale];
      const locales = {};
      for (const [locale, doc] of Object.entries(article.locales)) {
        const { title, rest } = splitTitle(doc.body);
        locales[locale] = { title, body: rest, summary: doc.meta.summary ?? null };
      }
      return { slug: article.slug, ...base.meta, featured: Boolean(base.meta.featured), locales };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const activities = [...(content["academic-service"]?.data?.activities ?? [])].sort(
    (a, b) =>
      b.year - a.year || (b.month ?? 0) - (a.month ?? 0) || (b.start_date ?? "").localeCompare(a.start_date ?? "")
  );

  const research = content.research?.research?.data ?? null;
  // Projects keep the order written in projects.json.
  const projects = content.research?.projects?.data?.projects ?? [];
  const researchUpdated =
    [
      research?.last_updated,
      content.research?.projects?.data?.last_updated,
      ...projects.map((p) => p.last_updated),
    ]
      .filter(Boolean)
      .sort()
      .pop() ?? null;

  return {
    profile,
    education,
    experience,
    teaching,
    research,
    projects,
    researchUpdated,
    publications,
    publicationsById: new Map(publications.map((p) => [p.id, p])),
    awards,
    news,
    activities,
  };
}

/** Whether a page's content is empty (used by `hide_when_empty`). */
export const emptyChecks = {
  research: (m) => !m.research && m.projects.length === 0,
  publications: (m) => m.publications.length === 0,
  awards: (m) => m.awards.length === 0,
  news: (m) => m.news.length === 0,
  "academic-service": (m) => m.activities.length === 0,
};
