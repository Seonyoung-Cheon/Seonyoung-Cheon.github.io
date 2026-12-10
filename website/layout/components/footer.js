import { html } from "../../src/html.js";
import { formatIsoDate } from "../../src/i18n.js";

export function siteFooter(ctx) {
  const { t, l, model, buildDate, locale } = ctx;
  return html`<footer class="site-footer">
  <div class="container footer-inner">
    <p>${t("footer.rights", { year: buildDate.slice(0, 4), name: l(model.profile?.name) })}</p>
    <p>${t("footer.updated", { date: formatIsoDate(buildDate, locale) })}</p>
  </div>
</footer>`;
}
