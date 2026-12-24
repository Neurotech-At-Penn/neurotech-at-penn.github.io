/* Glossary page: search as you type, letter jumps, and a highlight on the term a link points to */
(function () {
  "use strict";
  const { $, $$, onready } = window.Primer;
  onready(() => {
    const items = $$(".g-item"), box = $(".g-tools input"), none = $(".g-none"), letters = $$(".g-letters a");
    const filter = () => { const q = box.value.trim().toLowerCase().split(/\s+/).filter(Boolean); let n = 0; items.forEach((it) => { const ok = q.every((w) => it.dataset.search.includes(w)); it.hidden = !ok; n += ok; }); none.hidden = n > 0; letters.forEach((a) => a.classList.toggle("off", !items.some((it) => !it.hidden && it.dataset.l === a.dataset.letter))); };
    box.addEventListener("input", filter);
    const go = (el) => { if (!el) return; items.forEach((i) => i.classList.toggle("is-on", i === el)); el.scrollIntoView({ block: "center" }); };
    letters.forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); const el = items.find((i) => !i.hidden && i.dataset.l === a.dataset.letter); if (el) { el.scrollIntoView({ block: "start" }); } }));
    const fromHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id) { box.value = ""; filter(); go(document.getElementById(id)); } }; window.addEventListener("hashchange", fromHash); fromHash();
  });
})();
