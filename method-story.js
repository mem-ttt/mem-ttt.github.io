(() => {
  const board = document.querySelector("[data-method-story]");
  if (!board) return;
  const stage = board.querySelector("[data-ms-stage]");
  const svg = board.querySelector("[data-ms-svg]");
  const caption = board.querySelector("[data-ms-caption]");
  const tabs = [...board.querySelectorAll("[data-ms-chapter]")];
  const transport = board.querySelector("[data-ms-transport]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const colors = ["var(--blue)", "var(--ochre)"];
  const titles = ["Visual and action writers each form a short summary after four writes. Four short summaries merge into a Long-16, and four Long-16s merge into a Long-64.", "Training decoders use a timestamp to reconstruct earlier visual features and executed commands.", "The action expert reads cached memory through a learned gate when training on shuffled decisions."];
  const captions = [
    "Each stream reads out 16 tokens after four writes and merges matching spatial cells across windows.",
    "A timestamp tells the two decoders which visual features and executed commands to reconstruct.",
    "With the writers frozen, the action expert trains on cached memory from shuffled decisions."
  ];
  const durations = [10.2, 8, 9];
  let chapter = 0;
  let elapsed = 0;
  let startedAt = null;
  let frame = 0;
  let visible = false;
  let wantsPlay = !reduced.matches;
  let narrow;
  let motions = [];
  const assets = "assets/method-story/";
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => x*x*(3-2*x);

  function shape(tag, attrs, parent = svg) {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key,val] of Object.entries(attrs)) n.setAttribute(key, val);
    parent.append(n);
    return n;
  }
  function group(x=0,y=0,parent=svg) { return shape("g",{transform:'translate('+x+' '+y+')'},parent); }
  function label(x,y,lines,small=false,parent=svg) {
    const node=shape("text",{x,y,"text-anchor":"middle",class:small?"ms-sub":"ms-label",style:narrow?"font-size:"+(small?13:15)+"px":""},parent);
    (Array.isArray(lines)?lines:[lines]).forEach((text,i)=>{
      const line=shape("tspan",{x,dy:i?(small?16:19):0},node);line.textContent=text;
    });
    return node;
  }
  function icon(name,x,y,w,h,parent=svg) {
    return shape("image",{href:assets+name,x:x-w/2,y:y-h/2,width:w,height:h,preserveAspectRatio:"xMidYMid meet"},parent);
  }
  function rect(x,y,w,h,fill,stroke,parent=svg,round=4) {
    return shape("rect",{x:x-w/2,y:y-h/2,width:w,height:h,rx:round,fill,stroke,"stroke-width":1.4},parent);
  }
  function path(d,role,layer) {
    return shape("path",{d,class:"ms-path "+(role===1?"ms-action":role===2?"ms-neutral":"")},layer);
  }
  function route(ax,ay,bx,by,vertical=false) {
    if(vertical){const mid=(ay+by)/2;return 'M'+ax+' '+ay+'C'+ax+' '+mid+' '+bx+' '+mid+' '+bx+' '+by;}
    const mid=(ax+bx)/2;return 'M'+ax+' '+ay+'C'+mid+' '+ay+' '+mid+' '+by+' '+bx+' '+by;
  }
  function particle(wire,color,start,end,kind="dot",content="",linear=false) {
    const node=group();
    if(kind==="card") {
      rect(0,0,32,24,"#dbe7e7","#658591",node);
      label(0,5,content,true,node);
    } else if(kind==="query") {
      rect(0,0,34,23,"#eef2f4","#648193",node,10);
      label(0,5,"τ",false,node);
    } else if(kind==="action") {
      rect(0,0,9,9,color,"#fff",node,1);
    } else {
      shape("circle",{r:5.5,fill:color,stroke:"white","stroke-width":1.25},node);
    }
    const length=wire.getTotalLength();
    motions.push(t=>{
      if(t<start || t>end){node.setAttribute("visibility","hidden");return;}
      const progress=clamp((t-start)/(end-start));
      const p=wire.getPointAtLength((linear?progress:ease(progress))*length);
      node.setAttribute("visibility","visible");node.setAttribute("transform",'translate('+p.x+' '+p.y+')');
    });
  }
  function grid(x,y,size,branch,activation) {
    const g=group(x,y),unit=size/4;
    rect(0,0,size+3,size+3,"#f8faf7",colors[branch],g,2);
    const cells=[];
    for(let i=0;i<16;i++) {
      const px=(i%4-1.5)*unit,py=(Math.floor(i/4)-1.5)*unit;
      cells.push(rect(px,py,unit-.6,unit-.6,"#e5ecf0","none",g,0));
    }
    motions.push(t=>{
      const ready=t>=activation;
      cells.forEach((c,i)=>c.setAttribute("fill",ready?(i===6?"#edcc9d":colors[branch]):(i===6?"#a9b7bd":"#e2e9ec")));
    });
    return g;
  }
  function ellipse(x,y,rx,ry,fill,stroke) {
    return shape("ellipse",{cx:x,cy:y,rx,ry,fill,stroke,"stroke-width":1.5});
  }
  function commandOutput([x,y],width,height,start,end) {
    const panel=group(x,y);
    panel.setAttribute("class","ms-command-output");
    rect(0,0,width,height,"var(--surface)","var(--ochre)",panel,4);
    const trackWidth=width-14,trackHeight=height-9;
    // The paper's Diagram.commands glyph samples these three schematic
    // joint trajectories at 40 time steps. Keep its time axis left to right.
    const channels=[[.18,.3,"var(--ochre)"],[.13,1.6,"#b38658"],[.16,3.1,"#71838c"]];
    const lines=channels.map(([amplitude,phase,color],k)=>{
      const points=Array.from({length:40},(_,i)=>{
        const u=i/39;
        return [(u-.5)*trackWidth,trackHeight*(.5-(.68-.17*k+amplitude*Math.sin(2*Math.PI*1.1*u+phase)))];
      });
      const d=points.map(([px,py],i)=>(i?"L":"M")+px.toFixed(2)+" "+py.toFixed(2)).join(" ");
      const trace=shape("path",{d,fill:"none",stroke:color,"stroke-width":2.1,"stroke-linecap":"round","stroke-linejoin":"round"},panel);
      const distances=[0];
      for(let i=1;i<points.length;i++){
        distances.push(distances[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
      }
      const length=distances.at(-1);
      trace.setAttribute("stroke-dasharray",String(length+1));
      return {trace,distances,length};
    });
    const cursor=shape("line",{y1:-height/2+3,y2:height/2-3,stroke:"#c7a378","stroke-width":.85},panel);
    motions.push(t=>{
      const amount=clamp((t-start)/(end-start));
      const sample=amount*39, i=Math.min(38,Math.floor(sample));
      for(const {trace,distances,length} of lines) {
        const lengthShown=distances[i]+(distances[i+1]-distances[i])*(sample-i);
        trace.setAttribute("visibility",amount>0?"visible":"hidden");
        trace.setAttribute("stroke-dashoffset",String(length-lengthShown));
      }
      cursor.setAttribute("x1",(amount-.5)*trackWidth);
      cursor.setAttribute("x2",(amount-.5)*trackWidth);
      cursor.setAttribute("visibility",amount>0 && amount<1?"visible":"hidden");
    });
  }
  function buildWrites() {
    const wires=group();
    const xs=narrow?[103,237]:[0,0];
    const rows=narrow?[0,0]:[88,208];
    const origins=[],writers=[],shorts=[],longs=[];
    [0,1].forEach(b=>{
      const pos=(desktopX,mobileY)=>narrow?[xs[b],mobileY]:[desktopX,rows[b]];
      const origin=pos(70,69), writer=pos(246,169), target=pos(659,331);
      const children=Array.from({length:4},(_,i)=>narrow?[xs[b]+(i-1.5)*24,249]:[452,rows[b]+(i-1.5)*23]);
      const root=pos(842,412);
      origins.push(origin);writers.push(writer);shorts.push(children);longs.push(target);
      const ingress=path(route(...origin,...writer,narrow),b,wires);
      for(let i=0;i<4;i++) {
        particle(ingress,colors[b],i*.085+.015,i*.085+.125,b?"action":"dot");
        const output=path(route(...writer,...children[i],narrow),b,wires);
        particle(output,colors[b],.34+i*.086,.46+i*.086,b?"action":"dot");
        const merge=path(route(...children[i],...target,narrow),b,wires);
        particle(merge,colors[b],.68+i*.016,.77+i*.016,b?"action":"dot");
      }
      const repeat=path(route(...target,...root,narrow),b,wires);
      for(let i=0;i<4;i++)particle(repeat,colors[b],.82+i*.025,.9+i*.025,b?"action":"dot");
    });
    [0,1].forEach(b=>{
      const [ox,oy]=origins[b], [wx,wy]=writers[b], [tx,ty]=longs[b];
      if(b===0) {
        const image=icon("observation-0.webp",ox,oy,narrow?69:95,narrow?46:61);
        let previous=-1;
        motions.push(t=>{const i=Math.min(3,Math.floor(t/.085));if(i!==previous){image.setAttribute("href",assets+"observation-"+i+".webp");previous=i;}});
      } else icon("commands_glyph.png",ox,oy,narrow?62:82,narrow?44:57);
      icon(b?"fastweight_action_w4.png":"fastweight_vl_w4.png",wx,wy,narrow?45:53,narrow?45:53);
      const current=label(wx,wy+(narrow?39:43),"",true);
      motions.push(t=>{current.firstChild.textContent="W"+["₀","₁","₂","₃","₄"][Math.max(0,Math.min(4,Math.floor((t-.10)/.085)+1))];});
      shorts[b].forEach(([x,y],i)=>grid(x,y,narrow?14:15,b,.46+i*.086));
      grid(tx,ty,narrow?26:33,b,.818);
      grid(narrow?xs[b]:842,narrow?412:rows[b],narrow?32:42,b,.975);
      if(narrow) label(ox,29,b?"Executed actions":"Visual features",true);
      else label(ox,oy+46,b?"Executed actions":"Visual features",true);
    });
    if(narrow){
      label(170,127,"Gradient writes");
      label(170,226,"Four Short-4 summaries");
      label(170,303,"Long-16");
      label(170,386,"Four Long-16s form a Long-64",true);
    } else {
      label(70,25,"Episode inputs"); label(246,25,"Gradient writes");label(452,25,"Four Short-4s");label(659,25,"Long-16");label(842,25,"Long-64");
      label(751,277,"Four Long-16s form one Long-64.",true);
    }
  }

  function buildRecall() {
    const wireLayer=group();
    const query=narrow?[170,47]:[75,143], memory=narrow?[170,133]:[310,143];
    const branches=narrow?[[81,231],[259,231]]:[[518,86],[518,207]];
    const targets=narrow?[[81,334],[259,334]]:[[775,86],[775,207]];
    const cardWidth=narrow?124:155,cardHeight=narrow?48:56;
    const firstArrival=.63,finish=.915;
    const inbound=path(route(...query,...memory,narrow),2,wireLayer);
    particle(inbound,"#718c9a",.06,.28,"query");
    branches.forEach((pos,b)=>{
      const from=path(route(...memory,...pos,narrow),b,wireLayer);
      const [tx,ty]=targets[b];
      const halfWidth=b?cardWidth/2:(narrow?20:26),halfHeight=b?cardHeight/2:(narrow?20:26);
      const edge=narrow?[tx,ty-halfHeight]:[tx-halfWidth,ty];
      const to=path(route(...pos,...edge,narrow),b,wireLayer);
      for(let i=0;i<3;i++) {
        particle(from,colors[b],.28+i*.065,.43+i*.065,b?"action":"dot","",true);
        particle(to,colors[b],.45+i*.092,firstArrival+i*.092,b?"action":"dot","",true);
      }
    });
    if(!narrow) {
      label(query[0],26,"Past write");label(memory[0],26,"Stored memory");label(branches[0][0],26,"Training decoders");label(targets[0][0],26,"Recall at time τ");
    }
    rect(...query,narrow?100:111,40,"#eef2f4","#718c9a",svg,18);
    label(query[0],query[1]+5,"Time τ");
    const size=narrow?23:30;
    grid(memory[0]-size*.7,memory[1],size,0,0);grid(memory[0]+size*.7,memory[1],size,1,0);
    if(narrow)label(...[memory[0],memory[1]+33],"Memory summaries",true);
    branches.forEach(([x,y],b)=>{
      icon("decoder_D.png",x,y,49,45);
      label(x,y+39,b?"Action decoder":"Visual decoder",true);
      const [tx,ty]=targets[b];
      if(b===0){
        const g=group(tx,ty);
        // Target PCA channel 1, Cover Blocks step 30, on the shared training-set display range.
        const palette=["#e8f0f4","#94b6c8","#50819b","#5a8aa4","#e8f0f4","#dfeaef","#7da5ba","#29576f","#adc8d6","#a4c1d1","#82a9be","#8eb1c4","#447691","#2c5c75","#245066","#16394b"];
        const unit=narrow?10:13;
        for(let i=0;i<16;i++){
          const tile=rect((i%4-1.5)*unit,(Math.floor(i/4)-1.5)*unit,unit-.45,unit-.45,"#d4e1e5","none",g,0);
          motions.push(t=>tile.setAttribute("fill", t>=firstArrival+i*(finish-firstArrival)/16 ? palette[i]:"#d4e1e5"));
        }
      } else {
        commandOutput([tx,ty],cardWidth,cardHeight,firstArrival,finish);
      }
      label(tx,ty+(narrow?42:49),b?["Executed commands at τ","Schematic traces"]:"Visual target · PCA 1",true);
    });
  }
  function buildCache() {
    const wireLayer=group();
    const times=narrow?[[36,65],[89,65],[142,65]]:[[53,101],[98,101],[143,101]];
    const slots=narrow?[[190,153],[241,153],[292,153]]:[[245,155],[292,155],[339,155]];
    const batch=narrow?[[47,245],[98,245],[149,245]]:[[431,100],[478,100],[525,100]];
    const gate=narrow?[61,333]:[603,187],expert=narrow?[159,333]:[700,187],output=narrow?[281,333]:[850,187];
    const outWidth=narrow?85:106,outHeight=narrow?43:51,expertWidth=narrow?69:92;
    times.forEach((from,i)=>{
      const tr=path(route(...from,...slots[i],narrow),2,wireLayer);
      particle(tr,"#78999d",.065+i*.105,.204+i*.105,"card","t"+(i+1));
    });
    [2,0,1].forEach((slot,i)=>{
      const tr=path(route(...slots[slot],...batch[i],narrow),2,wireLayer);
      particle(tr,"#78999d",.49+i*.048,.65+i*.048,"card","t"+(slot+1));
    });
    for(let i=0;i<3;i++){
      const tr=path(route(...batch[i],...gate,narrow),0,wireLayer);
      [0,1].forEach(b=>particle(tr,colors[b],.68+i*.028+b*.013,.753+i*.023+b*.013,b?"action":"dot"));
    }
    const out=path(route(...gate,...expert),2,wireLayer);
    [0,1].forEach(b=>particle(out,colors[b],.765+b*.023,.833+b*.023,b?"action":"dot","",true));
    const toCommands=path(route(expert[0]+expertWidth/2,expert[1],output[0]-outWidth/2,output[1]),1,wireLayer);
    particle(toCommands,colors[1],.852,.892,"action","",true);
    function decision([x,y],number,active,emphasize) {
      const g=group(x,y),bg=rect(0,0,39,31,"#f2f5f6","#8da4b0",g);
      if(emphasize){
        rect(-11,-11,10,3,colors[0],"none",g,0);rect(-1,-11,10,3,colors[1],"none",g,0);
      }
      const text=label(0,6,"t"+number,true,g);text.setAttribute("class","ms-token-label");text.setAttribute("font-size",14);
      motions.push(t=>{bg.setAttribute("fill",t>=active?"#d9e6e9":"#f2f5f6");text.setAttribute("opacity",t>=active?"1":".34");});
    }
    times.forEach((p,i)=>decision(p,i+1,0,false));
    slots.forEach((p,i)=>decision(p,i+1,.204+i*.105,true));
    [2,0,1].forEach((n,i)=>decision(batch[i],n+1,.65+i*.048,true));
    ellipse(...gate,18,18,"#eff3f5","#748e9e");label(gate[0],gate[1]+6,"α");
    rect(...expert,expertWidth,53,"#eff3f5","#89a0ad",svg,5);
    label(expert[0],expert[1]-2,["Action","expert"],narrow);
    commandOutput(output,outWidth,outHeight,.892,.975);
    if(narrow){
      label(87,27,"Replay in order");label(91,98,"Frozen writers",true);
      label(242,118,"Causal cache");label(98,209,"Shuffled batch");
      label(gate[0],385,"Memory gate",true);label(output[0],382,["Next action chunk","Schematic traces"],true);
    }else{
      label(98,47,"Replay in order");label(98,145,"Frozen writers",true);
      label(292,105,"Causal cache");label(292,198,"Read before write",true);
      label(478,47,"Shuffled batch");label(gate[0],239,"Memory gate",true);label(expert[0],114,"Policy");
      label(output[0],239,["Next action chunk","Schematic traces"],true);
    }
  }
  const builders=[buildWrites,buildRecall,buildCache];
  function build() {
    motions=[];
    svg.replaceChildren();
    svg.removeAttribute("aria-labelledby");
    svg.setAttribute("aria-label",titles[chapter]);
    svg.setAttribute("viewBox",narrow?(chapter===0?"0 0 340 448":"0 0 340 420"):"0 0 920 302");
    stage.dataset.compact=String(narrow);stage.dataset.chapter=String(chapter);
    caption.textContent=captions[chapter];
    tabs.forEach((tab,i)=>tab.setAttribute("aria-pressed",String(i===chapter)));
    builders[chapter]();
  }
  function draw(time) {
    const t=clamp(time/durations[chapter]);
    motions.forEach(fn=>fn(t));
    tabs.forEach((tab,i)=>tab.style.setProperty("--ms-progress",String(i<chapter ? 1 : i===chapter ? t : 0)));
  }
  function currentTime(now=performance.now()) {
    const runningTime = startedAt === null ? 0 : (now-startedAt)/1000;
    return Math.min(durations[chapter], elapsed+runningTime);
  }
  function updateTransport() {
    const replay=elapsed>=durations[chapter];
    const playing=startedAt!==null;
    transport.dataset.playing=String(playing);
    transport.dataset.replay=String(replay);
    transport.querySelector("span").textContent=replay?"Replay":playing?"Pause":elapsed>0?"Resume":"Play";
  }
  function tick() {
    frame=0;
    if(startedAt===null)return;
    const time=currentTime();
    draw(time);
    if(time>=durations[chapter]) {
      elapsed=durations[chapter];startedAt=null;wantsPlay=false;
      updateTransport();
    }else{
      frame=requestAnimationFrame(tick);
    }
  }
  function syncPlayback() {
    const shouldRun=wantsPlay && visible && !document.hidden && elapsed<durations[chapter];
    if(shouldRun && startedAt===null) {
      startedAt=performance.now();
      frame=requestAnimationFrame(tick);
    }else if(!shouldRun && startedAt!==null) {
      elapsed=currentTime();
      startedAt=null;
      cancelAnimationFrame(frame);frame=0;
      draw(elapsed);
    }
    updateTransport();
  }
  function selectChapter(index) {
    cancelAnimationFrame(frame);frame=0;startedAt=null;
    chapter=index;
    wantsPlay=!reduced.matches;
    elapsed=wantsPlay?0:durations[index];
    build();draw(elapsed);syncPlayback();
  }
  tabs.forEach((tab,i)=>tab.addEventListener("click",()=>selectChapter(i)));
  transport.addEventListener("click",()=>{
    if(elapsed>=durations[chapter]){elapsed=0;draw(0);}
    wantsPlay=startedAt===null;
    syncPlayback();
  });
  function resize() {
    const compact=stage.clientWidth < 630;
    if(compact===narrow)return;
    narrow=compact;build();draw(currentTime());
  }
  if(reduced.matches)elapsed=durations[0];
  resize();syncPlayback();
  if("ResizeObserver" in window)new ResizeObserver(resize).observe(stage);
  else window.addEventListener("resize",resize);
  if("IntersectionObserver" in window) {
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting && entry.intersectionRatio>=.25;
      syncPlayback();
    },{threshold:[0,.25]}).observe(stage);
  }else{visible=true;syncPlayback();}
  document.addEventListener("visibilitychange",syncPlayback);
  reduced.addEventListener("change",()=>{
    selectChapter(chapter);
  });
})();
