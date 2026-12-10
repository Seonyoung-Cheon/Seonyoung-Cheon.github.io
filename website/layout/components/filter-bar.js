import { html } from "../../src/html.js";

/**
 * Year / scope filter controls. Hidden until main.js enhances them, so the
 * full list remains usable without JavaScript.
 */
export function filterBar(ctx, { years, scopes }) {
  const { t } = ctx;
  return html`<div class="filter-bar" data-filter-controls hidden>
  ${years.length > 1
    ? html`<label class="filter-field">
    <span>${t("filters.year")}</span>
    <select data-filter="year">
      <option value="">${t("filters.all_years")}</option>
      ${years.map((year) => html`<option value="${year}">${year}</option>`)}
    </select>
  </label>`
    : ""}
  ${scopes.length > 1
    ? html`<div class="filter-field" role="group" aria-label="${t("filters.scope")}">
    <span>${t("filters.scope")}</span>
    <div class="segmented">
      <button type="button" data-filter="scope" data-value="" aria-pressed="true">${t("filters.all")}</button>
      ${scopes.map(
        (scope) => html`<button type="button" data-filter="scope" data-value="${scope}" aria-pressed="false">${t(`scope.${scope}`)}</button>`
      )}
    </div>
  </div>`
    : ""}
</div>
<p class="empty-state" data-filter-empty hidden>${t("filters.no_results")}</p>`;
}
