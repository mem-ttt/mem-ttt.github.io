(() => {
  const section = document.getElementById("citation");
  if (!section) return;
  const entry = section.querySelector("[data-cite-entry]");
  const copy = section.querySelector("[data-cite-copy]");
  const status = section.querySelector("[data-cite-status]");
  const download = section.querySelector("[data-cite-download]");
  const preprint = section.querySelector("[data-cite-arxiv]");

  function arxivRecord(address) {
    if (!address) return null;
    let url;
    try {
      url = new URL(address);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" || url.hostname !== "arxiv.org" || url.port || url.username || url.password) return null;
    const match = url.pathname.match(/^\/abs\/((\d{2})(?:0[1-9]|1[0-2])\.\d{4,5}(?:v[1-9]\d*)?)\/?$/);
    if (!match) return null;
    return {id: match[1], year: "20" + match[2], url: "https://arxiv.org/abs/" + match[1]};
  }

  const record = arxivRecord(window.MEM_TTT_ARXIV_URL);
  if (record) {
    const source = entry.textContent.trimEnd().split("\n")
      .filter(line => !/^\s*(eprint|archivePrefix|primaryClass|url) = /.test(line))
      .join("\n");
    entry.textContent = source
      .replace(/@misc\{ye\d{4}memttt,/, "@misc{ye" + record.year + "memttt,")
      .replace(/year = \{\d{4}\},?\s*\}$/, [
        "year = {" + record.year + "},",
        "  eprint = {" + record.id + "},",
        "  archivePrefix = {arXiv},",
        "  primaryClass = {cs.RO},",
        "  url = {" + record.url + "}",
        "}"
      ].join("\n"));
    preprint.href = record.url;
    preprint.textContent = "arXiv:" + record.id;
    preprint.hidden = false;
    download.href = "data:application/x-bibtex;charset=utf-8," + encodeURIComponent(entry.textContent + "\n");
  } else if (location.protocol === "https:" || location.protocol === "http:") {
    download.href = "assets/mem-ttt.bib";
  }

  copy.hidden = false;
  copy.addEventListener("click", async () => {
    const bib = entry.textContent.trimEnd() + "\n";
    status.textContent = "";
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(bib);
        status.textContent = "BibTeX copied.";
        return;
      }
    } catch {
      // Browsers can deny clipboard access to local files or embedded views.
    }
    const selection = window.getSelection();
    if (!selection) {
      status.textContent = "Use Download .bib to save the citation.";
      return;
    }
    const preview = entry.closest("details");
    const wasOpen = preview.open;
    preview.open = true;
    entry.parentElement.focus({preventScroll: true});
    const range = document.createRange();
    range.selectNodeContents(entry);
    selection.removeAllRanges();
    selection.addRange(range);
    try {
      if (document.execCommand("copy")) {
        selection.removeAllRanges();
        preview.open = wasOpen;
        copy.focus({preventScroll:true});
        status.textContent = "BibTeX copied.";
        return;
      }
    } catch {
      // Keep the visible citation selected for the device's native Copy command.
    }
    status.textContent = "BibTeX selected. Use your device’s Copy command or download the .bib file.";
  });
})();
