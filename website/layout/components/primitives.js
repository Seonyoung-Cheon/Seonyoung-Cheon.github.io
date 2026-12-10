/** Small building blocks reused by every page. */
import { html, raw } from "../../src/html.js";

export function section({ id, title, action, body, className = "" }) {
  return html`<section class="section ${className}"${id ? raw(` id="${id}"`) : ""} aria-labelledby="${id}-title">
  <div class="section-head">
    <h2 id="${id}-title">${title}</h2>
    ${action ? html`<a class="section-action" href="${action.href}">${action.label} <span aria-hidden="true">→</span></a>` : ""}
  </div>
  ${body}
</section>`;
}

export function pageHeader({ title, updated }) {
  return html`<header class="page-header">
  <h1>${title}</h1>
  ${updated ? html`<p class="page-updated">${updated}</p>` : ""}
</header>`;
}

export function badge(label, variant = "") {
  if (!label) return "";
  return html`<span class="badge${variant ? ` badge-${variant}` : ""}">${label}</span>`;
}

export function tagList(tags, label) {
  if (!tags || tags.length === 0) return "";
  return html`<ul class="tag-list"${label ? raw(` aria-label="${label}"`) : ""}>${tags.map((tag) => html`<li>${tag}</li>`)}</ul>`;
}

/** links: [{ label, href, external? }] — empty hrefs are skipped. */
export function linkList(links) {
  const items = links.filter((link) => link.href);
  if (items.length === 0) return "";
  return html`<ul class="link-list">${items.map(
    (link) =>
      html`<li><a href="${link.href}"${link.external === false ? "" : raw(' target="_blank" rel="noopener noreferrer"')}>${link.label}</a></li>`
  )}</ul>`;
}

export function emptyState(message) {
  return html`<p class="empty-state">${message}</p>`;
}

export function prose(rendered) {
  return html`<div class="prose">${raw(rendered)}</div>`;
}

/** Bullet list from pre-rendered inline HTML strings. */
export function bulletList(items) {
  if (!items || items.length === 0) return "";
  return html`<ul class="bullet-list">${items.map((item) => html`<li>${raw(item)}</li>`)}</ul>`;
}

/** Inline "[Paper] [DOI]"-style links; empty hrefs are skipped. */
export function bracketLinks(items) {
  const visible = items.filter((item) => item.href);
  if (visible.length === 0) return "";
  return html`<span class="bracket-links">${visible.map(
    (item) => html`<a href="${item.href}" target="_blank" rel="noopener noreferrer">[${item.label}]</a>`
  )}</span>`;
}
