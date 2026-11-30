(() => {
  const section = document.querySelector("[data-success-charts]");
  if (!section || !("IntersectionObserver" in window)) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const header = document.querySelector(".site-header");
  const groups = new Map();
  let observer, margins, resizeFrame = 0;

  function add(kind, board, target) {
    if (!board || !target) return;
    const bars = [...board.querySelectorAll("[data-sc-bar]")].map(el => ({
      el, label: el.querySelector("b"), value: Number(el.dataset.scBar)
    }));
    groups.set(target, {kind, board, bars, waiting: false, visible: false, frame: 0});
  }
  const plot = section.querySelector(".sc-plot");
  add("overview", plot, plot);
  for (const task of section.querySelectorAll(".sca-task")) add("atlas", task, task.querySelector(".sca-triple"));
  for (const suite of section.querySelectorAll(".sca-suite")) add("atlas", suite, suite.querySelector("tbody"));
  for (const card of section.querySelectorAll(".sc-hw-task")) add("hardware", card, card);

  function paint(group, progress) {
    group.board.style.setProperty("--atlas-progress", progress);
    for (const {el, label, value} of group.bars) {
      const height = progress * value;
      el.style.setProperty("--h", height + "%");
      label.textContent = height.toFixed(1);
    }
  }
  function finish(group) {
    cancelAnimationFrame(group.frame);
    group.frame = 0;
    group.waiting = false;
    paint(group, 1);
  }
  function play(group) {
    group.waiting = false;
    const start = performance.now();
    function draw(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 670));
      paint(group, 1 - (1 - t) ** 3);
      group.frame = t < 1 ? requestAnimationFrame(draw) : 0;
    }
    group.frame = requestAnimationFrame(draw);
  }
  function arm(group) {
    if (motion.matches) { finish(group); return; }
    cancelAnimationFrame(group.frame);
    group.frame = 0;
    group.waiting = true;
    paint(group, 0);
    if (group.visible) play(group);
  }
  function update(entries, source) {
    if (source !== observer) return;
    for (const entry of entries) {
      const group = groups.get(entry.target);
      group.visible = entry.isIntersecting && entry.intersectionRect.height > 0;
    }
    for (const group of groups.values()) {
      if (group.waiting && group.visible) play(group);
      // A rapid scroll past an animating group leaves that plot at its true value.
      else if (group.frame && !group.visible) finish(group);
    }
  }
  function observe() {
    resizeFrame = 0;
    const top = Math.min(Math.ceil(header?.getBoundingClientRect().height || 0), Math.round(innerHeight * .4));
    const bottom = Math.round(Math.max(28, Math.min(80, innerHeight * .08)));
    const next = '-' + top + 'px 0px -' + bottom + 'px 0px';
    if (margins === next) return;
    margins = next;
    if (observer) observer.disconnect();
    observer = new IntersectionObserver(update, {rootMargin: margins, threshold: [0, .01]});
    for (const target of groups.keys()) observer.observe(target);
  }
  for (const group of groups.values()) arm(group);
  observe();
  function resize() {
    if (!resizeFrame) resizeFrame = requestAnimationFrame(observe);
  }
  window.addEventListener("resize", resize, {passive: true});
  if (header && "ResizeObserver" in window) new ResizeObserver(resize).observe(header);
  section.querySelectorAll("[data-sc-replay]").forEach(button => {
    button.addEventListener("click", () => {
      for (const group of groups.values()) {
        if (group.kind === button.dataset.scReplay) arm(group);
      }
    });
  });
  window.addEventListener("beforeprint", () => { for (const group of groups.values()) finish(group); });
  motion.addEventListener("change", () => {
    if (motion.matches) for (const group of groups.values()) finish(group);
  });
})();

(() => {
  const gallery = document.getElementById("simulation-rollouts");
  if (!gallery) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reduced.matches;
  const motionButton = gallery.querySelector(".sg-motion");
  const framesPerTrial = 4;
  const cards = new Map(), rails = [];
  let paused = false;

  function display(card, index, animate = true) {
    if (index === card.index) return;
    card.fade?.cancel();
    if (animate && !reducedMotion && card.image.animate) {
      if (!card.outgoing) {
        card.outgoing = card.image.cloneNode();
        card.outgoing.alt = "";
        card.outgoing.className = "sg-outgoing";
        card.outgoing.setAttribute("aria-hidden", "true");
        card.button.append(card.outgoing);
      }
      card.outgoing.style.setProperty("--sg-frame", card.index);
      card.fade = card.outgoing.animate([{opacity:1},{opacity:0}], {duration:240, easing:"ease-out"});
    }
    card.index = index;
    card.image.style.setProperty("--sg-frame", index);
    card.button.dataset.frame = index;
    card.button.setAttribute("aria-label", card.name + ", frame " + (index + 1) + " of " + framesPerTrial + ". Next frame");
  }
  function schedule(card) {
    clearTimeout(card.timer);
    if (!card.visible || card.manual || card.held() ||
        card.index === framesPerTrial - 1 || !card.image.naturalWidth) return;
    card.timer = setTimeout(() => {
      if (card.visible && !card.manual && !card.held()) display(card, card.index + 1);
      schedule(card);
    }, 1250);
  }
  function step(card, delta) {
    card.manual = true;
    clearTimeout(card.timer);
    display(card, (card.index + delta + framesPerTrial) % framesPerTrial);
  }
  const cardObserver = "IntersectionObserver" in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = cards.get(entry.target);
      card.visible = entry.isIntersecting && entry.intersectionRatio >= .32;
      if (!entry.isIntersecting && !card.manual && !paused && !reducedMotion && !document.hidden) {
        display(card, 0, false);
      }
      schedule(card);
    }
  }, {threshold:[0,.32]});

  for (const group of gallery.querySelectorAll(".sg-group")) {
    const rail = group.querySelector(".sg-rail");
    const items = [...rail.querySelectorAll(".sg-card")];
    const previous = group.querySelector(".sg-prev"), next = group.querySelector(".sg-next");
    const rowCards = [], pointers = new Set();
    let head = 0, pitch = 0, max = 0, lower = 0, x = 0, speed = 0;
    let loop = false, inView = false, hovered = false, pointerFocusTarget = null;
    let frame = 0, previousTime = null, resumeAt = 0, resumeTimer;
    const mod = (a,n) => (a % n + n) % n;
    function held() {
      const focus = document.activeElement;
      return paused || reducedMotion || document.hidden || !inView || hovered || pointers.size > 0 ||
        (group.contains(focus) && focus !== pointerFocusTarget) || performance.now() < resumeAt;
    }
    // Reindex the one set of original grid items. The compensated scroll offset
    // keeps every visible photograph in place, including any active keyframe fade.
    function rotate(steps) {
      if (!steps) return;
      head = mod(head + steps, items.length);
      items.forEach((item,i) => { item.style.order = mod(i-head,items.length); });
    }
    function place(position) {
      if (loop) {
        const steps = Math.floor((position-lower)/pitch);
        rotate(steps);
        position -= steps*pitch;
      }
      x = Math.max(0,Math.min(max,position));
      rail.scrollLeft = x;
    }
    function tick(now) {
      frame = 0;
      if (!loop || held()) { previousTime = null; return; }
      if (previousTime !== null) place(x + speed*Math.min(.064,(now-previousTime)/1000));
      previousTime = now;
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      if (!loop || held()) {
        cancelAnimationFrame(frame);
        frame = 0; previousTime = null;
      } else if (!frame) frame = requestAnimationFrame(tick);
      rowCards.forEach(schedule);
    }
    function manualHold() {
      resumeAt = performance.now()+1400;
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(sync,1420);
      sync();
    }
    function measure() {
      const current = pitch ? mod(head + x/pitch,items.length) : 0;
      const a = items[head], b = items[(head+1)%items.length];
      pitch = b.getBoundingClientRect().left-a.getBoundingClientRect().left;
      max = rail.scrollWidth-rail.clientWidth;
      if (pitch <= 0 || max <= 1) {
        loop = false;
        delete rail.dataset.sgCycle;
        group.querySelector(".sg-nav").hidden = true;
        sync();
        return;
      }
      group.querySelector(".sg-nav").hidden = false;
      previous.disabled = next.disabled = false;
      loop = !!cardObserver && !reducedMotion && max > pitch+2;
      rail.toggleAttribute("data-sg-cycle",loop);
      lower = Math.max(0,(max-pitch)/2);
      speed = Math.max(32,Math.min(52,pitch/8));
      if (head) rotate(-head);
      if (!loop) items.forEach(item => item.style.removeProperty("order"));
      place(current*pitch);
      sync();
    }
    function page(direction) {
      if (!pitch || max<=1) return;
      manualHold();
      const pageSize = Math.max(1,Math.floor(rail.clientWidth/pitch));
      let position = rail.scrollLeft, target;
      if (loop) {
        // Give native smooth scrolling enough runway in the requested direction.
        const leading = Math.floor((position+.25)/pitch);
        const fraction = Math.max(0,position-leading*pitch);
        const behind = direction>0 ? 0 : Math.max(0,Math.floor((max-fraction)/pitch));
        rotate(leading-behind);
        position = behind*pitch+fraction;
        rail.scrollTo({left:position,behavior:"instant"}); x=position;
        const available = direction>0 ? Math.floor((max-fraction)/pitch) : behind;
        if (available > 0) target = position + direction*Math.min(pageSize,available)*pitch;
        else target = direction>0 ? pitch : 0;
      } else {
        target = position+direction*pageSize*pitch;
        if (direction<0 && position<=2) target=max;
        if (direction>0 && position>=max-2) target=0;
      }
      rail.scrollTo({left:target,behavior:reducedMotion?"instant":"smooth"});
    }
    previous.addEventListener("click",()=>page(-1));
    next.addEventListener("click",()=>page(1));
    rail.addEventListener("scroll",()=>{
      const actual=rail.scrollLeft;
      // Native scroll offsets can round a fractional animation position to a pixel.
      if (Math.abs(actual-x)<=1) return;
      x=actual;
      manualHold();
      if (loop && (actual<=1 || actual>=max-1)) place(actual);
    },{passive:true});
    // Scrolling a row beneath a stationary mouse also fires pointerenter.
    // Only direct pointer movement or an actual press expresses an inspection intent.
    group.addEventListener("pointermove",e=>{
      if (!hovered && e.pointerType!=="touch" && (e.movementX || e.movementY)) { hovered=true; sync(); }
    },{passive:true});
    group.addEventListener("pointerleave",e=>{if(e.pointerType!=="touch"){hovered=false;sync();}});
    group.addEventListener("pointerdown",e=>{
      pointers.add(e.pointerId);
      pointerFocusTarget=e.target.closest("button,[tabindex]");
      manualHold();
    },{passive:true});
    function release(e) {
      if (!pointers.delete(e.pointerId)) return;
      if (e.pointerType!=="touch") hovered=false;
      manualHold();
    }
    window.addEventListener("pointerup",release,{passive:true});
    window.addEventListener("pointercancel",release,{passive:true});
    group.addEventListener("keydown",()=>{pointerFocusTarget=null;sync();},true);
    group.addEventListener("focusin",sync);
    group.addEventListener("focusout",()=>queueMicrotask(()=>{
      if (document.activeElement !== pointerFocusTarget) pointerFocusTarget=null;
      sync();
    }));
    rail.addEventListener("wheel",e=>{if(e.deltaX || e.shiftKey) manualHold();},{passive:true});

    for (const item of items) {
      const button=item.querySelector(".sg-frame"), image=button.querySelector("img");
      const card={button,image,name:item.querySelector("figcaption").textContent,
        index:0,manual:false,visible:false,timer:0,fade:null,outgoing:null,held};
      rowCards.push(card); cards.set(button,card);
      button.dataset.frame="0"; button.disabled=false;
      button.addEventListener("click",()=>step(card,1));
      button.addEventListener("keydown",event=>{
        if(event.altKey||event.ctrlKey||event.metaKey||!["ArrowLeft","ArrowRight"].includes(event.key))return;
        event.preventDefault();step(card,event.key==="ArrowRight"?1:-1);
      });
      image.addEventListener("load",()=>schedule(card),{once:true});
      if(cardObserver)cardObserver.observe(button);
    }
    if(cardObserver) {
      new IntersectionObserver(([entry])=>{
        inView=entry.isIntersecting && entry.intersectionRatio>=.12;
        sync();
      },{threshold:[0,.12]}).observe(rail);
    }
    if("ResizeObserver" in window)new ResizeObserver(measure).observe(rail);
    else addEventListener("resize",measure,{passive:true});
    measure(); rails.push({sync,measure});
  }
  function refresh() {
    for(const r of rails)r.sync();
    if(paused||reducedMotion||document.hidden)for(const card of cards.values())card.fade?.cancel();
  }
  function preference(event) {
    if (event) reducedMotion = event.matches;
    motionButton.hidden = !cardObserver || reducedMotion;
    rails.forEach(r=>r.measure());refresh();
  }
  motionButton.addEventListener("click",()=>{
    paused=!paused;
    motionButton.textContent=paused?"Resume motion":"Pause motion";
    refresh();
  });
  reduced.addEventListener("change",preference);
  document.addEventListener("visibilitychange",refresh);
  preference();
})();
