/* Progressive enhancements: mobile navigation and list filters. */
(() => {
  // Mobile navigation ------------------------------------------------------
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  if (toggle && nav) {
    const setOpen = (open) => {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
    };
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  // Font picker (notebook template) ----------------------------------------
  const fontPicker = document.querySelector("[data-font-picker]");
  if (fontPicker && window.applyFont) {
    fontPicker.closest("[data-font-picker-wrap]").hidden = false;
    fontPicker.value = document.documentElement.dataset.font || fontPicker.value;
    fontPicker.addEventListener("change", () => window.applyFont(fontPicker.value, true));
  }

  // Year / scope filters ---------------------------------------------------
  document.querySelectorAll("[data-filter-root]").forEach((root) => {
    const controls = root.querySelector("[data-filter-controls]");
    const yearSelect = root.querySelector('select[data-filter="year"]');
    const scopeButtons = [...root.querySelectorAll('button[data-filter="scope"]')];
    const items = [...root.querySelectorAll("[data-filter-item]")];
    const groups = [...root.querySelectorAll("[data-filter-group]")];
    const empty = root.querySelector("[data-filter-empty]");
    if (!controls || (!yearSelect && scopeButtons.length === 0)) return;

    const params = new URLSearchParams(window.location.search);
    const state = { year: params.get("year") ?? "", scope: params.get("scope") ?? "" };

    const apply = (updateUrl) => {
      if (yearSelect) {
        if (![...yearSelect.options].some((o) => o.value === state.year)) state.year = "";
        yearSelect.value = state.year;
      }
      if (!scopeButtons.some((b) => b.dataset.value === state.scope)) state.scope = "";
      scopeButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === state.scope)));

      let visible = 0;
      items.forEach((item) => {
        const show =
          (!state.year || item.dataset.year === state.year) && (!state.scope || item.dataset.scope === state.scope);
        item.hidden = !show;
        if (show) visible += 1;
      });
      groups.forEach((group) => {
        group.hidden = !group.querySelector("[data-filter-item]:not([hidden])");
      });
      if (empty) empty.hidden = visible > 0;

      if (updateUrl) {
        const url = new URL(window.location.href);
        ["year", "scope"].forEach((key) => (state[key] ? url.searchParams.set(key, state[key]) : url.searchParams.delete(key)));
        window.history.replaceState(null, "", url);
      }
    };

    yearSelect?.addEventListener("change", () => {
      state.year = yearSelect.value;
      apply(true);
    });
    scopeButtons.forEach((button) =>
      button.addEventListener("click", () => {
        state.scope = button.dataset.value;
        apply(true);
      })
    );

    controls.hidden = false;
    apply(false);
  });
})();
