(() => {
  const elements = [...document.querySelectorAll("[data-reveal]")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (!elements.length || !window.IntersectionObserver || !Element.prototype.animate || reduced.matches) return;

  const header = document.querySelector(".site-header");
  const pending = new Set();
  const active = new Map();
  let observer;
  let bottomInset = 0;
  let topInset = 0;

  function show(element) {
    if (!element) return;
    observer?.unobserve(element);
    pending.delete(element);
    const animation = active.get(element);
    active.delete(element);
    animation?.cancel();
    element.dataset.revealState = "shown";
  }

  function enter(entries) {
    // Stagger only siblings arriving in the same row in this notification.
    // A fast scroll never leaves one section waiting for another to finish.
    const rows = new Map();
    for (const entry of entries) {
      const el = entry.target;
      if (!entry.isIntersecting || !pending.has(el)) continue;
      const kind = el.dataset.reveal;
      const top = entry.boundingClientRect.top;
      const fast = top < topInset + (innerHeight-topInset)*.48;
      const compact = innerWidth <= 740;
      let delay = 0;
      if (kind === "group" && !compact && !fast) {
        const last = rows.get(el.parentElement);
        const index = last && Math.abs(last.top-top)<6 ? last.index+1 : 0;
        rows.set(el.parentElement,{top,index});
        delay = Math.min(index,2)*45;
      }

      observer.unobserve(el);
      pending.delete(el);
      el.dataset.revealState = "entering";
      const distance = kind === "ink" ? 0 : fast ? 6 : compact ? 14 : kind === "group" ? 18 : 28;
      const duration = fast ? 320 : compact ? 460 : kind === "group" ? 570 : 690;
      const first = {opacity:0, translate:"0 "+distance+"px"};
      const last = {opacity:1, translate:"0 0"};
      if (kind === "figure" && !fast) {
        first.clipPath="inset(0 0 10% 0)";
        last.clipPath="inset(0 0 0% 0)";
      }
      const animation = el.animate([first,last],{duration,delay,easing:"cubic-bezier(.19,.72,.22,1)",fill:"backwards"});
      active.set(el,animation);
      const finished = () => {
        if (active.get(el)!==animation) return;
        active.delete(el);
        el.dataset.revealState="shown";
      };
      animation.finished.then(finished,finished);
    }
  }

  function observe() {
    const nextBottom = Math.round(Math.min(80,Math.max(28,innerHeight*.08)));
    const nextTop = Math.round(header?.getBoundingClientRect().height || 0);
    if (observer && nextBottom===bottomInset && nextTop===topInset) return;
    observer?.disconnect();
    topInset=nextTop;
    bottomInset=nextBottom;
    observer=new IntersectionObserver(enter,{rootMargin:"-"+topInset+"px 0px -"+bottomInset+"px 0px"});
    for (const el of pending) observer.observe(el);
  }

  // Keep the first screen and restored scroll positions immediately readable.
  const firstBottom = innerHeight-Math.min(80,Math.max(28,innerHeight*.08));
  const firstTop = header?.getBoundingClientRect().height || 0;
  for (const el of elements) {
    const box=el.getBoundingClientRect();
    if (box.height && box.bottom>firstTop && box.top<firstBottom) {
      el.dataset.revealState="shown";
    } else {
      el.dataset.revealState="waiting";
      pending.add(el);
    }
  }
  observe();
  window.addEventListener("resize",observe,{passive:true});
  if (header && window.ResizeObserver) new ResizeObserver(observe).observe(header);

  function showInteractive(event) {
    const el=event.target.closest?.("[data-reveal]");
    if (el && el.dataset.revealState!=="shown") show(el);
  }
  document.addEventListener("focusin",showInteractive);
  document.addEventListener("pointerdown",showInteractive,{capture:true,passive:true});
  document.addEventListener("play",showInteractive,true);
  window.addEventListener("hashchange",()=>{
    const target=document.getElementById(location.hash.slice(1));
    if (target) show(target.closest("[data-reveal]") || target.querySelector("[data-reveal]"));
  });
  window.addEventListener("pageshow",event=>{
    if (!event.persisted) return;
    for (const el of [...pending]) {
      const r=el.getBoundingClientRect();
      if (r.height && r.bottom>0 && r.top<innerHeight) show(el);
    }
  });
  reduced.addEventListener("change",()=>{
    if (reduced.matches) {
      for (const el of [...pending,...active.keys()]) show(el);
      observer.disconnect();
    }
  });
})();
