# Academic Homepage

A data-driven, bilingual (English / 한국어) academic homepage and CV generator.
All academic information lives in `content/` as JSON or Markdown. The website
(`website/`) and the LaTeX CV (`cv/`) are both generated from it, so they
always show the same records. See [AGENTS.md](AGENTS.md) for the full specification.

## Quick start

```bash
npm install
npm run dev            # http://localhost:4000 (rebuilds and reloads on every change)
npm run build          # static site → website/dist/
npm run validate:data  # check every content file
npm run cv:all         # CV PDFs → website/public/cv/ (also: cv:en, cv:ko, cv:tex)
```

Requirements: Node.js 20+, Python 3.9+, and XeLaTeX **or** [Tectonic](https://tectonic-typesetting.github.io)
for CV PDFs. `npm run cv:tex` writes only the `.tex` files and does not need a TeX engine.

## Layout

```text
content/                     ← edit this; each top-level folder = one menu
├── home/                    profile.json, education.json, experience.json, teaching.json
├── research/                research.json, projects.json (shown in listed order)
├── publications/            {year}-{venue}-{alias}.json (type: journal | conference)
│   └── pdf/                 paper PDFs → served at /publications/pdf/…
├── awards/                  {year}-{alias}.json
│   └── attachments/         certificates (PDF/image) and photos → /awards/attachments/…
├── news/                    {year}-{alias}/en.md + ko.md
└── academic-service/        academic-service.json
website/
├── site.json                navigation (labels, order, visibility), locales, CV links
├── src/                     loader, model, i18n, pages, build
│   ├── pages/               one module per menu
│   └── locales/             UI strings (en.json, ko.json)
├── layout/
│   ├── templates/           page frames: notebook (active) and default; each .js + .css
│   ├── components/          reusable blocks (publication, award, timeline, …)
│   └── themes/              colors, fonts, spacing (notebook.css, default.css)
│                            switch with site.json → layout: {template, theme}
│                            fonts.json: free (OFL) font presets → layout.font; preview with ?font=<id>
├── schemas/                 JSON Schemas for every content type
├── scripts/                 validate.js, dev-server.js
├── assets/                  images → served at /assets/…
└── public/                  copied to site root (CV PDFs at /cv/…)
cv/
├── templates/cv.tex         LaTeX template (RenderCV style, from seonyoung_full_cv) with @@PLACEHOLDER@@ markers
├── scripts/generate_cv.py   content → .tex → PDF
└── generated/               intermediate .tex files
```

## Editing content

| Task | What to do |
|---|---|
| Profile / bio | `content/home/profile.json` (`biography` supports Markdown) |
| Add a publication | New file `content/publications/{year}-{venue}-{alias}.json` with `"type": "journal"` or `"conference"` |
| Attach a paper PDF | Put it in `content/publications/pdf/` and set `"assets": { "pdf": "pdf/<file>.pdf" }` |
| Add an award | New file `content/awards/{year}-{alias}.json` |
| Attach a certificate / photos | Put files in `content/awards/attachments/` and set `"assets": { "certificate": "attachments/…", "photos": ["attachments/…png"] }` |
| Add news | New folder `content/news/{year}-{alias}/` with `en.md` and `ko.md`; images in `website/assets/news/` |
| Add academic service | Append to `content/academic-service/academic-service.json` |
| Add a project | Append to `content/research/projects.json` (`category`: `research` or `additional`) |
| Research update date | Set `"last_updated": "YYYY-MM-DD"` in `research.json` / `projects.json` (or on a single project); the Research page shows the newest one |
| Add teaching | Append to `content/home/teaching.json` |
| Hide something from the CV | Set `"cv": { "include": false }` on the record |
| Feature on Home | Publications: `"cv": { "featured": true }`; awards: `"featured": true`; news: `featured: true` |
| Change menus | Edit `website/site.json` → `navigation` (`enabled`, `order`, `label`) |

Text fields that differ by language are objects such as `{ "en": "...", "ko": "..." }`.
An empty or missing Korean value falls back to English.

File paths inside JSON (`pdf/…`, `attachments/…`) are relative to the folder of that JSON file.
A path whose file has not been added yet is reported as a warning, and the website simply omits that link.
Only files referenced from JSON are published; other files in `content/` (e.g. a certificate showing a
student ID) stay off the website. To also keep such a file out of the public repository, list it in `.gitignore`.

After editing, run `npm run validate:data`. It reports schema errors, duplicate IDs,
filename convention issues, broken links, and missing images with the file name.

## URLs

English pages are at `/`, `/research/`, `/publications/`, …; Korean pages are at
`/ko/`, `/ko/research/`, …. The language switcher keeps the current page.

## CV

`generate_cv.py` reads the same JSON files and fills `cv/templates/cv.tex`, which keeps the
layout of the original `seonyoung_full_cv/main.tex` (RenderCV style: `twocolentry`,
`onecolentry`, `highlights`). Section order is the order of the placeholders in the template:

| Placeholder | Source |
|---|---|
| `@@CONTACT@@` | `home/profile.json` (`affiliation`, `location`, `cv.email`, `cv.links`) |
| `@@EDUCATION@@` | `home/education.json` (`gpa`, `coursework`, `highlights`) |
| `@@EXPERIENCE@@` | `home/experience.json` (`advisor` or `location`, `highlights`) |
| `@@RESEARCH_PROJECTS@@` / `@@ADDITIONAL_PROJECTS@@` | `research/projects.json` (`category`, `role`, `lead`, `highlights`) |
| `@@PUBLICATIONS@@` | `publications/*.json` (`metrics.acceptance`, `metrics.impact`) |
| `@@AWARDS@@` | `awards/*.json` (organization + description on the second line) |
| `@@ACTIVITIES@@` | `academic-service/academic-service.json`, grouped by `scope` + `category` |
| `@@TEACHING@@` | `home/teaching.json`, grouped by `role` |

The English CV uses XCharter (the OpenType Charter) under XeLaTeX/Tectonic, and the original
`charter` package under pdfLaTeX. The Korean CV adds `xetexko` with an installed Korean font.

Commit the generated PDFs in `website/public/cv/`. The deploy workflow does not run LaTeX.

## Deployment (GitHub Pages)

`.github/workflows/deploy.yml` validates, builds, and publishes `website/dist/` on every push to `main`.
In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.
If the site is served from a sub-path (e.g. `https://user.github.io/homepage/`), set
`base_path` in `website/site.json` to `"/homepage/"`.
