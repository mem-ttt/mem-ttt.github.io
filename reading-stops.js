// The document owns wheel, touch and keyboard scrolling. Only finish a small
// remaining gap once both the gesture and its native momentum have settled.
(() => {
  const stops = [...document.querySelectorAll("[data-reading-stop]")];
  const mast = document.querySelector(".site-header");
  if (!stops.length || !mast) return;
  const wait = 180;
  let direction = 0;
  let moved = false;
  let touching = false;
  let lastTouch = null;
  let timer;

  function clear() {
    clearTimeout(timer);
    direction=0; moved=false; touching=false; lastTouch=null;
  }
  function later() {
    clearTimeout(timer);
    if (direction && !touching) timer=setTimeout(settle,wait);
  }
  function excluded(event) {
    return event.target?.closest?.("dialog,details[open],input,select,textarea,[contenteditable=true],pre,.ovf-pan,.diagram-scroll");
  }
  function settle() {
    const sign=direction, traveled=moved;
    clear();
    if (!sign || !traveled || document.hidden || document.querySelector("dialog[open]") ||
        (window.visualViewport && visualViewport.scale>1.02)) return;
    const h=mast.getBoundingClientRect().height;
    const edge=innerWidth>720?12:6;
    const available=innerHeight-h-2*edge;
    const limit=Math.min(38,available*.05);
    let correction=null;
    for (const el of stops) {
      if (el.closest("details:not([open])") || el.querySelector("details[open]")) continue;
      const r=el.getBoundingClientRect();
      if (!r.height) continue;
      // For a long section align only an approaching outside edge. Nothing
      // inside a table is a target, so readers can finish any row normally.
      const gap=r.height<=available
        ? (r.top+r.bottom-innerHeight-h)/2
        : sign>0?r.top-h-edge:r.bottom-innerHeight+edge;
      if (sign*gap>1 && sign*gap<=limit && (correction===null || Math.abs(gap)<Math.abs(correction))) correction=gap;
    }
    // A pending smooth scroll can consume the first event of the next gesture.
    if (correction!==null) window.scrollBy({top:correction,behavior:"instant"});
  }

  window.addEventListener("wheel",event=>{
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || excluded(event) ||
        !event.deltaY || Math.abs(event.deltaX)>Math.abs(event.deltaY)) {clear();return;}
    direction=Math.sign(event.deltaY);
    later();
  },{passive:true});
  window.addEventListener("touchstart",event=>{
    clear();
    if (event.touches.length!==1 || excluded(event)) return;
    touching=true;
    lastTouch={x:event.touches[0].clientX,y:event.touches[0].clientY};
  },{passive:true});
  window.addEventListener("touchmove",event=>{
    if (!lastTouch) return;
    if (event.touches.length!==1) {clear();return;}
    const t=event.touches[0], dy=lastTouch.y-t.clientY;
    if (Math.abs(t.clientX-lastTouch.x)>Math.abs(dy)+4) {clear();return;}
    if (Math.abs(dy)>.5) {
      direction=Math.sign(dy);
      lastTouch={x:t.clientX,y:t.clientY};
    }
  },{passive:true});
  window.addEventListener("touchend",()=>{touching=false;lastTouch=null;later();},{passive:true});
  window.addEventListener("touchcancel",clear,{passive:true});
  window.addEventListener("keydown",event=>{
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || excluded(event) ||
        event.target?.closest?.("a,button,summary,video,audio,[role=tab],[role=slider]")) {clear();return;}
    if (event.key==="PageDown" || event.key==="PageUp" || event.key===" ") {
      direction=event.key==="PageUp" || (event.key===" "&&event.shiftKey)?-1:1;
      later();
    } else clear();
  },{passive:true});
  window.addEventListener("scroll",()=>{if(direction){moved=true;later();}},{passive:true});
  window.addEventListener("pointerdown",clear,{capture:true,passive:true});
  window.addEventListener("click",event=>{if(event.isTrusted || event.target?.closest?.("a[href]"))clear();},true);
  document.addEventListener("focusin",clear);
  for (const event of ["resize","hashchange","blur","pagehide"]) window.addEventListener(event,clear);
})();
