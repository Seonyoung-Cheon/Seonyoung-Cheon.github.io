import { html, raw } from "../../src/html.js";

/**
 * Generic dated list used for education, experience, and academic service.
 * items: [{ id, when, title, subtitle, meta, description (HTML), badges }]
 */
export function timeline(items, { className = "" } = {}) {
  return html`<ol class="timeline ${className}">${items.map(
    (item) => html`<li class="timeline-item"${item.id ? raw(` id="${item.id}"`) : ""}>
  <div class="timeline-when">${item.when}</div>
  <div class="timeline-body">
    <h3 class="timeline-title">${item.title}</h3>
    ${item.subtitle ? html`<p class="timeline-subtitle">${item.subtitle}</p>` : ""}
    ${item.meta ? html`<p class="timeline-meta">${item.meta}</p>` : ""}
    ${item.badges ?? ""}
    ${item.description ? html`<div class="timeline-description prose">${raw(item.description)}</div>` : ""}
  </div>
</li>`
  )}</ol>`;
}
