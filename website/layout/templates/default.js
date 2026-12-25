/**
 * Default page template: document shell, header, main, footer.
 * Swap templates via site.json → layout.template.
 */
import { html, raw } from "../../src/html.js";
import { documentHead } from "../components/head.js";
import { siteHeader } from "../components/header.js";
import { siteFooter } from "../components/footer.js";

export function renderDocument(ctx, { currentId, path, title, description, body }) {
  const { t, locale, asset, dev, versions } = ctx;
  return `<!doctype html>
${html`<html lang="${locale}">
<head>
  ${documentHead(ctx, { currentId, path, title, description })}
</head>
<body data-page="${currentId}">
  <a class="skip-link" href="#main">${t("a11y.skip_to_content")}</a>
  ${siteHeader(ctx, { currentId, path })}
  <main id="main" class="container main" tabindex="-1">
    ${body}
  </main>
  ${siteFooter(ctx)}
  <script src="${asset(`/assets/js/main.js?v=${versions.js ?? "0"}`)}" defer></script>
  ${dev ? raw('<script src="/__dev/reload.js"></script>') : ""}
</body>
</html>`}
`;
}
