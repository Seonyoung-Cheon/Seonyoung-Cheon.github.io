/** Shared <head> contents for all page templates. */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { html, raw } from "../../src/html.js";

const FONTS = JSON.parse(fs.readFileSync(fileURLToPath(new URL("../themes/fonts.json", import.meta.url)), "utf8"));
const NAME_FONT = "https://fonts.googleapis.com/css2?family=Tinos:ital@1&display=swap";

function fontVars(preset) {
  return `--font-sans:${preset.sans};--font-size-adjust:${preset.size_adjust ?? "none"};`;
}

export function documentHead(ctx, { currentId, path, title, description }) {
  const { l, locales, asset, pageUrl, model, site, versions } = ctx;
  const name = l(model.profile?.name);
  const fullTitle = title && currentId !== "home" ? `${title} | ${name}` : name;
  const absolute = (href) => (site.site_url ? site.site_url.replace(/\/+$/, "") + href : href);
  const fontId = FONTS.presets[site.layout?.font] ? site.layout.font : FONTS.default;
  const font = FONTS.presets[fontId];
  // ?font=<id> previews another preset (remembered in localStorage; ?font=reset clears it).
  const fontScript = `(function(){var P=${JSON.stringify(
    Object.fromEntries(Object.entries(FONTS.presets).map(([id, p]) => [id, { s: p.stylesheet, v: fontVars(p) }]))
  )};var q=new URLSearchParams(location.search).get("font");try{if(q==="reset"){localStorage.removeItem("font");}else if(q&&P[q]){localStorage.setItem("font",q);}var id=localStorage.getItem("font");}catch(e){var id=q;}if(id&&P[id]){document.getElementById("font-css").href=P[id].s;document.documentElement.style.cssText+=P[id].v;document.documentElement.dataset.font=id;}})();`;
  return html`<meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${fullTitle}</title>
  <meta name="description" content="${description ?? ""}" />
  <meta property="og:title" content="${fullTitle}" />
  <meta property="og:description" content="${description ?? ""}" />
  <meta property="og:type" content="website" />
  ${locales.map((target) => html`<link rel="alternate" hreflang="${target}" href="${absolute(pageUrl(path, target))}" />`)}
  <link rel="alternate" hreflang="x-default" href="${absolute(pageUrl(path, ctx.defaultLocale))}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link id="font-css" rel="stylesheet" href="${font.stylesheet}" />
  <link rel="stylesheet" href="${NAME_FONT}" />
  <link rel="stylesheet" href="${asset(`/assets/css/site.css?v=${versions.css ?? "0"}`)}" />
  <style>${raw(`:root{${fontVars(font)}}`)}</style>
  <script>document.documentElement.classList.add("js");${raw(fontScript)}</script>`;
}
