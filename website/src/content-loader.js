/**
 * Reads every file under content/ and returns raw records together with
 * their source paths. No sorting or presentation logic lives here.
 */
import fs from "node:fs";
import path from "node:path";
import * as yaml from "js-yaml";
import { CONTENT_DIR, SITE_CONFIG, rel } from "./paths.js";

export class ContentError extends Error {
  constructor(file, message) {
    super(`${file}: ${message}`);
    this.file = file;
  }
}

function readJson(file, errors) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    errors.push(new ContentError(rel(file), `invalid JSON (${err.message})`));
    return undefined;
  }
}

function listFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(ext))
    .map((entry) => path.join(dir, entry.name))
    .sort();
}

function listDirs(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => path.join(dir, entry.name))
    .sort();
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export function parseMarkdownFile(file, errors) {
  const source = fs.readFileSync(file, "utf8");
  const match = source.match(FRONTMATTER);
  if (!match) {
    errors.push(new ContentError(rel(file), "missing YAML frontmatter (--- ... ---)"));
    return undefined;
  }
  try {
    // JSON_SCHEMA keeps dates such as 2026-06-10 as plain strings.
    const meta = yaml.load(match[1], { schema: yaml.JSON_SCHEMA }) ?? {};
    return { meta, body: match[2] };
  } catch (err) {
    errors.push(new ContentError(rel(file), `invalid YAML frontmatter (${err.message})`));
    return undefined;
  }
}

function record(file, data) {
  return { file: rel(file), data };
}

export function loadSiteConfig(errors = []) {
  return record(SITE_CONFIG, readJson(SITE_CONFIG, errors));
}

/** Loaders keyed by top-level content directory (= navigation id). */
export const loaders = {
  home(dir, errors) {
    const load = (name) => {
      const file = path.join(dir, `${name}.json`);
      if (!fs.existsSync(file)) {
        errors.push(new ContentError(rel(file), "required file is missing"));
        return record(file, undefined);
      }
      return record(file, readJson(file, errors));
    };
    const optional = (name, fallback) => {
      const file = path.join(dir, `${name}.json`);
      return record(file, fs.existsSync(file) ? readJson(file, errors) : fallback);
    };
    return {
      profile: load("profile"),
      education: load("education"),
      experience: load("experience"),
      teaching: optional("teaching", { teaching: [] }),
    };
  },

  research(dir, errors) {
    const optional = (name, fallback) => {
      const file = path.join(dir, `${name}.json`);
      return record(file, fs.existsSync(file) ? readJson(file, errors) : fallback);
    };
    return {
      research: optional("research", undefined),
      projects: optional("projects", { projects: [] }),
    };
  },

  publications(dir, errors) {
    // All publication JSON files live directly in content/publications/;
    // subfolders (e.g. pdf/) only hold files referenced from them.
    for (const sub of listDirs(dir)) {
      for (const stray of listFiles(sub, ".json")) {
        errors.push(new ContentError(rel(stray), "publication JSON files must be placed directly in content/publications/"));
      }
    }
    return listFiles(dir, ".json").map((file) => ({
      ...record(file, readJson(file, errors)),
      filename: path.basename(file),
    }));
  },

  awards(dir, errors) {
    return listFiles(dir, ".json").map((file) => ({
      ...record(file, readJson(file, errors)),
      filename: path.basename(file),
    }));
  },

  news(dir, errors) {
    return listDirs(dir).map((articleDir) => {
      const slug = path.basename(articleDir);
      const locales = {};
      for (const file of listFiles(articleDir, ".md")) {
        const locale = path.basename(file, ".md");
        const parsed = parseMarkdownFile(file, errors);
        if (parsed) locales[locale] = { file: rel(file), ...parsed };
      }
      return { slug, dir: rel(articleDir), locales };
    });
  },

  "academic-service"(dir, errors) {
    const file = path.join(dir, "academic-service.json");
    return record(file, fs.existsSync(file) ? readJson(file, errors) : { activities: [] });
  },
};

/**
 * Load all content. Returns { site, content, errors } where content is keyed
 * by directory name and errors lists files that could not be parsed.
 */
export function loadContent() {
  const errors = [];
  const site = loadSiteConfig(errors);
  const content = {};
  for (const dir of listDirs(CONTENT_DIR)) {
    const id = path.basename(dir);
    const loader = loaders[id];
    if (!loader) {
      errors.push(
        new ContentError(rel(dir), `no loader registered for content directory "${id}" (see website/src/content-loader.js)`)
      );
      continue;
    }
    content[id] = loader(dir, errors);
  }
  return { site, content, errors };
}
