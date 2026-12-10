/**
 * Content validation shared by `npm run validate:data` and the build.
 * Returns human-readable error and warning messages; never throws on bad data.
 */
import fs from "node:fs";
import path from "node:path";
import Ajv from "ajv";
import { SCHEMAS_DIR, CONTENT_DIR, resolvePublicPath, resolveContentFile } from "../../src/paths.js";
import { collectImagePaths, splitTitle } from "../../src/markdown.js";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PUBLICATION_FILE = /^(\d{4})-([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/;
const AWARD_FILE = /^(\d{4})-([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/;
const NEWS_DIR = /^(\d{4})-([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const DOI = /^10\.\d{4,9}\/\S+$/;
const IMAGES = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"];
const PDF_ONLY = [".pdf"];
const DOCUMENTS = [".pdf", ...IMAGES];

function createAjv() {
  const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
  for (const name of fs.readdirSync(SCHEMAS_DIR).filter((f) => f.endsWith(".schema.json"))) {
    ajv.addSchema(JSON.parse(fs.readFileSync(path.join(SCHEMAS_DIR, name), "utf8")));
  }
  return ajv;
}

function formatAjvError(err) {
  const where = err.instancePath || "(root)";
  if (err.keyword === "additionalProperties") return `${where}: unknown field "${err.params.additionalProperty}"`;
  if (err.keyword === "required") return `${where}: missing required field "${err.params.missingProperty}"`;
  if (err.keyword === "enum") return `${where}: must be one of ${err.params.allowedValues.map((v) => JSON.stringify(v)).join(", ")}`;
  return `${where}: ${err.message}`;
}

function validDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);
const entries = (value) => (isObject(value) ? Object.entries(value) : []);

function ymValue(ym) {
  return ym ? ym.year * 100 + (ym.month ?? 0) : null;
}

export function validateContent({ site, content, errors: loadErrors = [] }) {
  const errors = loadErrors.map((e) => e.message);
  const warnings = [];
  const ajv = createAjv();
  const ids = new Map();
  let missingTranslations = 0;

  const error = (file, msg) => errors.push(`${file}: ${msg}`);
  const warn = (file, msg) => warnings.push(`${file}: ${msg}`);

  function schema(name, file, data) {
    if (data === undefined) return false;
    const validate = ajv.getSchema(`${name}.schema.json`);
    if (!validate(data)) {
      for (const err of validate.errors) error(file, formatAjvError(err));
      return false;
    }
    return true;
  }

  function registerId(file, id) {
    if (typeof id !== "string") return;
    if (ids.has(id)) error(file, `duplicate id "${id}" (also used in ${ids.get(id)})`);
    else ids.set(id, file);
  }

  function checkAsset(file, field, value) {
    if (typeof value !== "string" || value === "") return;
    if (!value.startsWith("/")) {
      error(file, `${field}: asset paths must start with "/" (got "${value}")`);
      return;
    }
    if (!fs.existsSync(resolvePublicPath(value))) {
      error(file, `${field}: referenced file "${value}" does not exist (expected at ${path.relative(process.cwd(), resolvePublicPath(value))})`);
    }
  }

  /**
   * Files referenced relative to a content folder (e.g. pdf/x.pdf). A missing
   * file is only a warning so paths can be filled in before the file is added;
   * the website and CV skip links to files that do not exist.
   */
  function checkContentFile(file, section, field, value, extensions) {
    if (typeof value !== "string" || value === "") return;
    const resolved = resolveContentFile(section, value);
    if (resolved.invalid) return error(file, `${field}: "${value}" must stay inside content/${section}/`);
    const ext = path.extname(value).toLowerCase();
    if (!extensions.includes(ext)) {
      return error(file, `${field}: "${value}" must be one of ${extensions.join(", ")}`);
    }
    if (!resolved.local) return checkAsset(file, field, value);
    if (!fs.existsSync(resolved.file)) {
      warn(file, `${field}: "${value}" not found yet (add it at content/${section}/${value})`);
    }
  }

  function checkLink(file, field, value, { allowDoi = false } = {}) {
    if (value == null || value === "") return;
    if (typeof value !== "string") return error(file, `${field}: must be a string`);
    if (value.startsWith("/")) return checkAsset(file, field, value);
    if (value.startsWith("mailto:")) return;
    if (allowDoi && DOI.test(value)) return;
    try {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    } catch {
      error(file, `${field}: "${value}" is not a valid http(s) URL${allowDoi ? " or DOI" : ""}`);
    }
  }

  function countTranslations(node) {
    if (Array.isArray(node)) return node.forEach(countTranslations);
    if (!node || typeof node !== "object") return;
    const keys = Object.keys(node);
    if (keys.length > 0 && keys.every((k) => k === "en" || k === "ko")) {
      const filled = (v) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" && v.trim() !== "");
      if (filled(node.en) && !filled(node.ko)) missingTranslations += 1;
      return;
    }
    Object.values(node).forEach(countTranslations);
  }

  // ---- site.json -------------------------------------------------------
  const siteData = site.data;
  if (schema("site", site.file, siteData)) {
    if (!siteData.supported_locales.includes(siteData.default_locale)) {
      error(site.file, `default_locale "${siteData.default_locale}" is not in supported_locales`);
    }
    const orders = new Map();
    const navIds = new Set();
    for (const item of siteData.navigation) {
      if (navIds.has(item.id)) error(site.file, `navigation id "${item.id}" is listed twice`);
      navIds.add(item.id);
      if (orders.has(item.order)) error(site.file, `navigation "${item.id}" and "${orders.get(item.order)}" share order ${item.order}`);
      orders.set(item.order, item.id);
      if (!fs.existsSync(path.join(CONTENT_DIR, item.id))) {
        error(site.file, `navigation id "${item.id}" has no matching directory content/${item.id}/`);
      }
      if (["education", "experience"].includes(item.id)) {
        error(site.file, `"${item.id}" is part of Home and must not be a navigation item`);
      }
    }
    for (const dir of Object.keys(content)) {
      if (!navIds.has(dir)) warn(site.file, `content/${dir}/ has no navigation entry and will not be published`);
    }
    if (siteData.cv?.enabled) {
      for (const [locale, file] of Object.entries(siteData.cv.files ?? {})) {
        if (!fs.existsSync(resolvePublicPath(file))) {
          warn(site.file, `CV for "${locale}" (${file}) has not been generated yet; run npm run cv:${locale}`);
        }
      }
    }
  }

  // ---- home -----------------------------------------------------------
  const home = content.home;
  if (!home) {
    errors.push("content/home/: directory is required");
  } else {
    const { profile, education, experience, teaching } = home;
    if (schema("profile", profile.file, profile.data)) {
      registerId(profile.file, profile.data.id);
      checkAsset(profile.file, "image", profile.data.image);
      for (const [key, value] of Object.entries(profile.data.links ?? {})) checkLink(profile.file, `links.${key}`, value);
      countTranslations(profile.data);
    }
    if (schema("education", education.file, education.data)) {
      education.data.education.forEach((item, i) => {
        registerId(education.file, item.id);
        if (item.start && item.end && ymValue(item.end) < ymValue(item.start)) {
          error(education.file, `/education/${i}: end date is before start date`);
        }
        if (item.status === "completed" && !item.end) {
          error(education.file, `/education/${i}: completed degrees need an "end" date`);
        }
      });
      countTranslations(education.data);
    }
    if (schema("experience", experience.file, experience.data)) {
      experience.data.experience.forEach((item, i) => {
        registerId(experience.file, item.id);
        if (item.end && ymValue(item.end) < ymValue(item.start)) {
          error(experience.file, `/experience/${i}: end date is before start date`);
        }
      });
      countTranslations(experience.data);
    }
    if (teaching && schema("teaching", teaching.file, teaching.data)) {
      teaching.data.teaching.forEach((item, i) => {
        registerId(teaching.file, item.id);
        for (const key of ["start_date", "end_date"]) {
          if (item[key] && !validDate(item[key])) error(teaching.file, `/teaching/${i}/${key}: "${item[key]}" is not a real date`);
        }
        if (item.end_date && item.end_date < item.start_date) error(teaching.file, `/teaching/${i}: end_date is before start_date`);
      });
      countTranslations(teaching.data);
    }
  }

  // ---- publications ----------------------------------------------------
  const publicationIds = new Set();
  for (const pub of content.publications ?? []) {
    const nameMatch = pub.filename.match(PUBLICATION_FILE);
    if (!nameMatch) {
      error(pub.file, "filename must follow {year}-{venue}-{paper-alias}.json in lowercase with hyphens");
    }
    if (!isObject(pub.data)) continue;
    schema("publication", pub.file, pub.data);
    const data = pub.data;
    registerId(pub.file, data.id);
    if (typeof data.id === "string") publicationIds.add(data.id);
    const year = data.publication?.year;
    if (nameMatch && Number.isInteger(year)) {
      if (Number(nameMatch[1]) !== year) {
        error(pub.file, `filename year ${nameMatch[1]} does not match publication.year ${year}`);
      }
      if (typeof data.venue?.name === "string") {
        const venueSlug = data.venue.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        if (!nameMatch[2].startsWith(`${venueSlug}-`)) {
          warn(pub.file, `filename should start with "${year}-${venueSlug}-" to match venue "${data.venue.name}"`);
        }
      }
    }
    for (const [key, value] of entries(data.links)) {
      checkLink(pub.file, `links.${key}`, value, { allowDoi: key === "doi" });
    }
    checkContentFile(pub.file, "publications", "assets.pdf", data.assets?.pdf, PDF_ONLY);
    checkContentFile(pub.file, "publications", "assets.thumbnail", data.assets?.thumbnail, IMAGES);
    checkContentFile(pub.file, "publications", "assets.presentation", data.assets?.presentation, DOCUMENTS);
    countTranslations(data);
  }

  // ---- awards ----------------------------------------------------------
  for (const award of content.awards ?? []) {
    const nameMatch = award.filename.match(AWARD_FILE);
    if (!nameMatch) error(award.file, "filename must follow {year}-{award-alias}.json in lowercase with hyphens");
    if (!isObject(award.data)) continue;
    schema("award", award.file, award.data);
    registerId(award.file, award.data.id);
    const year = award.data.date?.year;
    if (nameMatch && Number.isInteger(year) && Number(nameMatch[1]) !== year) {
      error(award.file, `filename year ${nameMatch[1]} does not match date.year ${year}`);
    }
    if (award.data.end && award.data.date && ymValue(award.data.end) < ymValue(award.data.date)) {
      error(award.file, "end date is before date");
    }
    for (const [key, value] of entries(award.data.links)) checkLink(award.file, `links.${key}`, value);
    checkContentFile(award.file, "awards", "assets.certificate", award.data.assets?.certificate, DOCUMENTS);
    (Array.isArray(award.data.assets?.photos) ? award.data.assets.photos : []).forEach((photo, i) =>
      checkContentFile(award.file, "awards", `assets.photos[${i}]`, photo, IMAGES)
    );
    countTranslations(award.data);
  }

  const today = new Date().toISOString().slice(0, 10);
  function checkUpdated(file, field, value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    if (!validDate(value)) error(file, `${field}: "${value}" is not a real date`);
    else if (value > today) warn(file, `${field}: "${value}" is in the future`);
  }

  // ---- research --------------------------------------------------------
  const researchDir = content.research;
  const research = researchDir?.research;
  if (research && research.data !== undefined && schema("research", research.file, research.data)) {
    checkUpdated(research.file, "last_updated", research.data.last_updated);
    research.data.interests.forEach((item) => registerId(research.file, item.id));
    (research.data.topics ?? []).forEach((topic, i) => {
      registerId(research.file, topic.id);
      checkAsset(research.file, `/topics/${i}/image`, topic.image);
      for (const ref of topic.related_publications ?? []) {
        if (!publicationIds.has(ref)) error(research.file, `/topics/${i}: related publication "${ref}" does not exist`);
      }
    });
    countTranslations(research.data);
  }
  const projects = researchDir?.projects;
  if (projects && schema("projects", projects.file, projects.data)) {
    checkUpdated(projects.file, "last_updated", projects.data.last_updated);
    projects.data.projects.forEach((project, i) => {
      registerId(projects.file, project.id);
      checkUpdated(projects.file, `/projects/${i}/last_updated`, project.last_updated);
      if (project.end && ymValue(project.end) < ymValue(project.start)) {
        error(projects.file, `/projects/${i}: end date is before start date`);
      }
      checkAsset(projects.file, `/projects/${i}/image`, project.image);
      for (const [key, value] of entries(project.links)) checkLink(projects.file, `/projects/${i}/links/${key}`, value);
      for (const ref of project.related_publications ?? []) {
        if (!publicationIds.has(ref)) error(projects.file, `/projects/${i}: related publication "${ref}" does not exist`);
      }
    });
    countTranslations(projects.data);
  }

  // ---- academic service --------------------------------------------------
  const service = content["academic-service"];
  if (service && schema("academic-service", service.file, service.data)) {
    service.data.activities.forEach((item, i) => {
      registerId(service.file, item.id);
      for (const key of ["start_date", "end_date"]) {
        if (item[key] && !validDate(item[key])) error(service.file, `/activities/${i}/${key}: "${item[key]}" is not a real date`);
      }
      if (item.start_date && item.end_date && item.end_date < item.start_date) {
        error(service.file, `/activities/${i}: end_date is before start_date`);
      }
      checkLink(service.file, `/activities/${i}/url`, item.url);
    });
    countTranslations(service.data);
  }

  // ---- news --------------------------------------------------------------
  const locales = siteData?.supported_locales ?? ["en"];
  const defaultLocale = siteData?.default_locale ?? "en";
  for (const article of content.news ?? []) {
    const dirMatch = article.slug.match(NEWS_DIR);
    if (!dirMatch) error(article.dir, "news directory must be named {year}-{alias} in lowercase with hyphens");
    const present = Object.keys(article.locales);
    for (const locale of present) {
      if (!locales.includes(locale)) error(`${article.dir}/${locale}.md`, `"${locale}" is not a supported locale (${locales.join(", ")})`);
    }
    if (!article.locales[defaultLocale]) {
      error(article.dir, `${defaultLocale}.md is required`);
      continue;
    }
    for (const locale of locales) {
      if (!article.locales[locale]) warn(article.dir, `${locale}.md is missing; the ${defaultLocale} version will be shown`);
    }
    const base = article.locales[defaultLocale];
    for (const [locale, doc] of Object.entries(article.locales)) {
      if (!isObject(doc.meta)) {
        error(doc.file, "frontmatter must be a YAML mapping");
        continue;
      }
      schema("news", doc.file, doc.meta);
      if (typeof doc.meta.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(doc.meta.date) && !validDate(doc.meta.date)) {
        error(doc.file, `date "${doc.meta.date}" is not a real date`);
      }
      if (!splitTitle(doc.body).title) error(doc.file, "body must start with a level-1 heading (# Title)");
      checkAsset(doc.file, "cover", doc.meta.cover);
      for (const [i, link] of (Array.isArray(doc.meta.links) ? doc.meta.links : []).entries()) {
        checkLink(doc.file, `links[${i}].url`, link?.url);
      }
      for (const image of collectImagePaths(doc.body)) {
        if (image.startsWith("/")) checkAsset(doc.file, "image", image);
        else if (!/^https?:\/\//.test(image)) error(doc.file, `image "${image}" must be an absolute URL or a path under /assets/`);
      }
      if (locale === defaultLocale) {
        registerId(doc.file, doc.meta.id);
        if (dirMatch && typeof doc.meta.date === "string" && Number(dirMatch[1]) !== Number(doc.meta.date.slice(0, 4))) {
          warn(doc.file, `directory year ${dirMatch[1]} differs from date ${doc.meta.date}`);
        }
      } else if (isObject(base.meta)) {
        for (const key of ["id", "date", "category", "featured", "cover"]) {
          if (JSON.stringify(doc.meta[key]) !== JSON.stringify(base.meta[key])) {
            error(doc.file, `metadata "${key}" must match ${defaultLocale}.md (${JSON.stringify(base.meta[key])})`);
          }
        }
      }
    }
  }

  if (missingTranslations > 0) {
    warnings.push(`${missingTranslations} localized field(s) have no Korean text; English will be shown instead.`);
  }

  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}
