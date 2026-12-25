/**
 * Notebook template: the site is an open hardcover diary with ruled pages, a ribbon
 * bookmark, and the menu as index tabs on the page edge. Home is the diary's first page.
 * Select with site.json → layout: { "template": "notebook", "theme": "notebook" }.
 */
import { html, raw } from "../../src/html.js";
import { documentHead } from "../components/head.js";
import { flagTabs, noteHead, noteFoot } from "../components/notebook.js";

export function renderDocument(ctx, { currentId, path, title, description, body }) {
  const { t, locale, asset, dev, versions } = ctx;
  return `<!doctype html>
${html`<html lang="${locale}">
<head>
  ${documentHead(ctx, { currentId, path, title, description })}
</head>
<body class="desk" data-page="${currentId}">
  <a class="skip-link" href="#main">${t("a11y.skip_to_content")}</a>
  <div class="notebook">
    ${flagTabs(ctx, { currentId })}
    <div class="paper">
      <div class="ribbon" aria-hidden="true"></div>
      ${noteHead(ctx, { currentId, path })}
      <main id="main" class="note-body" tabindex="-1">
        ${body}
      </main>
      ${noteFoot(ctx)}
    </div>
  </div>
  <script src="${asset(`/assets/js/main.js?v=${versions.js ?? "0"}`)}" defer></script>
  ${dev ? raw('<script src="/__dev/reload.js"></script>') : ""}
</body>
</html>`}
`;
}
