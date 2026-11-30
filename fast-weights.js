// Both live views use the film's fixed, signed scale for the measured patch.
const weightPaper = [242,243,241], weightPositive = [199,108,67], weightNegative = [42,115,152];
function fastWeightColor(value) {
  const weight = Math.min(1,Math.abs(value)/.005);
  const end = value >= 0 ? weightPositive : weightNegative;
  return "rgb("+weightPaper.map((c,i)=>Math.round(c+(end[i]-c)*weight)).join(",")+")";
}

(() => {
  const section = document.querySelector("[data-fw-section]");
  if (!section) return;
  const find = selector => section.querySelector(selector);
  const steps = JSON.parse(find("[data-fw-data]").textContent);
  const board = find("[data-fw-board]");
  const map = find("[data-fw-map]");
  const grid = find("[data-fw-pixels]");
  const cells = [...grid.children];
  const tabs = [...section.querySelectorAll("[data-fw-write]")];
  const photos = [...section.querySelectorAll("[data-fw-image]")];
  const play = find("[data-fw-play]");
  const cellText = find("[data-fw-cell]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const writeTime = 3100;
  const fadeTime = 780;
  const subscripts = ["₀","₁","₂","₃","₄"];
  const clamp = x => Math.max(0,Math.min(1,x));
  const ease = x => x*x*(3-2*x);

  const losses = ["before","after"].map((key,k)=>{
    const row = section.querySelectorAll(".fw-loss-row")[k];
    const bar = row.querySelector(".fw-track i");
    bar.style.width = "100%";
    return { key, bar, labels:[...row.querySelectorAll(".fw-number")], spoken:find("[data-fw-"+key+"]") };
  });
  // The same normalized blend drives the camera, the two loss rows and the
  // weight grid. A new selection snapshots the visible composition, so rapid
  // clicks can reverse or redirect a crossfade without resetting the picture.
  let index=0, elapsed=0, last=null, frame=0, visible=false;
  let mode="inspect";
  let sequenceStep=false, sequenceScrollY=0;
  let weights=[1,0,0,0], sourceWeights=weights.slice();
  const digitTravel = 1.25; // Keep incoming and outgoing numerals on separate baselines.
  let shifts=[0,digitTravel,digitTravel,digitTravel], sourceShifts=shifts.slice();
  let patch=Array(64).fill(0), sourcePatch=patch.slice();
  let settledPatch=patch, inspecting=false, selectedCell=0;
  let lastBlend=-1;
  function announceCell(text) {
    if(cellText.textContent!==text)cellText.textContent=text;
  }
  function describeCell() {
    if(!inspecting){announceCell("");return;}
    const row=105+Math.floor(selectedCell/8),col=717+selectedCell%8;
    if(!settledPatch){announceCell("Row "+row+" · column "+col+" · updating");return;}
    const value=settledPatch[selectedCell];
    announceCell("Row "+row+" · column "+col+" · "+(value>0?"+":"")+value.toFixed(6));
  }
  function updateControls() {
    const name=mode==="done"?"Replay":mode==="run"?"Pause":mode==="pause"?"Resume":"Play all";
    play.dataset.playing=String(mode==="run");
    play.querySelector("span").textContent=name;
    play.setAttribute("aria-label",(name==="Play all"?"Play":name)+" the four-write sequence");
  }
  function selectLabels() {
    const step=steps[index];
    find("[data-fw-step]").textContent="· Step "+step.step;
    find("[data-fw-formula]").textContent="W"+subscripts[index+1]+" − W₀";
    losses.forEach(({key,spoken})=>{spoken.textContent=step[key].toFixed(3);});
    tabs.forEach((tab,i)=>{
      tab.setAttribute("aria-pressed",String(i===index));
      tab.tabIndex=i===index?0:-1;
      photos[i].toggleAttribute("data-fw-photo",i===index);
      photos[i].setAttribute("aria-hidden",String(i!==index));
    });
  }
  function draw() {
    const u=reduced.matches?1:clamp(elapsed/fadeTime), k=ease(u);
    if(k===lastBlend)return;
    lastBlend=k;
    let cumulative=0;
    for(let i=0;i<steps.length;i++){
      weights[i]=sourceWeights[i]*(1-k)+(i===index?k:0);
      shifts[i]=sourceShifts[i]*(1-k)+(i===index?0:-digitTravel)*k;
      // Overlaid opaque images need source-over alpha, whereas each text
      // layer keeps its individual weight. This prevents a white dip halfway.
      cumulative+=weights[i];
      const alpha=cumulative>0?weights[i]/cumulative:0;
      photos[i].style.opacity=String(alpha);
      for(const {labels} of losses){
        labels[i].style.opacity=String(weights[i]);
        labels[i].style.transform="translateY("+shifts[i].toFixed(3)+"em)";
      }
    }
    // A single bar follows the blend even when the new endpoint is shorter.
    // Only its length is animated; its labels always show recorded values.
    for(const {key,bar} of losses) {
      const value = weights.reduce((sum,weight,i)=>sum+weight*steps[i][key],0);
      bar.style.transform = "scaleX("+value/2.5+")";
    }
    // Exact endpoint values are the only numerical labels we draw. Only the
    // color and opacity of the transition are interpolated for continuity.
    for(let i=0;i<64;i++){
      patch[i]=k===1?steps[index].delta[i]:sourcePatch[i]*(1-k)+steps[index].delta[i]*k;
      cells[i].style.backgroundColor=fastWeightColor(patch[i]);
    }
    settledPatch=k===1?steps[index].delta:k===0&&mode==="run"&&index===0&&sourcePatch.every(v=>v===0)?sourcePatch:null;
    board.style.setProperty("--fw-signal",(u*100)+"%");
    board.style.setProperty("--fw-dot",String(Math.sin(Math.PI*u)*.85));
    describeCell();
  }
  function begin(next,kind) {
    index=next;
    sourceWeights=weights.slice();
    sourcePatch=patch.slice();
    sourceShifts=shifts.slice();
    if(weights[index]<.001)sourceShifts[index]=digitTravel;
    elapsed=0;lastBlend=-1;last=null;mode=kind;
    selectLabels();
    if(reduced.matches && kind==="inspect"){elapsed=writeTime;mode=index===steps.length-1?"done":"ready";}
    draw();updateControls();
  }
  function canTick(){return visible && !document.hidden && (mode==="run" || mode==="inspect");}
  function tick(now) {
    frame=0;
    if(!canTick()){last=null;return;}
    if(last!==null)elapsed+=Math.max(0,now-last);
    last=now;
    // Scrolling by hand always takes precedence over an explicitly started replay.
    if(mode==="run" && Math.abs(scrollY-sequenceScrollY)>2) {
      mode="inspect";
      updateControls();
    }
    draw();
    if(mode==="inspect" && elapsed>=fadeTime){
      elapsed=writeTime;mode=index===steps.length-1?"done":"ready";last=null;updateControls();
    }else if(mode==="run" && elapsed>=writeTime){
      if(index<steps.length-1)playSequenceAt(index+1);
      else{mode="done";last=null;updateControls();}
    }
    sync();
  }
  function sync() {
    if(!canTick()) {
      cancelAnimationFrame(frame);frame=0;last=null;
    } else if(!frame)frame=requestAnimationFrame(tick);
  }
  function choose(next){begin(next,sequenceStep?"run":"inspect");sync();}
  function playSequenceAt(next) {
    // Use the tab's normal entry point so replay also positions the scroll
    // track. The reader and the chart must always agree on the selected write.
    sequenceStep=true;
    try { tabs[next].click(); } finally { sequenceStep=false; }
    if(index!==next || mode!=="run")begin(next,"run");
    sequenceScrollY=scrollY;
    sync();
  }
  function inspectCell(i) {
    cells[selectedCell].removeAttribute("data-selected");
    selectedCell=i;cells[i].dataset.selected="true";
    inspecting=true;map.dataset.inspecting="true";describeCell();
  }
  function clearInspection(){inspecting=false;delete map.dataset.inspecting;describeCell();}
  function pointerCell(event){
    const tile=event.target.closest("[data-fw-index]");
    if(tile)inspectCell(Number(tile.dataset.fwIndex));
  }
  grid.addEventListener("pointermove",pointerCell);
  grid.addEventListener("pointerdown",pointerCell);
  map.addEventListener("pointerleave",()=>{if(document.activeElement!==map)clearInspection();});
  map.addEventListener("focus",()=>inspectCell(selectedCell));
  map.addEventListener("blur",clearInspection);
  map.addEventListener("keydown",e=>{
    const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8};
    if(!(e.key in offsets))return;
    e.preventDefault();inspectCell(Math.max(0,Math.min(63,selectedCell+offsets[e.key])));
  });
  tabs.forEach((tab,i)=>{
    tab.addEventListener("click",()=>choose(i));
    tab.addEventListener("keydown",e=>{
      const next={ArrowLeft:(i+3)%4,ArrowRight:(i+1)%4,Home:0,End:3}[e.key];
      if(next===undefined)return;
      e.preventDefault();tabs[next].focus();choose(next);
    });
  });
  play.addEventListener("click",()=>{
    if(mode==="run") {
      mode="pause";
      // Hold the measured endpoint so a paused readout is always legible.
      elapsed=Math.max(fadeTime,elapsed);
      draw();
    }
    else if(mode==="pause") { sequenceScrollY=scrollY;mode="run"; }
    else {playSequenceAt(0);return;}
    updateControls();sync();
  });
  find(".fw-toolbar").hidden=false;
  map.tabIndex=0;
  map.setAttribute("aria-label","Eight-by-eight patch of the second-layer weight matrix. Use arrow keys to inspect individual entries.");
  cellText.hidden=false;
  begin(0,"inspect");
  if("IntersectionObserver" in window){
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{rootMargin:"-7% 0px -10%"}).observe(map);
  }else{visible=true;sync();}
  document.addEventListener("visibilitychange",sync);
  reduced.addEventListener("change",()=>{if(reduced.matches){choose(index);}});
})();
