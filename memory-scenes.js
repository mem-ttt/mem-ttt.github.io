// The scroll reader selects a chapter. Each chapter has its own clock, so the
// speed of a wheel gesture never changes the speed of a write or a recall.
(() => {
  const board = document.querySelector(".method-cinema");
  if (!board) return;
  const svg = board.querySelector(".memory-scene");
  const panel = board.querySelector("#method-panel");
  const tabs = [...board.querySelectorAll("[data-scene]")];
  const film = document.getElementById("film-player");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-width:680px) and (orientation:portrait)");
  const chapters = {
    write: [10700, "Four observations update the same 64 measured weights. Each write reduces loss on its own observation."],
    occlusion: [12800, "The early color cue leaves the four-write window. A Long summary retains it until the block is revealed."],
    hierarchy: [11100, "Four Short-4 summaries form a Long-16. Four Long-16 summaries form a Long-64, preserving the same 16 spatial positions."],
    recall: [11030, "A timestamp queries visual and action memories. Two training decoders reconstruct the earlier observation features and executed action chunk."]
  };
  let selected = "write";
  let draw;
  let elapsed = 0;
  let previousTime = null;
  let frame = 0;
  let visible = false;

  function el(tag, attrs = {}, parent = svg) {
    const node = document.createElementNS(svg.namespaceURI, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }
  function label(x, y, text, attrs = {}, parent = svg) {
    const node = el("text", {x, y, "text-anchor":"middle", ...attrs}, parent);
    node.textContent = text;
    return node;
  }
  function photo(x, y, width, height, src, parent = svg) {
    return el("image", {x, y, width, height, href:src, preserveAspectRatio:"xMidYMid slice", style:"clip-path:inset(0 round 4px)"}, parent);
  }
  function paint() {
    const progress = reduced.matches ? 1 : Math.min(1,elapsed/chapters[selected][0]);
    draw(progress);
    board.style.setProperty("--scene-progress",progress);
  }
  function stopClock() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = null;
  }
  function tick(now) {
    frame = 0;
    if (previousTime !== null) elapsed += now - previousTime;
    previousTime = now;
    paint();
    if (elapsed < chapters[selected][0]) frame = requestAnimationFrame(tick);
  }
  function syncClock() {
    if (!visible || document.hidden || !film.paused || reduced.matches) stopClock();
    else if (!frame && elapsed < chapters[selected][0]) frame = requestAnimationFrame(tick);
  }
  function compose() {
    svg.replaceChildren();
    svg.setAttribute("viewBox", compact.matches ? "0 0 420 470" : "0 0 1000 562.5");
    svg.dataset.artwork = selected;
    svg.setAttribute("aria-label", chapters[selected][1]);
    draw = window.memTttScenes[selected]({svg, compact:compact.matches, el, label, photo});
    paint();
  }
  function select(tab) {
    stopClock();
    elapsed = 0;
    selected = tab.dataset.scene;
    for (const button of tabs) {
      const active = button === tab;
      button.tabIndex = active ? 0 : -1;
      button.setAttribute("aria-selected",String(active));
    }
    panel.setAttribute("aria-labelledby",tab.id);
    compose();
    syncClock();
  }
  for (const [index,tab] of tabs.entries()) {
    tab.addEventListener("click",()=>select(tab));
    tab.addEventListener("keydown",event=>{
      const columns = getComputedStyle(tab.parentElement).gridTemplateColumns.split(" ").length;
      const stride = columns === 2 ? 2 : 1;
      const last = tabs.length-1;
      const next = {ArrowDown:(index+stride)%tabs.length, ArrowUp:(index+tabs.length-stride)%tabs.length,ArrowRight:(index+1)%tabs.length,ArrowLeft:(index+last)%tabs.length,Home:0,End:last}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].click();
      tabs[next].focus({preventScroll:true});
    });
  }
  compose();
  compact.addEventListener("change",compose);
  reduced.addEventListener("change",()=>{paint(); syncClock();});
  film.addEventListener("play",syncClock);
  film.addEventListener("pause",syncClock);
  document.addEventListener("visibilitychange",syncClock);
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting && entry.intersectionRatio >= .18;
    syncClock();
  },{threshold:[0,.18]}).observe(panel);
})();
