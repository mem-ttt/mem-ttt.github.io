window.memTttScenes = window.memTttScenes || {};

(() => {
  // Coordinates, the writer polygon, and the four update intervals come from
  // the author's 1920 × 1080 production boards. Only the phone layout reflows.
  const ink = "#222222", blue = "#2f6898", sage = "#4e7d5e", grey = "#5c636a";
  const mix = (a,b,p) => a+(b-a)*p;
  function ease(t,a,b,bias=1) {
    let x = Math.max(0,Math.min(1,(t-a)/(b-a)));
    x /= x + bias*(1-x);
    return x*x*x*(10+x*(-15+6*x));
  }
  function plate(s) {
    const art = s.el("g",{transform:s.compact?"scale(.5)":"scale(.5208333333)"});
    const element = (tag,attrs={},parent=art)=>s.el(tag,attrs,parent);
    function text(x,y,value,size,options={},parent=art) {
      return s.label(x,y,value,{fill:ink,"font-size":size,"font-weight":500,...options},parent);
    }
    function heading(file,width,height,x,y) {
      const scale=s.compact ? .74 : 1;
      element("image",{href:"assets/scenes/"+file+"-film-title.svg",x:s.compact?32:x,
        y:s.compact?28:y,width:width*scale,height:height*scale,preserveAspectRatio:"xMinYMin meet"});
    }
    function wire(points,color,thickness,parent=art,arrow=true) {
      const d = points.map(([x,y],i)=>(i?"L":"M")+x+" "+y).join(" ");
      const group = element("g",{},parent);
      const path = element("path",{d,fill:"none",stroke:color,"stroke-width":thickness,
        "stroke-linecap":"round","stroke-linejoin":"round","stroke-dasharray":"1 1",pathLength:1},group);
      const tip = arrow ? element("path",{d:"M0 0l-15 -5 2 5 -2 5Z",fill:color},group) : null;
      const length = path.getTotalLength();
      let previous = -1;
      return q=>{
        if(q===previous)return;
        previous=q;
        group.setAttribute("visibility",q>.001?"visible":"hidden");
        path.setAttribute("stroke-dashoffset",1-q);
        if(!tip||q<=0)return;
        const end=path.getPointAtLength(length*q);
        const prior=path.getPointAtLength(Math.max(0,length*q-1));
        tip.setAttribute("transform","translate("+end.x+" "+end.y+") rotate("+Math.atan2(end.y-prior.y,end.x-prior.x)*180/Math.PI+")");
      };
    }
    return {art,element,text,heading,wire};
  }

  window.memTttScenes.write = s=>{
    const {compact}=s, {art,element,text,heading,wire}=plate(s);
    const steps=JSON.parse(document.querySelector("[data-fw-data]").textContent);
    heading("write",803,68,84,72);
    const [px,py,pw,ph]=compact?[35,188,281,206]:[84.5,348.5,301,221];
    const observations=steps.map(row=>s.photo(px,py,pw,ph,"assets/fast-weights/observation-"+row.step+".jpg",art));
    element("rect",{x:px,y:py,width:pw,height:ph,rx:8,fill:"none",stroke:"#858d91","stroke-width":2});
    text(px+pw/2,py+ph+50,"Observation",34);
    const observation=text(px+pw/2,py+ph+99,"Write 1 of 4",26,{fill:grey});
    const [cx,cy,size]=compact?[625,287,259]:[818,449,390];
    const x=cx-size/2, y=cy-size/2;
    const inset=size*.068, step=(size-2*inset)/8, gap=Math.max(.8,size*.006);
    text(cx,y-31,"Visual writer",compact?34:37);
    element("rect",{x,y,width:size,height:size,rx:size*.11,fill:"white",stroke:ink,"stroke-width":size*.032});
    const cells=Array.from({length:64},(_,i)=>element("rect",{
      x:x+inset+(i%8)*step+gap/2,y:y+inset+Math.floor(i/8)*step+gap/2,
      width:step-gap,height:step-gap,rx:Math.min(2,size*.009),fill:fastWeightColor(0)
    }));
    const bolt=[[.56,1],[.16,.44],[.44,.44],[.30,0],[.8,.60],[.52,.60],[.74,1]];
    element("polygon",{points:bolt.map(([a,b])=>[cx+(a-.48)*.62*size,cy-(b-.5)*.62*size].join(",")).join(" "),
      fill:"white",stroke:ink,"stroke-width":size*.022,"stroke-linejoin":"round"});
    const key=wire(compact?[[325,276],[373,230],[479,230]]:[[403,408],[471,351],[603,351]],blue,3.6);
    text(compact?402:492,compact?208:321,"Key",28,{fill:blue});
    const legend=element("g",{});
    const gy=compact?501:739, gw=compact?207:382, gx=cx-gw/2;
    text(cx,compact?465:699,compact?"W₂ change · 8 × 8":"W₂ change since initialization · 8 × 8",compact?25:27,{},legend);
    const gradId="write-signed-scale";
    const gradient=element("linearGradient",{id:gradId},element("defs"));
    for(const [offset,value] of [[0,-.005],[.5,0],[1,.005]])element("stop",{offset,"stop-color":fastWeightColor(value)},gradient);
    element("rect",{x:gx,y:gy,width:gw,height:compact?10:16,fill:"url(#"+gradId+")"},legend);
    for(const [xx,val,anchor] of [[gx,"−0.005","start"],[cx,"0","middle"],[gx+gw,"+0.005","end"]])
      text(xx,gy+(compact?39:55),val,compact?23:24,{"text-anchor":anchor,fill:grey},legend);

    const output=element("g",compact?{transform:"translate(-818 319) scale(.81)"}:{});
    const circuit=element("g",{},output);
    const stage=element("g",{},output);
    const outPoint=([xx,yy])=>compact?[-818+.81*xx,319+.81*yy]:[xx,yy];
    const firstLeads=element("g",{});
    const predRoute=wire(compact?[[751,265],[789,303],[789,546],[197,546],outPoint([1246,302])]:
      [[1032,347],[1137,347],[1185,302],[1246,302]],blue,3.6,firstLeads);
    const targetRoute=wire(compact?[[37,376],[21,422],[21,803],outPoint([1245,611])]:
      [[403,520],[451,712],[1127,712],[1207,611],[1245,611]],grey,3.2,firstLeads);
    const tokens=[[1304,302,"Prediction","#78a1c6"],[1304,611,"Target value","#eef4f9"]].map(([tx,ty,name,fill])=>{
      const g=element("g",{},circuit);
      element("rect",{x:tx-36,y:ty-36,width:72,height:72,rx:10,fill,stroke:blue,"stroke-width":3},g);
      text(tx,ty+88,name,30,{},g);
      return g;
    });
    const predictionLoss=wire([[1354,302],[1451,302],[1535,421],[1568,421]],sage,3.6,circuit);
    const targetLoss=wire([[1354,611],[1448,611],[1534,465],[1568,465]],sage,3.6,circuit);
    const lossBadge=element("g",{},circuit);
    element("circle",{cx:1652,cy:442,r:57,fill:sage},lossBadge);
    text(1652,465,"L",60,{"font-style":"italic",fill:"white"},lossBadge);
    text(1652,562,"Write loss",31,{},lossBadge);
    text(1159,258,"Gradient descent",39,{"text-anchor":"start"},stage);
    const formula=text(1151,378,"W",65,{"text-anchor":"start","font-style":"italic","font-weight":400},stage);
    function sub(value){element("tspan",{"baseline-shift":"sub","font-size":28},formula).textContent=value;}
    sub("k+1"); element("tspan",{},formula).textContent=" = W";sub("k");
    element("tspan",{},formula).textContent=" − η ∇";sub("W");
    element("tspan",{},formula).textContent="L";sub("k");
    element("path",{d:"M1154 465H1765",stroke:"#d7dcdf","stroke-width":1.7},stage);
    text(1159,542,"Write loss",30,{"text-anchor":"start",fill:grey},stage);
    const before=text(1159,646,"",61,{"text-anchor":"start","font-variant-numeric":"tabular-nums"},output);
    const after=text(1519,646,"",61,{"text-anchor":"start",fill:sage,"font-variant-numeric":"tabular-nums"},stage);
    text(1159,728,"Before",27,{"text-anchor":"start",fill:grey},stage);
    const afterLabel=text(1519,728,"After",27,{"text-anchor":"start",fill:grey},stage);
    const updateArrow=wire([[1355,637],[1491,637]],sage,3.5,stage);
    const writes=[[4.98,5.28],[6.27,6.54],[7.50,7.80],[8.72,9.04]];
    let lastPhase="";
    return p=>{
      const t=25/30+p*10.7;
      let i=0;
      while(i<3 && t>=writes[i+1][0]) i++;
      const [start,end]=writes[i], blend=ease(t,start,end,.93);
      const patchKey=i+":"+blend;
      if(patchKey!==lastPhase){
        const previous=steps[i-1];
        cells.forEach((cell,k)=>cell.setAttribute("fill",fastWeightColor(mix(previous?previous.delta[k]:0,steps[i].delta[k],blend))));
        observations.forEach((img,j)=>img.setAttribute("opacity",Number(j===i)));
        observation.textContent="Write "+(i+1)+" of 4";
        before.textContent=steps[i].before.toFixed(3);
        after.textContent=steps[i].after.toFixed(3);
        lastPhase=patchKey;
      }
      const old=1-ease(t,4.02,4.56), next=ease(t,4.46,4.88);
      key(ease(t,.05,.54,.88));
      firstLeads.setAttribute("opacity",old); circuit.setAttribute("opacity",old);
      predRoute(ease(t,.58,1.42,.85)); targetRoute(ease(t,.77,2.35,.84));
      tokens[0].setAttribute("opacity",ease(t,1.29,1.61)); tokens[1].setAttribute("opacity",ease(t,2.22,2.53));
      predictionLoss(ease(t,2.43,3.13));targetLoss(ease(t,2.43,3.13));
      lossBadge.setAttribute("opacity",ease(t,3.02,3.35));
      stage.setAttribute("opacity",next); legend.setAttribute("opacity",next);
      const transfer=ease(t,4,4.88,.91);
      before.setAttribute("x",mix(1573,1159,transfer)); before.setAttribute("y",mix(661,646,transfer)-21*Math.sin(Math.PI*transfer)**2);
      before.setAttribute("opacity",ease(t,3.11,3.45)); before.setAttribute("fill",transfer<.5?sage:ink);
      updateArrow(blend);
      const arrived=ease(t,end-.035,end+.12);
      after.setAttribute("opacity",arrived); afterLabel.setAttribute("opacity",arrived);
    };
  };

  window.memTttScenes.occlusion = s=>{
    const {compact}=s, {art,element,text,heading,wire}=plate(s);
    const cold="#a0c6e1", pale="#edf1ec", quiet="#bfcdd0";
    const W=compact?840:1920, H=compact?940:1080;
    const bg=element("linearGradient",{id:"blocks-night",x2:"85%",y2:"100%"},element("defs"));
    for (const [offset,color] of [[0,"#1b333e"],[1,"#0c1d27"]])element("stop",{offset,"stop-color":color},bg);
    element("rect",{width:W,height:H,fill:"url(#blocks-night)"});
    heading("cover",415.5,52.25,79,49);
    const events=[
      ["Colors visible",9,37,0,.90],["One covered",109,134,.64,1.48],["Two covered",248,276,1.44,2.38],
      ["All covered",450,484,2.48,3.56],["Red revealed",636,660,9,10.55]
    ];
    // Advance only the individual camera exposures. The frame rail, memory
    // windows, tree, connections and moving cue are constructed here as SVG.
    let exposureId=0;
    function exposure(e,x,y,w,h,parent) {
      const viewport=element("g",{transform:"translate("+x+" "+y+")"},parent);
      const id="cover-exposure-"+exposureId++;
      const clip=element("clipPath",{id},element("defs",{},viewport));
      element("rect",{width:w,height:h,rx:6},clip);
      const crop=element("g",{"clip-path":"url(#"+id+")"},viewport);
      const image=element("image",{width:w*5,height:h*2,preserveAspectRatio:"none",href:"assets/scenes/cover-"+e[1]+"-"+e[2]+".webp"},crop);
      let last=-1;
      return t=>{
        const i=Math.round(9*ease(t,e[3],e[4]));
        if(i!==last){image.setAttribute("x",-(i%5)*w);image.setAttribute("y",-Math.floor(i/5)*h);last=i;}
      };
    }
    const shots=events.map((e,i)=>{
      const x=compact?464+(i%3)*109:80+i*356, y=compact?228+Math.floor(i/3)*79:149;
      const w=compact?101:334,h=compact?64:206;
      const group=element("g");
      const advance=exposure(e,x,y,w,h,group);
      element("rect",{x,y,width:w,height:h,rx:7,stroke:i?"#67808d":cold,"stroke-width":2,fill:"none"},group);
      let focusShot=null, advanceFocus=null;
      if(compact){
        focusShot=element("g");advanceFocus=exposure(e,32,119,410,253,focusShot);
      }else text(x+w/2,y+h+47,e[0],30,{fill:pale},group);
      return {group,advance,focusShot,advanceFocus};
    });
    const currentLabel=compact?text(464,186,"",34,{fill:pale,"text-anchor":"start"}):null;
    const boundary=compact?409:429;
    element("path",{d:"M"+(compact?32:80)+" "+boundary+"H"+(W-(compact?32:80)),stroke:"#49616a","stroke-width":1.6});
    const sy=compact?490:493, slot=compact?28:40, spacing=compact?51:87;
    const first=compact?273:503, greyBlue="#687f8d";
    text(compact?32:80,sy+2,"Short only",compact?35:44,{fill:pale,"text-anchor":"start"});
    text(compact?32:82,sy+47,"Last 4 writes",compact?27:30,{fill:quiet,"text-anchor":"start"});
    const slots=Array.from({length:8},(_,i)=>element("rect",{x:first+i*spacing-slot/2,y:sy-slot/2,width:slot,height:slot,rx:4,stroke:"#8399a5","stroke-width":2}));
    const bw=3*spacing+slot+16;
    const bracket=element("rect",{x:first-slot/2-8,y:sy-slot/2-9,width:bw,height:slot+18,rx:8,fill:"none",stroke:"#ddb788","stroke-width":3});
    const early=text(first,sy+(compact?62:73),"Early cue",compact?23:25,{fill:cold});
    const out=text(compact?653:1280,compact?559:sy+8,"Outside the window",compact?24:28,{fill:quiet});
    const divY=compact?598:581;
    element("path",{d:"M"+(compact?32:80)+" "+divY+"H"+(W-(compact?32:80)),stroke:"#405862","stroke-width":1.4});
    text(compact?32:80,compact?660:733,"Mem-TTT",compact?36:46,{fill:pale,"text-anchor":"start"});
    const rowY=compact?[662,712,762,812]:[627,703,779,855];
    const leaves=compact?[244,294,344,394]:[454,556,658,760];
    const px=compact?535:1040,rx=compact?686:1435,oy=compact?733:742,readX=compact?786:1710;
    const small=compact?32:51, mid=compact?39:63, big=compact?61:99;
    function tile(cx,cy,size,depth,marked) {
      const g=element("g"),inside=element("g",{},g),border=depth?"#8aa7bd":"#68879b";
      for(let k=depth;k>0;k--){
        const d=.085*size*k;
        element("rect",{x:-size/2+d,y:-size/2+d,width:size,height:size,rx:size*.08,fill:"#273f50",stroke:border,"stroke-width":1.5},inside);
      }
      element("rect",{x:-size/2,y:-size/2,width:size,height:size,rx:size*.08,fill:"#203646",stroke:border,"stroke-width":1.7},inside);
      const pad=size*.088,gap=size*.037,cell=(size-2*pad-3*gap)/4;
      let cue;
      for(let y=0;y<4;y++)for(let x=0;x<4;x++){
        const rect=element("rect",{x:-size/2+pad+x*(cell+gap),y:-size/2+pad+y*(cell+gap),width:cell,height:cell,rx:cell*.08,
          fill:["#466071","#486b80","#587c90","#557182"][(y+2*x+depth)%4]},inside);
        if(marked&&y===2&&x===2){
          cue=rect.cloneNode(false);
          cue.setAttribute("fill","#b6e6fe");
          inside.append(cue);
        }
      }
      return (arrival,lit)=>{
        g.setAttribute("transform","translate("+cx+" "+(cy+7*(1-arrival))+") scale("+(.86+.14*arrival)+")");
        g.setAttribute("opacity",arrival);
        if(cue)cue.setAttribute("opacity",lit);
      };
    }
    const trunkX=leaves[3]+small*.9;
    const joins=[], tallies=[], outgoing=[];
    rowY.forEach((y,i)=>{
      leaves.forEach((x,j)=>{
        const appear=1.42+i*.32+j*.12;
        const drawTile=tile(x,y,small,0,i===0&&j===0);
        tallies.push(t=>drawTile(ease(t,appear,appear+.34),ease(t,2.47,3.15)));
        const yJoin=y+small*.68;
        const draw=wire([[x,y+small*.53],[x,yJoin],[trunkX,yJoin]],"#7196af",1.8,art,false);
        joins.push(t=>draw(ease(t,2.10+i*.38+j*.06,3+i*.38+j*.06)));
      });
      const merge=wire([[trunkX,y+small*.68],[trunkX+15,y+small*.68],[px-mid,y],[px-mid*.62,y]],cold,2.5);
      const start=3.22+i*.38, parent=tile(px,y,mid,1,i===0);
      joins.push(t=>merge(ease(t,start,start+.43)));
      tallies.push(t=>parent(ease(t,start+.43,start+.76),ease(t,4.12,4.55)));
      const toRoot=wire([[px+mid*.67,y],[px+mid*1.08,y],[rx-big*.93,oy]],cold,2.3,art,false);
      joins.push(t=>toRoot(ease(t,4.65+i*.20,5.48+i*.15)));
    });
    const arrive=wire([[rx-big*.93,oy],[rx-big*.55,oy]],"#b9dbf0",2.4);
    const root=tile(rx,oy,big,2,true);
    const leave=wire([[rx+big*.74,oy],[readX-(compact?20:43),oy]],cold,2.5);
    const n=compact?12:23;
    for(let i=0;i<3;i++)outgoing.push(element("rect",{x:readX+(i-1)*(n+4)-n/2,y:oy-n/2,width:n,height:n,rx:3,fill:i?"#709db7":"#b9e5f8",stroke:cold}));
    const labelY=compact?897:954;
    const layerNames=[[mix(leaves[0],leaves[3],.5),"Short-4",1.2],[px,"Long-16",3.68],[rx,"Long-64",6.26],[readX,"Readout",7.14]]
      .map(([x,val,on])=>[text(x,compact&&val==="Readout"?oy-44:labelY,val,compact?23:31,{fill:cold}),on]);
    const branchX=compact?211:351, evidenceX=compact?235:247;
    const stemY=compact?390:411;
    const source=wire([[evidenceX,stemY],[evidenceX,boundary-5],[branchX,boundary-5],[branchX,sy],[first-slot*.72,sy]],cold,2.3);
    const also=wire([[branchX,sy],[branchX,rowY[0]],[leaves[0]-small*.6,rowY[0]]],cold,2.3);
    const via=[[leaves[0],rowY[0]+small*.53],[leaves[0],rowY[0]+small*.68],[trunkX+15,rowY[0]+small*.68],[px-mid,rowY[0]],[px,rowY[0]],[px+mid*1.08,rowY[0]],[rx-big*.93,oy],[rx,oy],[readX,oy]];
    const route=element("path",{d:via.map(([x,y],i)=>(i?"L":"M")+x+" "+y).join(" "),fill:"none",stroke:"none"});
    const len=route.getTotalLength(),packet=element("circle",{r:compact?4:6,fill:"#e8f6fc"});
    return p=>{
      const t=p*12.8+.13; let active=0;
      events.forEach((e,i)=>{if(t>=e[3])active=i;});
      shots.forEach(({group,advance,focusShot,advanceFocus},i)=>{
        const e=events[i];advance(t);
        group.setAttribute("opacity",.22+.78*ease(t,e[3]-.13,e[4]-.28));
        if(focusShot){focusShot.setAttribute("opacity",Number(i===active));if(i===active)advanceFocus(t);}
      });
      if(currentLabel)currentLabel.textContent=events[active][0];
      const span=4*ease(t,1.55,4.54,.82);
      bracket.setAttribute("x",first-slot/2-8+span*spacing);
      slots.forEach((node,i)=>{
        const entered=i<4?1:ease(t,1.55+(i-4)*.51,1.88+(i-4)*.51);
        node.setAttribute("opacity",entered);
        node.setAttribute("fill",i===0?"#95c3e0":i>=span-.3&&i<=span+3.1?greyBlue:"#344c56");
      });
      early.setAttribute("opacity",ease(t,1.32,1.61));
      out.setAttribute("opacity",ease(t,4.37,4.68));
      source(ease(t,.53,1.36));also(ease(t,1.45,2.62));
      joins.forEach(draw=>draw(t));tallies.forEach(draw=>draw(t));
      arrive(ease(t,5.95,6.25));root(ease(t,6.23,6.56),1);leave(ease(t,6.38,7.12));
      outgoing.forEach((node,i)=>node.setAttribute("opacity",ease(t,7.1+i*.055,7.36+i*.055)));
      layerNames.forEach(([node,on])=>node.setAttribute("opacity",ease(t,on,on+.31)));
      const travel=ease(t,5.10,8.55),pt=route.getPointAtLength(len*travel);
      packet.setAttribute("cx",pt.x);packet.setAttribute("cy",pt.y);
      packet.setAttribute("opacity",travel>0&&travel<1&&Math.abs(pt.x-px)>mid*.55&&Math.abs(pt.x-rx)>big*.52?1:0);
    };
  };
})();
