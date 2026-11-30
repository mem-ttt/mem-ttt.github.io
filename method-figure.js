(() => {
  document.querySelectorAll("[data-panel]").forEach(panel => {
    const buttons = [...panel.querySelectorAll("[data-panel-view]")];
    const plates = [...panel.querySelectorAll("[data-plate]")];
    const disclosure = panel.closest("details");
    function loadOpenPlate() {
      if (disclosure.open) panel.querySelector("[data-plate]:not([hidden]) img").loading = "eager";
    }
    function select(index) {
      buttons.forEach((button, i) => {
        button.setAttribute("aria-pressed", String(index === i));
        plates[i].hidden = index !== i;
      });
      loadOpenPlate();
    }
    disclosure.addEventListener("toggle",loadOpenPlate);
    panel.querySelector(".mf-tabs").hidden = false;
    select(0);
    buttons.forEach((button, i) => {
      button.addEventListener("click", () => select(i));
      button.addEventListener("keydown", event => {
        const next = {
          ArrowLeft: (i + buttons.length - 1) % buttons.length,
          ArrowRight: (i + 1) % buttons.length,
          Home: 0,
          End: buttons.length - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next);
        buttons[next].focus();
      });
    });
  });
  function openDetailLink() {
    const target = document.getElementById(location.hash.slice(1));
    const detail = target?.closest("details.mf-part");
    if (!detail) return;
    detail.open = true;
    const plate = target.closest("[data-plate]");
    const button = target.closest("[data-panel-view]") ||
      (plate && detail.querySelector('[data-panel-view="'+plate.dataset.plate+'"]'));
    if (button) button.click();
    target.scrollIntoView({block:"start",behavior:"instant"});
  }
  addEventListener("hashchange",openDetailLink);
  openDetailLink();

  // Local-file browsers open a neighbouring PDF on an ordinary download link.
  // Load its offline representation only for that preview, retaining a native
  // link to the original PDF as the fallback and for all hosted pages.
  if (location.protocol === "file:") {
    const pdf = document.querySelector("[data-figure-download]");
    const offline = document.createElement("script");
    offline.src = "assets/architecture-figure/offline-pdf.js";
    const ready = new Promise(resolve => {
      offline.onload = () => resolve(true);
      offline.onerror = () => resolve(false);
    });
    document.head.append(offline);
    pdf.addEventListener("click", async event => {
      if (pdf.protocol === "data:" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (await ready) pdf.click();
      else location.assign(pdf.href);
    });
  }

  const dialog = document.querySelector(".mf-dialog");
  if (!dialog?.showModal) return;
  const title = dialog.querySelector("#mf-zoom-title");
  const image = dialog.querySelector("[data-viewer-image]");
  const view = dialog.querySelector(".mf-zoom-view");
  const output = dialog.querySelector("[data-scale-label]");
  const down = dialog.querySelector('[data-scale="down"]');
  const up = dialog.querySelector('[data-scale="up"]');
  const fit = dialog.querySelector('[data-scale="fit"]');
  let factor = 1;
  let sourceWidth = 1;
  let sourceHeight = 1;
  let opener;

  function scale(next, keepCenter = true) {
    const oldWidth = image.clientWidth || 1;
    const oldHeight = image.clientHeight || 1;
    const centerX = (view.scrollLeft + view.clientWidth / 2) / oldWidth;
    const centerY = (view.scrollTop + view.clientHeight / 2) / oldHeight;
    factor = Math.max(1, Math.min(5, next));
    const areaWidth = view.clientWidth;
    const areaHeight = view.clientHeight;
    const fitWidth = Math.min(areaWidth, areaHeight * sourceWidth / sourceHeight);
    image.style.width = Math.max(1, Math.floor(fitWidth * factor)) + "px";
    if (keepCenter) {
      view.scrollLeft = centerX * image.clientWidth - areaWidth / 2;
      view.scrollTop = centerY * image.clientHeight - areaHeight / 2;
    } else {
      view.scrollTo(0, 0);
    }
    down.disabled = factor <= 1;
    up.disabled = factor >= 5;
    output.value = Math.round(factor * 100) + "%";
  }
  document.querySelectorAll("[data-zoom-name]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
      event.preventDefault();
      const source = link.closest("figure").querySelector("img");
      opener = link;
      title.textContent = link.dataset.zoomName;
      sourceWidth = Number(source.getAttribute("width"));
      sourceHeight = Number(source.getAttribute("height"));
      image.src = link.href;
      image.alt = source.alt;
      opener.focus({preventScroll:true});
      dialog.showModal();
      const fitted = Math.min(view.clientWidth, view.clientHeight * sourceWidth / sourceHeight);
      const readable = Math.min(1100, sourceWidth / 2);
      scale(Math.max(1.35, readable / fitted), false);
    });
  });
  down.addEventListener("click", () => scale(factor / 1.4));
  up.addEventListener("click", () => scale(factor * 1.4));
  fit.addEventListener("click", () => scale(1, false));
  dialog.addEventListener("close", () => opener?.focus({preventScroll:true}));
  addEventListener("resize", () => { if (dialog.open) scale(factor); });
})();
