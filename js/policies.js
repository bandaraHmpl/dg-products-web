(() => {
  function renderPolicy() {
    const lang = ["en","si","ta"].includes(document.documentElement.lang) ? document.documentElement.lang : "en";
    document.querySelectorAll("[data-policy-lang]").forEach(el => { el.hidden = el.dataset.policyLang !== lang; });
    const active = document.querySelector('[data-policy-lang="' + lang + '"] h1');
    if (active) document.title = active.textContent + " | DG PRODUCTS";
    const draft = document.getElementById("policy-preview");
    if (draft) draft.hidden = !location.hostname.includes("--");
  }
  document.addEventListener("DOMContentLoaded", renderPolicy);
  window.addEventListener("dg:rerender", renderPolicy);
})();
