'use strict';
// Logical distances in centimetres through the Watcom REAL*4 interface.
function winDecade(x,y,offset,exponent){
  const f=Math.fround;
  x=f(x);y=f(y);
  return [['M',x,y],['L',f(x+0.25),y],['T',f(x+f(-1.3)),y,'10',0],
    ['T',f(x+f(-0.8)),f(y+f(offset)),String(exponent).padStart(2),0],['M',x,y]];
}
// PLCUR1 returns to the lower axis at a nonpositive sample. Crossing
// the plotting window interpolates log concentration, never raw dose.
function winCurve(xs,values,a,b,top,n,boundary=-1){
  const commands=[],f=Math.fround,unit=f((b-a)/14.75),decade=f(n/16);
  let last=null,pen=null,gap=false;
  const emit=(kind,x,y)=>{
    const point=[f(x),f(y)];
    if(kind!=='M'||!pen||pen[0]!==point[0]||pen[1]!==point[1])commands.push([kind,...point]);
    pen=point;
  };
  const inside=([x,y])=>x>=2.125&&x<=16.875&&y>=3.5&&y<=19.5;
  for(let j=0;j<xs.length;j++){
    if(j===boundary){last=null;gap=false;pen=null}
    const value=f(values[j]),x=f(2.125+f(xs[j]-a)/unit);
    if(!(value>0)||!Number.isFinite(x+value)){
      if(last&&inside(last))emit('L',last[0],3.5);
      last=null;pen=null;gap=true;
      continue;
    }
    const y=f(3.5+(Math.log10(value)-top+n)/decade);
    if(!last){
      if(inside([x,y])){
        if(gap)emit('M',x,3.5);
        emit(gap?'L':'M',x,y);
      }
    }else{
      const [u,v]=last,dx=x-u,dy=y-v;
      let lo=0,hi=1;
      for(const [p,q] of [[-dx,u-2.125],[dx,16.875-u],[-dy,v-3.5],[dy,19.5-v]]){
        if(p<0)lo=Math.max(lo,q/p);
        else if(p>0)hi=Math.min(hi,q/p);
        else if(q<0)hi=-1;
      }
      if(lo<=hi){
        emit('M',u+dx*lo,v+dy*lo);
        emit('L',u+dx*hi,v+dy*hi);
      }else pen=null;
    }
    last=[x,y];gap=false;
  }
  return commands;
}
// PLCUR at 48567. The control sheet fixes the COMMON origin at (14,16).
function winLegend(slot,name,outside){
  const f=Math.fround;
  const x=outside?2+6*((slot-1)%3):14;
  const base=outside?18.7-.75*Math.floor((slot-1)/3):16-slot*f(.6);
  const left=f(x+f(-.8)),y=f(base+3);
  return [['M',left,y],['L',f(x+f(.8)),y],['M',left,y],['T',x+1,f(base+f(2.8)),name,0]];
}
// PENPATH screen patterns in multiples of 0.08 cm. Ignore redundant
// zero-length movements made by UPLOT at some segment boundaries.
function winDash(lines,index){
  const pattern=[null,[1,2],[6,7],[7,4,1,4],[7,4,1,4,1,4],[5,2],[10,4],[1,4,4,4],[1,5]][index%9];
  if(!pattern)return lines;
  const out=[];
  let phase=0,remaining=0,x,y;
  for(const [op,u,v] of lines){
    if(op==='M'){
      phase=0;remaining=pattern[0]*.08;
      out.push([op,u,v]);
    }else{
      const length=Math.hypot(u-x,v-y);
      let at=0;
      while(at<length){
        const step=Math.min(remaining,length-at);
        at+=step;
        remaining-=step;
        out.push([phase%2?'M':'L',x+(u-x)*at/length,y+(v-y)*at/length]);
        if(remaining<1e-9){
          phase=(phase+1)%pattern.length;
          remaining=pattern[phase]*.08;
        }
      }
    }
    x=u;y=v;
  }
  return out;
}
function winOverlaySample(){
  const sample=y=>({x:[0,1,2,3,4],curves:[{symbol:'B',y}],title:'ICECREM',decades:4,plotStyle:{REPMAX:1e18}});
  return [sample([1e15,1e16,1e17,1e16,1e15]),sample([1e17,1e16,1e15,1e16,1e17])];
}
function winCommands(r,outside=false,second=null,dashed=false){
  const layers=second?[r,second]:[r];
  const test=!r,commands=[['M',.25,.25],['L',19.25,.25],['L',19.25,24.25],['L',.25,24.25],['L',.25,.25],
    ['M',2.125,3.5],['L',16.875,3.5],['L',16.875,19.75],['T',2.125,outside?23:21,test?'ICECREM':String(r.title||'ICECREM').slice(0,37),0],
    ['T',1,10,'cm-3',1]];
  const n=test?4:Math.max(1,Math.min(16,r.decades||6));
  let top=18;
  if(r){
    let peak=1;
    for(const layer of layers)for(const c of layer.curves)for(const v of c.y)peak=Math.max(v,peak);
    top=Math.ceil(Math.log10(r.plotStyle?.REPMAX||peak));
  }
  for(let j=0;j<=n;j++)commands.push(...winDecade(2.125,3.5+16*j/n,16/n<1?.2:.4,top-n+j));
  if(test){
    commands.push(...winCurve([0,1,2,3,4,5,6],[1e15,1e16,-1e16,1e17,1e16,0,1e15],0,6,18,4));
    commands.push(...winCurve([0,1,2,3,4],[1e15,1e16,1e17,1e16,1e15],.5,3.5,18,4));
    commands.push(['M',14,14],['L',14,19.5]);
    ['BORON','PHOSPHORUS','ANTIMONY','ARSENIC','GALLIUM','ALUMINIUM'].forEach((name,i)=>
      commands.push(...winLegend(i+1,name,outside)));
  }
  if(r){
    const [a,b]=r.window||[0,r.x.at(-1)];
    commands.push(['M',2.125,3.5],['L',2.125,19.75],['L',16.875,19.75]);
    for(let j=0;j<=4;j++)commands.push(['T',1.75+14.75*j/4,2.3,Number((a+(b-a)*j/4).toPrecision(3)).toString(),0]);
    commands.push(['T',8,1,'x [µm]',0]);
    const labels=[];
    let i=0;
    for(const layer of layers)for(const c of layer.curves){
      labels.push((second?(layer===r?'A ':'B '):'')+c.symbol);
      commands.push(['P',++i]);
      commands.push(...winDash(winCurve(layer.x,c.y,a,b,top,n,layer.no),dashed?i:0));
    }
    labels.forEach((name,j)=>{
      let legend;
      if(outside&&labels.length>6){
        const x=.7+3*(j%6),y=21.7-.75*Math.floor(j/6);
        legend=[['M',x,y],['L',x+.85,y],['M',x,y],['T',x+1,y-.2,name,0]];
      }else legend=winLegend(j+1,name,outside);
      const label=legend.pop();
      commands.push(['P',j+1],...winDash(legend,dashed?j+1:0),label);
    });
  }
  return commands;
}
// PMOVE / PDRAW use two independent scale factors and truncate toward zero.
function winPlotter(commands){
  const lines=['IN;SP1;PU0,0;RO 90;'];
  const mapped=commands.map(command=>{
    const [op,x,y,text,rotate]=command;
    if(op==='P'){
      lines.push('SP'+(1+(x-1)%7)+';');
      return command;
    }
    const u=Math.trunc(Math.fround(x)*10000/25.125);
    const v=Math.trunc(Math.fround(y)*7000/Math.fround(17.6));
    lines.push((op==='L'?'PD':'PU')+String(u).padStart(5)+','+String(v).padStart(5)+';');
    if(op==='T'){
      const label=text.replace(/[\x00-\x1f\x7f]/g,' ');
      if(rotate)lines.push('DI0,1;');
      lines.push('LB'+label+'\x03');
      if(rotate)lines.push('DI1,0;');
    }
    return [op,u*25.125/10000,v*Math.fround(17.6)/7000,...command.slice(3)];
  });
  lines.push('SP0;');
  return {mapped,text:lines.join('\r\n')+'\r\n'};
}
function winVectorPage(settings,dpi,pen){
  const sizes={A4:[210,297],A3:[297,420],Letter:[215.9,279.4]};
  const [width,height]=settings.dir==='landscape'?[...sizes[settings.size]].reverse():sizes[settings.size];
  const margin=settings.margin,dot=25.4/dpi;
  const w=Math.floor((width-2*margin)*dpi/25.4),h=Math.floor((height-2*margin)*dpi/25.4);
  if(!(w>0&&h>0&&dpi>0&&pen>=0))throw RangeError('Win386');
  return {width,height,margin,dpi,w,h,dot,pen};
}
// PLOTER has already chosen the axes, markers, overlaid curves and pen paths.
// Fit its absolute HPGL coordinates directly. Replaying a GDI text call here
// would apply the Win386 text origin offset to each label a second time.
function winPlotterPage(scene,settings,dpi,pen){
  const page=winVectorPage(settings,dpi,pen);
  const {w,h,dot}=page;
  const [left,top,width,height]=scene.box;
  const mmPerUnit=Math.min(w/width,h/height)*dot;
  const origin=[(w*dot-width*mmPerUnit)/2-left*mmPerUnit,
                (h*dot-height*mmPerUnit)/2-top*mmPerUnit];
  const mm=([x,y])=>[origin[0]+x*mmPerUnit,origin[1]+y*mmPerUnit];
  const shapes=scene.marks.map(mark=>{
    const out={...mark,point:mm(mark.point)};
    if(mark.from)out.from=mm(mark.from);
    return out;
  });
  return {...page,mode:'plotter',mmPerUnit,origin,thickness:Math.max(dot,pen/10),
    strokes:scene.strokes,labels:scene.labels,angle:scene.angle,shapes};
}
// SCREEN=TRUE retains the two original REAL*4 coordinates per command.
// The compact representation never sends the solver's memory to the UI.
function* winScreenCommands({ops,xy,labels}){
  let label=0;
  for(let i=0;i<ops.length;i++){
    const op=ops[i],x=xy[i*2],y=xy[i*2+1];
    if(op==='T'||op==='V')yield ['T',x,y,labels[label++],op==='V'?1:0];
    else yield [op,x,y];
  }
}
function winScreenPage(screen,settings,dpi,mode){
  if(screen.overflow)throw RangeError('penSize');
  return winVector(winScreenCommands(screen),settings,dpi,mode,1,true);
}
function winVector(commands,settings,dpi,mode,pen,native=false){
  const {width,height,margin,w,h,dot}=winVectorPage(settings,dpi,pen);
  const palette=[0,255,65280,8323199,16744319,16711935,65535];
  // The original opens separate display and export DCs. The older control
  // trace uses a single dummy handle and stops before creating the fonts.
  const meta=native?2:1;
  const font=[70,16],unmappedPens=new Set();
  const sheet=[['CREATEMETAFILE',0],['CREATEMETAFILE',0],['SETWINDOWEXT',meta,2000,-2600],
    ['SETWINDOWORG',meta,-50,2550],...palette.map(color=>['CREATEPEN',0,pen,color])];
  if(native)for(const angle of [0,2700])
    sheet.push(['CREATEFONTINDIRECT',...font,angle,0,400,0,0,0,0,0,0,0,0,'']);
  const short=(v,offset=0)=>((Math.trunc(Math.fround(v)*100)+offset)<<16)>>16;
  let xmax=0,ymax=0;
  const primitives=[];
  function both(op,...args){
    primitives.push([op,1,...args],[op,2,...args]);
  }
  for(const [kind,x,y,text,rot] of commands){
    if(kind==='P'){
      if(!native)primitives.push(['P',x]);
      else if(x>=1&&x<=palette.length)both('SELECTOBJECT',x);
      else{
        // fnnwPen_ has only seven pen slots. For curves 8 and 9 the original
        // passes the first two LOGFONT words (70,16) to SelectObject.
        // Retain these calls but do not assume they selected valid pens.
        unmappedPens.add(x);
        both('SELECTOBJECT',font[x-8]??0);
      }
    }else if(kind==='T'){
      // Stable handles 1..7 denote the pens and 8..9 the two LOGFONTs.
      both('SELECTOBJECT',native?8+rot:0);
      const args=[short(x,rot?0:40),short(y,60),text];
      if(!native)args.push(rot);
      both('TEXTOUT',...args);
    }else{
      xmax=Math.max(xmax,Math.trunc(Math.fround(x))*100);
      ymax=Math.max(ymax,Math.trunc(Math.fround(y))*100);
      both(kind==='M'?'MOVETO':'LINETO',short(x),short(y));
    }
  }
  // fnplend_ adds one centimetre after the last primitive, before ShowPlotWnd_.
  if(native){xmax+=100;ymax+=100}
  const viewport=[['SETMAPMODE',1,8],['SETWINDOWEXT',1,xmax,ymax],['SETVIEWPORTEXT',1,w,-h],
    ['SETVIEWPORTORG',1,0,h],['SETBKMODE',1,1],['PLAYMETAFILE',1,3]];
  // The screen and metafile use different extents. Only fit mode adds
  // uniform scaling and centres the original metafile inside the margins.
  const uniform=Math.min(w/2000,h/2600);
  const sx=mode==='screen'?w/Math.max(1,xmax):uniform,sy=mode==='screen'?h/Math.max(1,ymax):uniform;
  const x0=mode==='screen'?0:(w-2000*sx)/2+50*sx;
  const y0=mode==='screen'?h:(h-2600*sy)/2+2550*sy;
  const thickness=(pen===0?1:Math.max(1,pen*Math.min(sx,sy)))*dot;
  const shapes=[];
  let previous=null,color=0,vertical=0;
  for(const [op,dc,x,y,text,rot] of primitives){
    if(op==='P'){color=palette[dc%7];continue}
    if(dc!==1)continue;
    if(op==='SELECTOBJECT'){
      if(x===8||x===9)vertical=x-8;
      else if(x>=1&&x<=7)color=palette[x-1];
      continue;
    }
    const point=[(x0+x*sx)*dot,(y0-y*sy)*dot];
    // Selecting a GDI pen changes the stroke but never the text colour.
    if(op==='TEXTOUT')shapes.push({point,text,rot:rot??vertical,color:native?0:color});
    else{
      if(op==='LINETO'&&previous)shapes.push({from:previous,point,color});
      previous=point;
    }
  }
  const job={width,height,margin,dpi,mode,pen,thickness,w,h,dot,sx,sy,sheet,viewport,primitives,shapes};
  if(native)job.screen={fontHeight:font[0],fontWidth:font[1],unmappedPens:[...unmappedPens]};
  return job;
}
if(typeof module!=='undefined')module.exports={winPlotter,winPlotterPage,winScreenPage,winDash,winOverlaySample,winCurve,winCommands,winVector,winDecade};
