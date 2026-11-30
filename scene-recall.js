// Port of the film's Board.grid, Board.writer, Board.decoder and vector_scenes timelines.
// Coordinates on desktop are the original 1920 × 1080 drawing units. No movie frames are used.
(() => {
  const scenes = window.memTttScenes ||= {};
  const white='#fff', ink='#222222', grey='#5C636A', blue='#2F6898', navy='#1F3B5E';
  const amber='#9E5D29', sage='#4E7D5E', mint='#F1F6F2';
  const palette={visual:[blue,'#78A1C6','#EEF4F9'],action:[amber,'#D99B5E','#FAF2E8']};
  const clamp=t=>Math.max(0,Math.min(1,t));
  const lerp=(a,b,t)=>a+(b-a)*t;
  function ramp(t,a,b) {
    const x=clamp((t-a)/(b-a));
    return x*x*x*(10+x*(-15+6*x));
  }
  function blend(a,b,t) {
    const rgb=[1,3,5].map(i=>Math.round(lerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),t)));
    return 'rgb('+rgb.join(',')+')';
  }
  const pair=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
  const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);

  function board(s) {
    const layer=s.el('g',{transform:'scale('+(s.compact?.4:25/48)+')','data-film-board':''});
    const group=(attributes={},parent=layer)=>s.el('g',attributes,parent);
    const rect=(x,y,w,h,fill,stroke,weight,r,parent)=>s.el('rect',
      {x,y,width:w,height:h,rx:r,fill,stroke,'stroke-width':weight},parent);
    function label(x,y,value,nominal,color=ink,bold=false,align='middle',parent=layer,italic=false) {
      // Board.txt positions from cap height; ReportLab's Helvetica Neue text has no pair kerning.
      const size=nominal*(bold?1.36:1.38);
      const n=s.label(x,y+.75*size,value,{
        fill:color,'text-anchor':align,'font-size':size,'font-weight':bold?500:400,
        'font-style':italic?'italic':'normal','xml:space':'preserve',
        style:'font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;font-kerning:none;letter-spacing:0;white-space:pre'
      },parent);
      return n;
    }
    return {s,layer,group,rect,label};
  }

  function roundedRoute(points) {
    if(points.length<3)return points;
    const route=[points[0]];
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1],v=points[i],b=points[i+1],first=distance(a,v),last=distance(v,b);
      if(first<1e-7||last<1e-7)continue;
      const radius=Math.min(10,first*.22,last*.22);
      const start=pair(v,a,radius/first),end=pair(v,b,radius/last);
      route.push(start);
      for(let j=1;j<=8;j++){
        const t=j/8;
        route.push(pair(pair(start,v,t),pair(v,end,t),t));
      }
    }
    route.push(points.at(-1));
    return route;
  }
  function linePrefix(points,length) {
    const result=[points[0]];
    for(let i=1;i<points.length&&length>1e-6;i++){
      const prior=points[i-1],next=points[i],segment=distance(prior,next);
      if(segment<1e-7)continue;
      result.push(length>=segment?next:pair(prior,next,length/segment));
      length-=segment;
    }
    return result;
  }
  function connector(b,parent,color,width,arrow=true,dash=false,factor=1) {
    const g=b.group({},parent);
    const line=b.s.el('path',{fill:'none',stroke:color,'stroke-width':width*factor,'stroke-linecap':'butt','stroke-linejoin':'round'},g);
    if(dash)line.setAttribute('stroke-dasharray',(7*factor)+' '+(5*factor));
    const tip=arrow?b.s.el('path',{fill:color,stroke:'none'},g):null;
    return (points,amount)=>{
      g.setAttribute('visibility',amount>0?'visible':'hidden');
      if(amount<=0)return;
      const route=roundedRoute(points),length=route.slice(1).reduce((n,p,i)=>n+distance(p,route[i]),0)*amount;
      const head=arrow?13*factor*ramp(amount,.92,1):0;
      const shaft=linePrefix(route,Math.max(0,length-head)),prefix=linePrefix(route,length);
      line.setAttribute('d','M '+shaft.map(p=>p.join(' ')).join(' L '));
      if(!tip)return;
      tip.setAttribute('visibility',head>0&&prefix.length>1?'visible':'hidden');
      if(head<=0||prefix.length<2)return;
      const [x,y]=prefix.at(-1),prev=prefix.at(-2),angle=Math.atan2(y-prev[1],x-prev[0]);
      const dx=Math.cos(angle),dy=Math.sin(angle),bx=x-dx*head,by=y-dy*head,side=.38*head;
      tip.setAttribute('d','M '+x+' '+y+' L '+(bx-dy*side)+' '+(by+dx*side)+' L '+(bx+dy*side)+' '+(by-dx*side)+' Z');
    };
  }

  function grid(b,stream,depth,attrs={},parent=b.layer) {
    const [dark,mid,base]=palette[stream],border=stream==='visual'&&depth?navy:dark;
    const g=b.group(attrs,parent),slabs=[];
    // Board.grid offsets each sheet by 7.5% and outlines each of the 16 tokens separately.
    for(let i=depth;i>0;i--)slabs.push(b.rect(-50+7.5*i,-50+7.5*i,100,100,blend(base,mid,.25+.15*i),border,1.5,5.8,g));
    const face=b.rect(-50,-50,100,100,white,border,1.9,6,g),tiles=b.group({stroke:border},g);
    const pad=7.4,gap=3.1,cell=(100-2*pad-3*gap)/4;
    let traced,tracedBase;
    for(let r=0;r<4;r++)for(let c=0;c<4;c++){
      const color=blend(base,mid,.25+.11*((r+2*c)%4));
      const node=b.s.el('rect',{x:-50+pad+c*(cell+gap),y:-50+pad+r*(cell+gap),
        width:cell,height:cell,rx:2.2,fill:color},tiles);
      if(r===2&&c===1){traced=node;tracedBase=color.match(/\d+/g).map(Number);node.setAttribute('data-traced-cell','3,2');}
    }
    let lastSize=-1,lastHighlight=-1;
    const target=(depth?navy:blue).slice(1).match(/../g).map(v=>parseInt(v,16));
    return (x,y,size,opacity,highlight=0)=>{
      g.setAttribute('opacity',opacity);
      g.setAttribute('transform','translate('+x+' '+y+') scale('+size/100+')');
      if(size!==lastSize){
        const ratio=100/Math.max(1,size);
        face.setAttribute('stroke-width',Math.max(1.5*ratio,1.9));
        slabs.forEach(node=>node.setAttribute('stroke-width',Math.max(1.5*ratio,1.5)));
        tiles.setAttribute('stroke-width',Math.max(.65*ratio,.9));
        lastSize=size;
      }
      if(highlight!==lastHighlight){
        traced.setAttribute('fill','rgb('+tracedBase.map((v,i)=>Math.round(lerp(v,target[i],highlight))).join(',')+')');
        lastHighlight=highlight;
      }
    };
  }

  function writer(b,stream,attrs={},parent=b.layer) {
    const [,mid,base]=palette[stream],g=b.group(attrs,parent);const size=104;
    const margin=size*.068,available=size-2*margin,cell=available/3,gap=.8;
    b.rect(-size/2,-size/2,size,size,white,'none',0,size*.11,g);
    for(let r=0;r<3;r++)for(let c=0;c<3;c++){
      b.rect(-size/2+margin+c*cell+gap/2,-size/2+margin+r*cell+gap/2,cell-gap,cell-gap,
        blend(base,mid,.42+.15*((r+2*c)%4)),'none',0,size*.009,g);
    }
    b.rect(-52,-52,104,104,'none',ink,104*.032,104*.11,g);
    // figures/src/diagram.py::bolt, the polygon used on the film's writer plates.
    const bolt=[[.56,1],[.16,.44],[.44,.44],[.30,0],[.8,.60],[.52,.60],[.74,1]];
    const pts=bolt.map(([x,y])=>[(x-.48)*.62*size,-(y-.5)*.62*size]);
    b.s.el('path',{d:'M '+pts.map(p=>p.join(' ')).join(' L ')+' Z',fill:white,stroke:ink,
      'stroke-width':size*.021,'stroke-linejoin':'round'},g);
    return (x,y,w,opacity=1)=>{
      g.setAttribute('transform','translate('+x+' '+y+') scale('+w/size+')');
      g.setAttribute('opacity',opacity);
    };
  }

  // These three stroked contours were exported from Board.trace(..., 107, 70, 1.55) in the production PDF.
  const commandPaths = [
    "M -43.87 -30.8 L -41.02 -30.61 C -40.48 -30.57 -39.95 -30.49 -39.43 -30.37 L -37.36 -29.89 C -36.83 -29.77 -36.3 -29.61 -35.79 -29.41 L -33.71 -28.6 C -33.17 -28.39 -32.65 -28.15 -32.14 -27.89 L -30.05 -26.78 C -29.51 -26.5 -28.99 -26.19 -28.48 -25.86 L -26.4 -24.51 C -25.86 -24.16 -25.33 -23.8 -24.82 -23.42 L -22.74 -21.87 C -22.2 -21.48 -21.68 -21.07 -21.16 -20.65 L -19.08 -18.98 C -18.55 -18.55 -18.02 -18.11 -17.49 -17.67 L -15.43 -15.94 C -14.89 -15.49 -14.36 -15.05 -13.82 -14.6 L -11.76 -12.87 C -11.23 -12.43 -10.7 -12 -10.16 -11.57 L -8.09 -9.91 C -7.57 -9.49 -7.04 -9.09 -6.51 -8.69 L -4.42 -7.16 C -3.91 -6.79 -3.39 -6.43 -2.85 -6.08 L -0.76 -4.75 C -0.25 -4.43 0.27 -4.12 0.8 -3.85 L 2.89 -2.77 C 3.4 -2.5 3.92 -2.27 4.46 -2.07 L 6.54 -1.29 C 7.05 -1.1 7.58 -0.94 8.12 -0.82 L 10.18 -0.37 C 10.71 -0.26 11.24 -0.19 11.77 -0.16 L 13.82 -0.05 C 14.36 -0.02 14.89 -0.04 15.42 -0.1 L 17.47 -0.34 C 18.01 -0.4 18.54 -0.51 19.06 -0.65 L 21.13 -1.23 C 21.67 -1.38 22.19 -1.56 22.7 -1.78 L 24.79 -2.68 C 25.32 -2.91 25.84 -3.17 26.35 -3.46 L 28.44 -4.64 C 28.98 -4.94 29.5 -5.27 30.01 -5.61 L 32.1 -7.03 C 32.63 -7.39 33.16 -7.77 33.67 -8.16 L 35.75 -9.75 C 36.29 -10.16 36.82 -10.58 37.34 -11 L 39.41 -12.7 C 39.95 -13.14 40.48 -13.58 41.01 -14.02 L 43.87 -16.43",
    "M -43.87 -1.28 L -41.01 0.91 C -40.48 1.31 -39.95 1.72 -39.41 2.12 L -37.35 3.68 C -36.82 4.08 -36.29 4.47 -35.75 4.85 L -33.68 6.34 C -33.16 6.71 -32.63 7.07 -32.1 7.42 L -30.02 8.77 C -29.5 9.1 -28.98 9.41 -28.44 9.71 L -26.36 10.87 C -25.85 11.15 -25.32 11.41 -24.79 11.65 L -22.71 12.56 C -22.19 12.79 -21.67 12.98 -21.13 13.15 L -19.06 13.78 C -18.54 13.94 -18.01 14.07 -17.47 14.15 L -15.42 14.48 C -14.89 14.57 -14.36 14.61 -13.82 14.62 L -11.77 14.64 C -11.24 14.64 -10.7 14.61 -10.17 14.53 L -8.12 14.24 C -7.58 14.16 -7.05 14.05 -6.53 13.9 L -4.46 13.3 C -3.92 13.15 -3.4 12.96 -2.89 12.74 L -0.8 11.86 C -0.27 11.63 0.26 11.38 0.77 11.1 L 2.85 9.97 C 3.39 9.68 3.91 9.37 4.43 9.05 L 6.51 7.72 C 7.04 7.38 7.57 7.02 8.09 6.65 L 10.16 5.18 C 10.7 4.8 11.23 4.41 11.76 4.02 L 13.82 2.47 C 14.36 2.06 14.89 1.66 15.42 1.25 L 17.48 -0.32 C 18.01 -0.73 18.55 -1.13 19.08 -1.53 L 21.15 -3.07 C 21.67 -3.47 22.2 -3.85 22.74 -4.22 L 24.81 -5.67 C 25.33 -6.04 25.86 -6.38 26.4 -6.72 L 28.48 -8.02 C 28.99 -8.34 29.51 -8.64 30.05 -8.92 L 32.13 -10.01 C 32.65 -10.28 33.17 -10.52 33.71 -10.73 L 35.79 -11.57 C 36.3 -11.78 36.83 -11.95 37.36 -12.1 L 39.43 -12.64 C 39.95 -12.78 40.48 -12.88 41.02 -12.95 L 43.87 -13.28",
    "M -43.87 27.32 L -41.01 27.74 C -40.48 27.82 -39.95 27.87 -39.41 27.89 L -37.36 27.96 C -36.83 27.98 -36.29 27.97 -35.76 27.93 L -33.71 27.77 C -33.17 27.73 -32.64 27.65 -32.11 27.55 L -30.05 27.16 C -29.51 27.06 -28.98 26.93 -28.46 26.78 L -26.4 26.17 C -25.86 26.02 -25.33 25.84 -24.81 25.64 L -22.74 24.84 C -22.2 24.63 -21.67 24.41 -21.15 24.17 L -19.08 23.21 C -18.55 22.96 -18.02 22.7 -17.49 22.43 L -15.43 21.35 C -14.89 21.07 -14.36 20.79 -13.83 20.49 L -11.77 19.34 C -11.24 19.04 -10.7 18.74 -10.17 18.44 L -8.11 17.26 C -7.58 16.95 -7.04 16.65 -6.51 16.34 L -4.45 15.18 C -3.92 14.88 -3.39 14.59 -2.85 14.3 L -0.79 13.2 C -0.26 12.92 0.27 12.64 0.8 12.39 L 2.87 11.38 C 3.39 11.13 3.92 10.9 4.46 10.67 L 6.53 9.82 C 7.05 9.6 7.58 9.41 8.12 9.23 L 10.18 8.56 C 10.71 8.39 11.24 8.25 11.77 8.12 L 13.83 7.66 C 14.36 7.54 14.89 7.45 15.43 7.39 L 17.48 7.15 C 18.01 7.09 18.55 7.06 19.08 7.05 L 21.13 7.05 C 21.67 7.05 22.2 7.08 22.73 7.14 L 24.79 7.37 C 25.32 7.43 25.85 7.51 26.38 7.63 L 28.44 8.09 C 28.98 8.21 29.51 8.35 30.03 8.52 L 32.1 9.18 C 32.63 9.36 33.16 9.55 33.68 9.76 L 35.75 10.61 C 36.29 10.83 36.82 11.07 37.34 11.32 L 39.41 12.31 C 39.95 12.57 40.48 12.84 41 13.12 L 43.87 14.65"
  ];
  function trace(b,x,y,w,parent) {
    const g=b.group({transform:'translate('+x+' '+y+') scale('+w/107+')'},parent);
    b.rect(-53.5,-35,107,70,white,amber,1.4,9.63,g);
    const colors=[amber,'#D99B5E','#838789'];
    return commandPaths.map((d,i)=>b.s.el('path',{d,fill:'none',stroke:colors[i],
      'stroke-width':1.712,'stroke-linecap':'butt','stroke-linejoin':'round','data-command-trace':''},g));
  }

  // A native object fades at its first authored appearance, using the film's C2 reveal, then holds.
  const appear=(t,at)=>ramp(t,at-.008,at+.232);

  scenes.hierarchy = s=>{
    const b=board(s),mobile=s.compact;
    const wiring=b.group({'aria-hidden':'true'});
    const leaves=Array.from({length:16},(_,i)=>grid(b,'visual',0,{'data-short':i+1}));
    const parents=Array.from({length:4},(_,i)=>grid(b,'visual',1,{'data-long':i+1}));
    const root=grid(b,'visual',2,{'data-root':64});
    const stems=leaves.map(()=>connector(b,wiring,blue,mobile?2.8:2.1,false));
    const collectors=parents.map(()=>connector(b,wiring,blue,mobile?2.8:2.2));
    const longStems=parents.map(()=>connector(b,wiring,navy,mobile?2.8:2,false));
    const rootStem=connector(b,wiring,navy,mobile?2.9:2.35);
    const names=b.group({});
    const size=mobile?1.27:1;
    const shortName=b.label(0,0,'Short-4',29*size,blue,true,'middle',names);
    const middleName=b.label(0,0,'Long-16',26*size,navy,true,'middle',names);
    const same=b.label(0,0,'Same position',24*size,blue,false,'middle',names);
    const rootX=mobile?519:952.5,rootY=mobile?937:720;
    const rootName=b.label(rootX,mobile?1062:825,'Long-64  ·  16 tokens',28*size,navy,true,'middle',names);
    const carryLabel=b.label(0,0,'Short-4',27*size,blue,true,'middle');
    function at(n,x,y){n.setAttribute('transform','translate('+x+' '+y+')');}
    return progress=>{
      const t=Math.min(progress*11.1,9.5-1/30)+1/30,globalTime=t+22;
      const zoom=ramp(t,4.6,6.25),highlight=ramp(t,.7,1.7);
      const carry=ramp(globalTime,20.67,22.91),context=ramp(globalTime,21.96,22.85);
      const leafSize=lerp(mobile?145:132,mobile?72:68,zoom);
      const longSize=lerp(mobile?155:148,mobile?100:94,zoom);
      const rootSize=mobile?147:132;
      const xs=[],ys=[],mx=[],my=[],joint=[];
      for(let n=0;n<16;n++){
        const family=Math.floor(n/4),j=n%4;
        const finalX=mobile?72+110*j+(family%2)*522:135+n*109;
        const finalY=mobile?178+339*Math.floor(family/2):186;
        xs[n]=n<4?lerp((mobile?137:365)+j*(mobile?260:365),finalX,zoom):finalX;
        ys[n]=n<4?lerp(mobile?287:250,finalY,zoom):finalY;
        const birth=n<4?.44+.23*(n-1):6.14+(n-4)*.036;
        const grown=n>0&&n<4?ramp(t,birth,birth+.38):1;
        let x=xs[n]+12*(1-grown),y=ys[n],tileSize=Math.max(2,leafSize*grown);
        if(n===0 && globalTime<22.91){
          const start=mobile?[625,320]:[1570,272];
          x=lerp(start[0],xs[0],carry);y=lerp(start[1],ys[0],carry)-30*Math.sin(Math.PI*carry);
          tileSize=lerp(148,leafSize,carry);
          at(carryLabel,x,y+tileSize/2+30);
        }
        const opacity=n===0?1:context*appear(t,n<4?birth+.067:birth);
        leaves[n](x,y,tileSize,opacity,highlight);
      }
      carryLabel.setAttribute('opacity',1-ramp(globalTime,21.38,22.48));
      for(let i=0;i<4;i++){
        const finalX=mobile?237+522*(i%2):298.5+i*436;
        const finalY=mobile?340+339*Math.floor(i/2):451;
        mx[i]=i===0?lerp(mobile?527:912,finalX,zoom):finalX;
        my[i]=i===0?lerp(mobile?598:555,finalY,zoom):finalY;
        const endY=my[i]-longSize*.54-10;
        joint[i]=[mx[i],endY-32];
        for(let j=0;j<4;j++){
          const n=4*i+j,startY=ys[n]+leafSize/2+9;
          const f=i===0?ramp(t,1.75+.09*j,3.60+.05*j):ramp(t,6.38+(i-1)*.18,7.06+(i-1)*.16);
          stems[n]([[xs[n],startY],[xs[n],startY+16],joint[i]],f);
        }
        const arrival=i===0?3.77:7.22+(i-1)*.16;
        collectors[i]([joint[i],[mx[i],endY]],ramp(t,arrival-.17,arrival+.10));
        parents[i](mx[i],my[i],longSize,appear(t,arrival+.10),highlight);
      }
      let rootJoin=[rootX,rootY-113],rootPort=[rootX,rootY-79];
      if(mobile){rootJoin=[rootX,rootY-132];rootPort=[rootX,rootY-rootSize*.54-9];}
      for(let j=0;j<4;j++){
        const x=mx[j],y=my[j];
        let route=[[x,y+70],[x,y+87],rootJoin];
        if(mobile&&j<2){
          const elbow=rootX+(j===0?-45:45);
          route=[[x,y+66],[x,y+85],[elbow,y+129],[elbow,rootJoin[1]-30],rootJoin];
        }
        longStems[j](route,ramp(t,7.68+j*.07,8.39+j*.07));
      }
      rootStem([rootJoin,rootPort],ramp(t,8.62,8.87));
      root(rootX,rootY,rootSize,appear(t,8.89),highlight);
      rootName.setAttribute('opacity',appear(t,8.89));

      at(shortName,lerp(mobile?520:912,mobile?210:245,zoom),lerp(mobile?130:120,mobile?56:81,zoom));
      shortName.setAttribute('opacity',context);
      if(!mobile){
        // The original retreat is quadratic: its left anchor is itself travelling.
        const clearance=4*zoom*(1-zoom);
        at(middleName,lerp(mx[0],120,zoom)-12*clearance,lerp(my[0]+106,my[0]-10,zoom)+10*clearance);
        middleName.setAttribute('opacity',appear(t,3.90));
      }else if(zoom<.5){
        at(middleName,mx[0],my[0]+118);
        middleName.setAttribute('opacity',appear(t,3.90)*(1-ramp(t,4.60,4.87)));
      }else{
        // The camera moves the parent under its old caption. Change anchors only while the caption is clear.
        at(middleName,131,411);
        middleName.setAttribute('opacity',ramp(t,6.22,6.51));
      }
      const expanded=t>=6.25;
      at(same,mobile?(expanded?820:800):(expanded?1650:1649),mobile?(expanded?65:132):(expanded?82:229));
      same.setAttribute('opacity',expanded?appear(t,6.25):appear(t,.85)*(1-ramp(t,4.78,4.91)));
    };
  };

  scenes.recall=s=>{
    const b=board(s),mobile=s.compact;
    const context=b.group({}),wires=b.group({'aria-hidden':'true'},context),events=[];
    function fade(n,at){events.push(t=>n.setAttribute('opacity',appear(t,at)));}
    function edge(points,color,width,begin,end,head=true,dash=false){
      const paint=connector(b,wires,color,width,head,dash,mobile?1.12:1);
      events.push(t=>paint(points,ramp(t,begin,end)));
    }
    // Single-title vector outline from the film's own New York optical-size 52 / weight 500 title.
    const titleWidth=mobile?780:623;
    s.el('image',{href:'assets/scenes/recall-film-title.svg',x:mobile?44:83,y:mobile?40:48,width:titleWidth,height:titleWidth*37.75/623,
      preserveAspectRatio:'xMinYMin meet','aria-label':'Recall from demonstrations','data-vector-title':''},context);
    const frames=[60,140,250,410],frameX=mobile?[143,395,647,899]:[300,556,812,1068];
    const photoY=mobile?178:184,photoW=mobile?215:164,photoH=mobile?146:115;
    frames.forEach((step,i)=>{
      const x=frameX[i],g=b.group({'data-demo-step':step},context);
      const img=s.photo(x-photoW/2,photoY-photoH/2,photoW,photoH,'assets/scenes/demo-005-'+String(step).padStart(4,'0')+'.webp',g);
      img.setAttribute('style','clip-path:inset(0 round 8px)');
      const border=b.rect(x-photoW/2,photoY-photoH/2,photoW,photoH,'none','#8D959A',1.5,8,g);
      if(i===1)events.push(t=>{border.setAttribute('stroke',t>1.35?sage:'#8D959A');border.setAttribute('stroke-width',t>1.35?3.5:1.5);});
      fade(g,.10+i*.18);
    });
    const timestamp=b.label(frameX[1],mobile?266:254,'Earlier write τ',mobile?29:25,sage,true,'middle',context);
    fade(timestamp,1.30);
    if(!mobile){
      edge([[556,298],[556,299],[1582,299]],sage,2,2.84,4.12,false,true);
      edge([[1582,299],[1582,645]],sage,2,4.12,5.47,false,true);
    }else{
      // The outer supervision route supplies both recorded targets without crossing the writer icons.
      edge([[395,313],[1017,313],[1017,721]],sage,2,2.84,5.47,false,true);
      edge([[1017,721],[683,721]],sage,2,5.06,5.57,false,true);
      edge([[642,721],[370,721],[370,756]],sage,2.05,5.57,6.10,true,true);
      edge([[897,721],[897,756]],sage,2.05,5.57,6.10,true,true);
    }
    const carriers=[];
    ['visual','action'].forEach((stream,i)=>{
      const action=i===1,color=action?amber:blue,lane=b.group({'data-recall-lane':stream},context);
      const y=mobile?408:(action?645:436);
      const wx=mobile?(action?655:130):249,sx=mobile?(action?899:373):445;
      const dx=mobile?(action?785:250):722,dy=mobile?587:y;
      const px=mobile?(action?661:129):1050,tx=mobile?(action?897:370):1415;
      const oy=mobile?819:y, dw=mobile?320:278,dh=mobile?106:93;
      const g=b.group({},b.layer),icon=writer(b,stream,{},g);
      const wn=b.label(0,0,action?'Action writer':'Visual writer',mobile?28:23,color,true,'middle',g);
      carriers.push(t=>{
        const motion=ramp(t+43,41.85,44.16),size=lerp(147,mobile?112:104,motion);
        const x=lerp(mobile?wx+180:528,wx,motion);
        const sy=lerp(mobile?y-59:(action?573:279),y,motion)-7*Math.sin(Math.PI*motion);
        icon(x,sy,size);
        wn.setAttribute('transform','translate('+x+' '+(sy+size/2+19)+')');
      });
      edge([[wx+62,y],[sx-(mobile?48:52),y]],color,2.7,1.23+i*.18,1.73+i*.18);
      const summary=grid(b,stream,1,{},lane),summarySize=mobile?78:69;
      events.push(t=>summary(sx,y,summarySize,appear(t,1.75+i*.18)));
      if(mobile){
        edge([[sx,y+54],[sx,dy-102],[dx+dw/2+36,dy-82],[dx+dw/2+36,dy],[dx+dw/2+8,dy]],color,2.7,1.87+i*.21,2.96+i*.21);
      }else edge([[497,y],[569,y]],color,2.7,1.87+i*.21,2.96+i*.21);
      const tau=b.label(dx+(mobile?34:0),dy-(mobile?108:113),'τ',mobile?29:25,sage,true,'middle',lane);
      fade(tau,2.25+i*.36);
      edge([[dx,dy-(mobile?95:76)],[dx,dy-dh/2-9]],sage,2.2,2.73+i*.26,3.28+i*.31,true,true);
      const decoder=b.group({},lane);
      const box=b.rect(dx-dw/2,dy-dh/2,dw,dh,mint,sage,2.5,11,decoder);
      box.setAttribute('stroke-dasharray','8 5');
      b.label(dx,dy-(mobile?35:31),'Recall decoder',mobile?30:25,sage,true,'middle',decoder);
      b.label(dx,dy+(mobile?14:9),'D(m, τ)',mobile?24:19,sage,false,'middle',decoder,true);
      fade(decoder,3.35+i*.30);
      if(mobile){
        edge([[dx,dy+dh/2+7],[dx,dy+79],[px,dy+111],[px,oy-62]],sage,2.7,4.15+i*.28,5.78+i*.28);
      }else{
        edge([[875,y],[973,y]],sage,2.7,4.15+i*.28,5.78+i*.28);
        edge([[1582,y],[1490,y]],sage,2.05,4.64+i*.83,5.27+i*.83,true,true);
      }
      for(const [j,x] of [px,tx].entries()){
        const card=b.group(j?{'data-recall-target':stream}:{'data-recall-output':stream},lane);
        if(action)trace(b,x,oy,mobile?138:107,card);
        else grid(b,'visual',0,{},card)(x,oy,mobile?108:86,1);
        const text=j?(action?(mobile?'Commands at τ':'Executed chunk at τ'):'VLM features at τ'):'Recalled';
        b.label(x,oy+(mobile?73:64),text,mobile?(j?24:25):(j?25:22),j?color:grey,!!j,'middle',card);
        fade(card,5.80+i*.28);
      }
      const vs=b.label(mobile?(px+tx)/2:1227,oy-5,'vs.',26,grey,false,'middle',lane);
      fade(vs,5.8+i*.28);
    });
    const footY=mobile?1015:835;
    const first=b.label(mobile?206:557,footY,'1   Train Short',mobile?28:29,blue,true,'middle',context);
    fade(first,7.20);
    edge(mobile?[[357,footY+14],[415,footY+14]]:[[708,846],[839,846]],grey,2.4,7.82,8.56);
    const second=b.label(mobile?703:1103,footY,'2   Fit Long with Short frozen',26,navy,true,'middle',context);
    fade(second,8.58);
    edge(mobile?[[706,1072],[706,1093]]:[[1362,850],[1457,850]],navy,2.3,8.68,9.06);
    for(const [i,stream] of ['visual','action'].entries()){
      const stamp=writer(b,stream,{},context);
      events.push(t=>stamp(mobile?653+i*103:1504+i*107,mobile?1130:850,mobile?62:68,appear(t,9.08+i*.14)));
    }
    return progress=>{
      // The 110.267 s excerpt opens on frame 3309 of the 30 fps source.
      const t=Math.min(progress*11.033,9.766-1/30)+9/30;
      context.setAttribute('opacity',ramp(t+43,42.03,44.10)*(1-ramp(t+43,52.95,53.63)));
      events.forEach(update=>update(t));
      carriers.forEach(update=>update(t));
    };
  };
})();
