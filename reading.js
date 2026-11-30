// Ordinary document scrolling drives the chapters. Native links, scrollbars and
// touch gestures remain available. Each chart keeps its own keyboard controls.
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const header = document.querySelector(".site-header");
  const readers = [];
  const fullFilm = document.getElementById("film-player");
  let frame = 0;
  let geometryDirty = true;
  let layoutVersion = 0;
  const resizedReaders = new Set();
  let snapshotId = 0;

  const configs = [
    ["fast-weights",".fw-board","[data-fw-write]",".fw-stage"],
    ["diagnostics",".dg-scenes","[data-dg-tab]","[data-dg-panel]:not([hidden])"],
    ["method",".ms-board","[data-ms-chapter]","[data-ms-stage]"],
    ["systems",".sys-board","[data-sys-mode]",".sys-content:not([hidden])"],
    ["ablations",".ab-lab","[data-ab-mode]","#ab-panel"],
    ["hardware",".hardware-reader",".rollout-tab",".rollout-panel:not([hidden])"],
    ["recall",".rc-board","[data-probe-step]",".rc-scene:not([hidden])"],
    ["model-clips",".method-cinema","[data-scene]",".method-projection"]
  ];

  function requestUpdate(measure = false) {
    geometryDirty ||= measure;
    if (!frame) frame = requestAnimationFrame(update);
  }
  function invalidateLayouts() {
    layoutVersion++;
    requestUpdate(true);
  }

  // The outgoing plane is visual only. Give copied SVG definitions independent
  // IDs, and freeze video at its visible frame so a transition never starts a
  // second player or repeats any labels in the accessibility tree.
  function snapshot(node) {
    const copy = node.cloneNode(true);
    copy.inert = true;
    copy.setAttribute("aria-hidden","true");
    copy.classList.add("reader-ghost");
    const prefix = "ghost-" + (++snapshotId) + "-";
    const idMap = new Map();
    for (const el of [copy, ...copy.querySelectorAll("[id]")]) {
      if (el.id) { idMap.set(el.id, prefix+el.id); el.id = prefix+el.id; }
    }
    if (idMap.size) {
      for (const el of copy.querySelectorAll("svg,svg *")) {
        for (const attr of [...el.attributes]) {
          let val = attr.value;
          if (val.startsWith("#") && idMap.has(val.slice(1))) val = "#"+idMap.get(val.slice(1));
          val = val.replace(/url\(#([^)]+)\)/g,(match,id) => idMap.has(id) ? "url(#"+idMap.get(id)+")" : match);
          if (val !== attr.value) el.setAttribute(attr.name,val);
        }
      }
    }
    const videos = node.querySelectorAll("video");
    [...copy.querySelectorAll("video")].forEach((video,index) => {
      const original = videos[index];
      if (original.readyState >= 2 && original.videoWidth) {
        const canvas = document.createElement("canvas");
        canvas.width = original.videoWidth; canvas.height = original.videoHeight;
        canvas.className = video.className;
        canvas.style.cssText = "display:block;width:100%;height:auto";
        canvas.getContext("2d").drawImage(original,0,0);
        video.replaceWith(canvas);
      } else {
        const image = document.createElement("img");
        image.alt = ""; image.src = original.poster;
        image.className = video.className;
        video.replaceWith(image);
      }
    });
    return copy;
  }

  function measure(reader) {
    if (!reader.board.getClientRects().length || reader.free) return;
    // On a tall phone the four native diagrams fit with their chapter title.
    // Long introductions and short landscape windows still use normal flow.
    if (reader.context) {
      const keepTitle = reader.name === "fast-weights" || (reader.name === "model-clips" && innerHeight >= 720);
      const outside = innerHeight < 480 || (innerWidth <= 700 && !keepTitle);
      if (outside && reader.context.parentElement === reader.layer) {
        reader.track.before(reader.context);
      } else if (!outside && reader.context.parentElement !== reader.layer) {
        reader.layer.prepend(reader.context);
      }
    }
    const headerHeight = header.getBoundingClientRect().height;
    const edge = innerWidth > 720 ? 12 : 6;
    const available = Math.max(1,innerHeight-headerHeight-2*edge);
    const transform = getComputedStyle(reader.layer).transform;
    const oldScale = transform === "none" ? 1 : new DOMMatrixReadOnly(transform).a;
    const above = (reader.window.getBoundingClientRect().top-reader.layer.getBoundingClientRect().top)/oldScale;
    const below = reader.name === "model-clips" ? reader.buttons[0].parentElement.offsetHeight : 0;
    const live = reader.board.querySelector(reader.paneSelector);
    const variants = reader.variants;
    // Static sibling panels can be measured together in their own formatting
    // context. They remain hidden/inert to users and no renderer is activated.
    // Use these measurements for alignment only; short panels keep their
    // natural height instead of reserving an empty panel below their content.
    const width = reader.window.clientWidth;
    const cached = reader.metrics;
    let referenceHeight = cached?.height;
    if (!cached || cached.width !== width || cached.available !== available || cached.version !== layoutVersion) {
      if (variants.length > 1 && live) {
        const display = getComputedStyle(live).display;
        reader.board.style.setProperty("--reader-measure-width",live.offsetWidth+"px");
        reader.board.style.setProperty("--reader-measure-display",display);
        for (const pane of variants) if (pane !== live) pane.classList.add("reader-measure-only");
        if (reader.name === "systems") {
          for (const part of ["lead","key"]) {
            const property = "--reader-sys-"+part;
            reader.board.style.removeProperty(property);
            const height = Math.max(...variants.map(pane=>pane.querySelector(".sys-"+part).offsetHeight));
            reader.board.style.setProperty(property,height+"px");
          }
        }
        const largestPane = Math.max(...variants.map(pane=>pane.offsetHeight));
        for (const pane of variants) pane.classList.remove("reader-measure-only");
        referenceHeight = above + reader.content.offsetHeight - live.offsetHeight + largestPane + 2;
      } else if (reader.name === "fast-weights" || reader.name === "model-clips") {
        referenceHeight = above + reader.content.offsetHeight + below + 2;
      } else {
        // Method SVGs, ablations and film captions share one mutable panel.
        // Anchor them to the available viewport independently of its content.
        referenceHeight = available - Math.min(88,available*.13);
      }
      reader.metrics={version:layoutVersion,width,available,height:referenceHeight};
    }
    const fit = available/Math.max(1,referenceHeight);
    reader.scale = innerWidth >= 900 && fit >= .92 ? Math.min(1,fit) : 1;
    reader.top = headerHeight + edge;
    reader.pinHeight = available;
    reader.center = Math.max(0,(available-referenceHeight*reader.scale)/2);
    const room = Math.max(1,(available-reader.center)/reader.scale-above-below-2);
    const overhang=reader.content.offsetHeight-Math.floor(room);
    reader.overflow=overhang>2?overhang:0;
    reader.window.style.maxHeight=Math.floor(room)+"px";
    const layerTransform = "translateY("+reader.center.toFixed(2)+"px) scale("+reader.scale+")";
    if (reader.layerTransform !== layerTransform) {
      reader.layer.style.transform=layerTransform;
      reader.layerTransform=layerTransform;
    }
    // Keep the scroll distance independent of the current panel. Different
    // chart heights cannot move chapter boundaries under the user's finger.
    reader.stride = Math.round(Math.max(470, Math.min(800, innerHeight * (innerWidth < 720 ? .95 : .72))));
    reader.track.style.height = (reader.pinHeight + reader.stride*reader.buttons.length)+"px";
    reader.pin.style.top = reader.top+"px";
    reader.pin.style.height = reader.pinHeight+"px";
  }

  function clearSlide(reader) {
    reader.slides.forEach(animation => animation.cancel());
    reader.slides.length = 0;
    reader.ghost?.remove();
    reader.ghost = null;
  }

  function activate(reader, index, inView) {
    const prior = reader.current;
    if (prior === index) return;
    clearSlide(reader);
    const outgoing = reader.board.querySelector(reader.paneSelector);
    // Each write updates the same 64 cells. Keep them in place for comparison.
    const animate = reader.name !== "fast-weights" && inView && !reduced.matches && outgoing && prior !== null;
    const rect = animate ? outgoing.getBoundingClientRect() : null;
    const priorScale = reader.scale || 1;
    const nativeScene = reader.name === "model-clips";
    const slideWindow = nativeScene && outgoing ? outgoing.parentElement : reader.window;
    const offsetY = rect ? (rect.top-slideWindow.getBoundingClientRect().top)/priorScale : 0;
    const offsetX = rect ? (rect.left-slideWindow.getBoundingClientRect().left)/priorScale : 0;
    const old = animate ? snapshot(outgoing) : null;
    reader.current = index;
    reader.track.dataset.step = String(index);
    const autoplay = inView && !reduced.matches && fullFilm.paused;
    reader.board.dataset.readerAutoplay = autoplay ? "on" : "off";
    reader.internal = true;
    try {
      if (reader.name === "hardware") {
        reader.board.dispatchEvent(new CustomEvent("reader:rollout",{bubbles:true,detail:{index,play:autoplay}}));
      } else {
        reader.buttons[index].dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,view:window}));
        if (!inView || reduced.matches) {
          reader.board.querySelectorAll("video").forEach(video => video.pause());
        }
      }
    } finally { reader.internal = false; delete reader.board.dataset.readerAutoplay; }
    reader.pan=0;
    reader.content.style.transform="";
    measure(reader);
    if (!old) return;
    const incoming = reader.board.querySelector(reader.paneSelector);
    if (!incoming) return;
    const direction = index > prior ? 1 : -1;
    old.style.cssText += ";position:absolute;left:"+offsetX+"px;top:"+offsetY+"px;width:"+rect.width/priorScale+"px;height:"+rect.height/priorScale+"px;margin:0;pointer-events:none";
    slideWindow.append(old);
    reader.ghost = old;
    const distance = rect.width + 16;
    const options = {duration:nativeScene?360:490,easing:"cubic-bezier(.27,.62,.24,1)",fill:"both"};
    const leave = old.animate([{transform:"translateX(0)",opacity:1},{transform:"translateX("+(-direction*distance)+"px)",opacity:.55}],options);
    const enter = incoming.animate([{transform:"translateX("+(direction*distance)+"px)",opacity:.72},{transform:"translateX(0)",opacity:1}],options);
    reader.slides = [leave,enter];
    enter.onfinish = () => { if (reader.ghost === old) clearSlide(reader); };
  }

  function update() {
    frame = 0;
    if (geometryDirty) readers.forEach(measure);
    else resizedReaders.forEach(measure);
    geometryDirty = false;
    resizedReaders.clear();
    for (const r of readers) {
      if (!r.stride || r.free) continue;
      const rect = r.track.getBoundingClientRect();
      if (!rect.height) continue;
      const delta = r.top-rect.top;
      const cursor = Math.max(0,Math.min(r.buttons.length-.00001,delta/r.stride));
      const index = Math.floor(cursor);
      const inView = rect.bottom > r.top && rect.top < innerHeight;
      const isVideoStory = r.name === "hardware";
      if (!inView) {
        if (r.inView && isVideoStory) {
          r.board.querySelectorAll("video").forEach(video => {if (!video.paused) video.pause();});
        }
        r.inView=false;
        continue;
      }
      r.inView=true;
      activate(r,index,true);
      // All movement comes from the document scrollbar. Only tall content
      // moves vertically; its heading and tab strip remain in place.
      const progress=Math.max(0,Math.min(1,(cursor-index-.18)/.68));
      const pan = r.overflow*progress;
      if(Math.abs(pan-r.pan)>.02 || (pan===0 && r.pan!==0)){
        r.content.style.transform=pan===0?"":"translateY("+(-pan).toFixed(2)+"px)";
        r.pan=pan;
      }
      if (isVideoStory && index===0 && !r.started && delta>-35 && !reduced.matches && fullFilm.paused) {
        r.started=true; r.board.querySelector("video").play().catch(()=>{});
      }
    }
  }

  function go(reader, index) {
    if (reader.free) return;
    measure(reader);
    const target = window.scrollY+reader.track.getBoundingClientRect().top-reader.top+(index+.13)*reader.stride;
    window.scrollTo({top:target,behavior:"instant"});
    activate(reader,index,true);
    requestUpdate();
  }

  for (const [name,selector,buttonSelector,paneSelector] of configs) {
    const board = document.querySelector(selector);
    if (!board) continue;
    const buttons = [...board.querySelectorAll(buttonSelector)];
    if (buttons.length < 2) continue;
    const track=document.createElement("div"), pin=document.createElement("div"), layer=document.createElement("div");
    track.className="reader-track"; track.dataset.story=name; track.dataset.step="0";
    pin.className="reader-pin"; layer.className="reader-layer";
    board.before(track); track.append(pin); pin.append(layer);
    const heading = track.parentElement.querySelector(":scope > h2");
    if (heading) {
      const context = document.createElement("div");
      context.className = "reader-context";
      const eyebrow = heading.previousElementSibling;
      if (eyebrow?.classList.contains("kicker")) context.append(eyebrow);
      const intro = heading.nextElementSibling;
      context.append(heading);
      if (intro?.tagName === "P") context.append(intro);
      layer.append(context);
    }
    board.classList.add("reader-board");
    layer.append(board);
    const context = layer.querySelector(":scope > .reader-context");
    const variants=[...board.querySelectorAll(paneSelector.replace(":not([hidden])",""))];
    const windowNode=document.createElement("div"),content=document.createElement("div");
    windowNode.className="reader-window";content.className="reader-content";
    // The board's first child holds its native controls. Only the content
    // below/beside the controls pans when a panel exceeds the viewport.
    const movable=[...board.children].slice(1);
    windowNode.append(content);board.append(windowNode);content.append(...movable);
    const reader={name,board,buttons,paneSelector,track,pin,layer,context,variants,window:windowNode,content,
      internal:false,free:false,current:0,slides:[],pan:0};
    readers.push(reader);
    for (const [i,button] of buttons.entries()) {
      button.addEventListener("click",event=>{
        if (reader.internal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reader.free) return;
        if (i===reader.current && reader.track.getBoundingClientRect().top<=reader.top) return;
        event.preventDefault(); event.stopImmediatePropagation();
        go(reader,i);
      },true);
      button.addEventListener("keydown",event=>{
        const next={ArrowRight:(i+1)%buttons.length,ArrowLeft:(i+buttons.length-1)%buttons.length,Home:0,End:buttons.length-1}[event.key];
        if (next===undefined || reader.free) return;
        event.preventDefault();event.stopImmediatePropagation();go(reader,next);
        buttons[next].focus({preventScroll:true});
      },true);
    }
    // A full data table can be taller than any screen. Reading it uses
    // normal page flow. Closing it returns to the same benchmark.
    board.querySelectorAll("details").forEach(detail=>detail.addEventListener("toggle",()=>{
      reader.free=Boolean(board.querySelector("details[open]"));
      track.classList.toggle("reader-free",reader.free);
      if (!reader.free) go(reader,reader.current);
      requestUpdate(true);
    }));
    const sizeObserver=new ResizeObserver(()=>{resizedReaders.add(reader);requestUpdate();});
    sizeObserver.observe(layer);
    sizeObserver.observe(content);
  }
  new ResizeObserver(()=>requestUpdate(true)).observe(header);
  addEventListener("scroll",()=>requestUpdate(),{passive:true});
  addEventListener("resize",invalidateLayouts);
  document.addEventListener("toggle",()=>requestUpdate(true),true);
  reduced.addEventListener("change",()=>readers.forEach(clearSlide));
  document.fonts.ready.then(invalidateLayouts);
  document.fonts.addEventListener("loadingdone",invalidateLayouts);
  requestUpdate(true);
})();
