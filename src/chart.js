const colors=['#215be4','#e16a19','#00947f','#8653d5','#c5326b','#598131','#167aaf','#8e513b'];
function stages(){
  const prev=$('stage').value,plots=result?.plots||[];
  labels=plots.map((r,i)=>markers[i]||tr('stage')+' '+(i+1));
  $('stage').innerHTML=(plots.length!==1?opt('all',tr('all')):'')+plots.map((r,i)=>opt(i,(i+1)+' · '+labels[i])).join('');
  if([...$('stage').options].some(o=>o.value===prev))$('stage').value=prev;
}
function selected(){
  const id=$('stage').value;
  const list=(result?.plots||[]).map((r,i)=>({...r,i}));
  if(id!=='all')return list.filter(r=>+id===r.i);
  const lastNew=list.findLastIndex(r=>r.output?.fresh);
  return list.filter(r=>r.i>=lastNew&&r.output?.screen!==false);
}
function series(plots,q=$('quantity').value){
  const items=[];
  for(const r of plots){
    if(q==='both'){
      const total=series([r],'total'),active=series([r],'active');
      items.push(...total,...active.map(c=>({...c,key:c.key+'-a',name:c.name+' · '+tr('active')})));
      continue;
    }
    if(q==='configured'){
      for(const [j,c] of plotCurves(r).entries()){
        const refs=r.refs.filter(v=>v.symbol===c.symbol&&v.active===!!c.active);
        const offset=result.plots.length-refs.length;
        items.push({...c,sign:r.curves.find(t=>t.symbol===c.symbol)?.sign,boundary:c.x===r.x?r.no:null,dash:c.active?'7,4':'',key:r.i+'-p'+j,color:colors[items.length%colors.length],
          refs:offset===0||offset===1?[refs[r.i-offset]].filter(Boolean):refs,
          name:((c.name==='electrons'||c.name==='holes')?tr(c.name):c.name)+(result.plots.length>1?' · '+labels[r.i]:'')});
      }
      continue;
    }
    if(q in units){
      if(r.electric&&!(r.electric.flags&2))items.push({key:r.i+'-0',x:r.x.slice(r.no),y:r.electric[q],refs:[],color:colors[r.i%colors.length],name:tr(q)+(result.plots.length>1?' · '+labels[r.i]:'')});
      continue;
    }
    const curves=q==='net'||q==='signedNet'?[{symbol:q==='net'?'|Nᴅ − Nᴀ|':'Nᴅ − Nᴀ',y:q==='net'?netDoping(r).map(Math.abs):netDoping(r)}]:r.curves;
    for(const [j,c] of curves.slice(0,r.plotStyle.NUCUR||curves.length).entries()){
      const key=r.i+'-'+j;
      const refs=r.refs.filter(s=>s.symbol===c.symbol&&s.active===(q==='active'));
      const offset=result.plots.length-refs.length;
      const matching=refs.length===result.plots.length||offset===1?[refs[r.i-offset]].filter(Boolean):refs;
      const fraction=q==='fraction',active=q==='active';
      const y=fraction?c.y.map((v,i)=>i>=r.no&&v>0?100*c.active[i]/v:null):active?c.active:c.y;
      items.push({key,x:r.x,y,first:active?r.no:0,sign:c.sign,dash:active?'7,4':'',boundary:r.no,refs:fraction?[]:matching,color:colors[(r.i*curves.length+j)%colors.length],
        name:c.symbol+(result.plots.length>1?' · '+labels[r.i]:'')});
    }
  }
  if(q==='configured'&&plots.at(-1)?.plotStyle.NUCUR)items.splice(0,Math.max(0,items.length-plots.at(-1).plotStyle.NUCUR));
  for(const [j,item] of items.entries())if(plots.at(-1)?.plotStyle['B/W-T']){
    item.color='#182337';item.dash=item.dash||['','12,3','2,4','8,3,2,3'][j%4];
  }
  return items;
}
let chartPointerFrame=0,chartPointerDelay=0;
function clearChartPointer(){
  if(chartPointerFrame)cancelAnimationFrame(chartPointerFrame);
  if(chartPointerDelay)clearTimeout(chartPointerDelay);
  chartPointerFrame=chartPointerDelay=0;
  $('tip').hidden=true;
  $('cursor').hidden=true;
}

function profileCursorIndex(xs,depth,ordered){
  if(!ordered)return xs.reduce((best,value,i)=>Math.abs(value-depth)<Math.abs(xs[best]-depth)?i:best,0);
  const firstAtLeast=value=>{
    let start=0,end=xs.length;
    while(start<end){
      const mid=(start+end)>>>1;
      if(xs[mid]<value)start=mid+1;else end=mid;
    }
    return start;
  };
  const next=firstAtLeast(depth);
  if(next===0||next<xs.length&&xs[next]-depth<depth-xs[next-1])return next;
  // Match the first point on ties, including repeated layer boundaries.
  return firstAtLeast(xs[next-1]);
}

function draw(){
  const canvas=$('canvas'),plots=selected();
  clearChartPointer();
  canvas.onpointermove=null;
  current=plots.at(-1);
  $('view').innerHTML=icon(table?'PLOT':'table');$('view').title=tr(table?'chart':'table');
  $('scale').disabled=['charge','phi'].includes($('quantity').value);
  if($('scale').disabled)log=false;
  $('scale').textContent=log?($('quantity').value==='signedNet'?'±log':'log'):'lin';
  $('export').disabled=!current||!!worker;
  $('analysis').disabled=!current;
  $('credit').textContent=tr('offline');
  $('metrics').innerHTML=$('legend').innerHTML='';
  $('compare').hidden=true;
  $('scale').hidden=table;
  studioDraw();resetMeasure();
  if(!current){canvas.textContent=tr(worker?'wait':'missing');return}
  const r=current,items=series(plots), visible=items.filter(s=>!hidden.has(s.key));
  const peak=Math.max(...r.curves.map(c=>Math.max(...c.y.slice(r.no))));
  const metrics=[['nodes',r.x.length],['dx',fmt(r.dx*1000,4)+' '+tr('nm')],['oxide',fmt(r.ox*1000,4)+' '+tr('nm')],['peak',exp(peak)+' '+tr('cm')]];
  const end=result.frames?.[r.frameCount-1];
  if(Number.isFinite(end?.pressureBar)&&Number.isFinite(end.durationMin)){
    metrics.push(['pressureResult',fmt(end.pressureBar,7)+' '+tr('pressureUnit')],['pressureTime',fmt(end.durationMin,7)+' '+tr('min')]);
  }
  $('metrics').innerHTML=metrics.map(([k,v])=>'<div><span>'+tr(k)+'</span><b>'+v+'</b></div>').join('');
  $('credit').textContent=r.reference?r.reference+'  ·  '+r.notes.filter(Boolean).join(' '):tr('offline');
  $('credit').title=$('credit').textContent;
  const quantity=$('quantity').value,unit=quantity==='fraction'?'%':units[quantity]||tr('cm');
  const signedLog=quantity==='signedNet'&&log,limit=quantity in units||quantity==='fraction'?0:profileOptions.measureFloor;
  if(!items.length){canvas.textContent=tr('noActive');return}
  if($('quantity').value==='active'&&!items.some(s=>s.y.some(y=>y>0))){
    canvas.textContent=tr('noActive');return;
  }
  if(table){
    if(['total','active'].includes(quantity))canvas.innerHTML='<table><thead><tr><th>#</th><th>'+tr('depth')+' ('+tr('um')+')</th>'+r.curves.map(c=>'<th>'+esc(c.symbol)+' ('+tr('cm')+')</th>').join('')+'</tr></thead><tbody>'+
      plots.map(a=>a.x.map((x,i)=>'<tr><td>'+(a.i+1)+'</td><td>'+x.toFixed(6)+'</td>'+series([a]).map(s=>'<td>'+(s.y[i]?.toExponential(6)??'—')+'</td>').join('')+'</tr>').join('')).join('')+'</tbody></table>';
    if(!['total','active'].includes(quantity)||plots.some(a=>a.curves.map(c=>c.symbol).join()!==r.curves.map(c=>c.symbol).join())){
      canvas.innerHTML='<table><thead><tr><th>'+tr('stage')+'</th><th>'+tr('depth')+' ('+tr('um')+')</th><th>'+tr(quantity)+' ('+unit+')</th></tr></thead><tbody>'+items.map(s=>s.x.map((x,i)=>'<tr><td>'+esc(s.name)+'</td><td>'+x.toFixed(6)+'</td><td>'+(s.y[i]?.toExponential(6)??'—')+'</td></tr>').join('')).join('')+'</tbody></table>';
    }
    return;
  }
  $('compare').hidden=!items.some(s=>s.refs.length);
  $('legend').innerHTML=items.map(s=>'<button data-k="'+s.key+'" class="'+(hidden.has(s.key)?'off':'')+'"><i style="border-color:'+s.color+';border-top-style:'+(s.dash?'dashed':'solid')+'"></i>'+(profileOptions.dopantMarks&&s.sign?(s.sign<0?'▲ ':'■ '):'')+esc(s.name)+'</button>').join('');
  $('legend').querySelectorAll('button').forEach(b=>b.onclick=()=>{
    const k=b.dataset.k;if(hidden.has(k))hidden.delete(k);else if(visible.length>1)hidden.add(k);draw()
  });
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(w<120||h<100)return;
  const frame=axisFrame(w,h,plots,visible,quantity,signedLog);
  if(!frame){canvas.textContent=tr('badRange');return}
  const {l,top,bottom,right,width,height,xmin,xmax,ymin,heightY,X,depthAt,decades,minLog,span}=frame;
  const n0=10**minLog,factor=axes.depthNM?1000:1,xUnit=tr(axes.depthNM?'nm':'um');
  const offset=s=>depthOffset(result.plots[Number(s.key.split('-')[0])]);
  const Y=y=>{
    if(signedLog)return bottom-height*(1+Math.sign(y)*Math.log10(1+Math.abs(y)/n0)/span)/2;
    return bottom-height*(log?(Math.log10(Math.max(1e-35,y))-minLog)/decades:(y-ymin)/heightY);
  };
  const line=(x,y,a,b,color='#e1e7f0')=>'<path stroke="'+color+'" d="M'+x+' '+y+'L'+a+' '+b+'"/>';
  const text=(x,y,s,anchor='middle',size=12)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="'+anchor+'">'+esc(s)+'</text>';
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" fill="#566981" font-family="Segoe UI,Arial,sans-serif"><rect width="100%" height="100%" fill="white"/><defs><clipPath id="plot"><rect x="'+l+'" y="'+top+'" width="'+width+'" height="'+height+'"/></clipPath></defs>';
  svg+=text(l,16,(quantity in units||quantity==='fraction'||quantity==='signedNet'?tr(quantity):tr('conc'))+', '+unit+(signedLog?' · N₀ = '+exp(n0):''),'start',13)+text((l+right)/2,h-4,tr('depth')+', '+xUnit,'middle',13);
  const oxideStart=Math.max(xmin,depthOffset(r)),oxideEnd=Math.min(xmax,depthOffset(r)+r.ox);
  if(oxideEnd>oxideStart)svg+='<rect class="oxideBand" x="'+Math.min(X(oxideStart),X(oxideEnd))+'" y="'+top+'" width="'+Math.abs(X(oxideEnd)-X(oxideStart))+'" height="'+height+'" fill="#eff4fc"/>';
  if(limit>0){
    const y1=Math.max(top,Y(limit)),y2=Math.min(bottom,Y(quantity==='signedNet'?-limit:0));
    if(y2>y1)svg+='<rect class="belowLimit" x="'+l+'" y="'+y1+'" width="'+width+'" height="'+(y2-y1)+'" fill="#ffbd4a" opacity=".2"/>';
    svg+=text(right,16,'< '+exp(limit)+' '+unit,'end');
  }
  const sup=n=>!Number.isInteger(n)?exp(10**n):'10'+String(n).split('').map(c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');
  const ticks=log?Math.ceil(decades):5,skip=Math.max(1,Math.ceil(ticks*24/height));
  if(signedLog){
    svg+=line(l,Y(0),right,Y(0),'#92a5bd')+text(l-10,Y(0)+4,'0','end');
    for(let i=decades;i>0;i-=Math.max(1,Math.ceil(2*ticks*22/height)))for(const sign of [-1,1]){
      const y=Y(sign*10**(minLog+i));
      svg+=line(l,y,right,y)+text(l-10,y+4,(sign<0?'−':'')+sup(minLog+i),'end',12);
    }
  }else for(let i=0;i<=ticks;i+=skip){
    const y=bottom-i*height/ticks;
    svg+=line(l,y,right,y)+text(l-10,y+4,log?sup(minLog+decades*i/ticks):fmt(ymin+heightY*i/ticks,3),'end',13);
  }
  const raw=(xmax-xmin)/Math.max(3,Math.floor(width/86)),power=10**Math.floor(Math.log10(raw));
  const interval=power*[1,2,2.5,5,10].find(f=>f>=raw/power);
  for(let i=Math.ceil(xmin/interval),j=0;i*interval<=xmax+interval*1e-6&&j<200;i++,j++){
    const x=X(i*interval);
    svg+=line(x,top,x,bottom)+text(x,bottom+18,fmt(i*interval*factor,5));
    if(axes.dualDepth)svg+=text(x,top-9,fmt(i*interval*(factor===1?1000:1),5)+' '+tr(factor===1?'nm':'um'));
  }
  if(axes.dualDepth)svg+='<path class="dualDepth" stroke="#adbbcc" d="M'+l+' '+top+'H'+right+'"/>';
  if(axes.minorDepth){
    const spacing=axes.minorDepth*Math.max(1,Math.ceil((xmax-xmin)/axes.minorDepth/width*3));
    for(let i=Math.ceil(xmin/spacing),j=0;i*spacing<=xmax&&j<=width;i++,j++)
      svg+='<path class="minorDepth" stroke="#8494ac" d="M'+X(i*spacing)+' '+bottom+'v4"/>';
  }
  svg+=line(l,top,l,bottom,'#adbbcc')+line(l,bottom,right,bottom,'#adbbcc')+'<g clip-path="url(#plot)">';
  if(meter)svg+=updateMeasure(visible,frame,Y,offset,factor,xUnit,unit);
  const ends=[];
  for(const s of visible){
    const dx=offset(s),path=profilePath(s,x=>X(x+dx),Y,top,bottom,l,right,limit);
    svg+=path.svg;
    if(path.last)ends.push(path.last);
  }
  if(profileOptions.typeChanges)for(const a of plots){
    const c=visible.find(s=>s.key.startsWith(a.i+'-'));
    if(!c)continue;
    for(const depth of typeCrossings(a)){
      const x=X(depth+depthOffset(a));
      svg+='<g class="typeChange" stroke="'+c.color+'"><title>'+esc(labels[a.i])+' · '+fmt((depth+depthOffset(a))*factor,6)+' '+xUnit+'</title><path d="M'+x+' '+top+'V'+bottom+'" stroke-dasharray="3 4"/><path d="M'+(x-4)+' '+top+'l8 8m-8 0l8 -8" stroke-width="2"/></g>';
    }
  }
  if(profileOptions.endNames)svg+=profileLabels(ends,top,bottom,right);
  canvas.innerHTML=svg+'</g></svg>';
  bindNodeMarker(canvas,plots,frame);
  if(access.labels!==100)for(const el of canvas.querySelectorAll('svg text'))el.style.fontSize=(Number(el.getAttribute('font-size'))*access.labels/100)+'px';
  const hover=visible.map(s=>({series:s,dx:offset(s),ordered:s.x.every((x,i)=>!i||x>=s.x[i-1])}));
  const cursor=$('cursor'),tip=$('tip');
  cursor.style.top=top+'px';cursor.style.height=height+'px';
  let clientX,clientY,lastMarkup,lastPaint=-Infinity;
  function paintPointer(){
    chartPointerFrame=0;
    if(document.hidden)return;
    const rect=canvas.getBoundingClientRect(),x=clientX-rect.left,y=clientY-rect.top;
    if(x<l||x>right||y<top||y>bottom)return clearChartPointer();
    const depth=depthAt(x);
    cursor.style.transform='translate3d('+x+'px,0,0)';
    cursor.hidden=false;
    const markup=fmt(depth*factor,5)+' '+xUnit+hover.map(({series:s,dx,ordered})=>{
      const d=depth-dx;
      if(d<s.x[s.first||0]||d>s.x.at(-1))return '';
      const i=profileCursorIndex(s.x,d,ordered);
      return '<br>'+esc(s.name)+' &nbsp; <b>'+(s.y[i]==null?'—':exp(s.y[i]))+'</b>';
    }).join('');
    if(markup!==lastMarkup){tip.innerHTML=markup;lastMarkup=markup}
    tip.hidden=false;
    const width=tip.offsetWidth,height=tip.offsetHeight;
    const left=Math.max(0,x+width+20>w?x-width-12:x+12);
    const above=Math.max(0,Math.min(h-height,y-20));
    tip.style.transform='translate3d('+left+'px,'+above+'px,0)';
    lastPaint=performance.now();
  }
  canvas.onpointerleave=clearChartPointer;
  canvas.onpointermove=e=>{
    if(document.hidden)return;
    clientX=e.clientX;clientY=e.clientY;
    if(chartPointerFrame||chartPointerDelay)return;
    const wait=compactMode?40-(performance.now()-lastPaint):0;
    if(wait>0){
      chartPointerDelay=setTimeout(()=>{
        chartPointerDelay=0;
        chartPointerFrame=requestAnimationFrame(paintPointer);
      },wait);
    }else chartPointerFrame=requestAnimationFrame(paintPointer);
  };
}
$('scale').onclick=()=>{log=!log;draw()};
$('view').onclick=()=>{table=!table;draw()};
$('stage').onkeydown=plotKeys;
for(const id of ['quantity','stage','refs'])$(id).onchange=()=>{
  if(id==='stage')plotChange();
  hidden.clear();
  const signed=['phi','charge'].includes($('quantity').value);
  $('scale').disabled=signed;
  if(id==='quantity')log=!signed&&$('quantity').value!=='fraction';
  draw()
};
new ResizeObserver(()=>draw()).observe($('chart'));
function outFile(r){
  let rows=['ICECREM 4.3 / VLSI Studio',r.title||fileName,r.metadata[0]||'',r.ox];
  for(const c of r.curves)for(const active of [false,true]){
    rows.push(c.symbol+(active?' ACTIVE':''));
    for(let i=active?r.no:0;i<r.x.length;i++){
      if(!active&&i===r.no)rows.push(r.x[i].toPrecision(10)+', '+c.boundary.toExponential(9));
      rows.push(r.x[i].toPrecision(10)+', '+(active?c.active:c.y)[i].toExponential(9));
    }
    rows.push('1.E30, 1.E30');
  }
  return rows.join('\r\n')+'\r\n';
}
function profileTable(plots,electrical=false){
  const keys=Object.keys(units);
  const usable=r=>r.electric&&!(r.electric.flags&2);
  const header=electrical?['stage','depth_um',...keys]:
   ['plot','line','material','depth_um','species','total_cm-3','active_cm-3'];
  const total=plots.reduce((sum,r)=>sum+(electrical?(usable(r)?r.x.length-r.no:0):r.x.length*r.curves.length),0);
  function* rows(){
    for(const [j,r] of plots.entries()){
      if(electrical){
        if(usable(r))for(let i=r.no;i<r.x.length;i++){
          yield [j+1,r.x[i],...keys.map(k=>r.electric[k][i-r.no])];
        }
      }else{
        for(const [i,x] of r.x.entries())for(const c of r.curves){
          yield [j+1,r.line,i<r.no?'SiO2':'Si',x,c.symbol,c.y[i],c.active[i]];
        }
      }
    }
  }
  return {header,rows,total};
}
function profileCSV(plots,electrical=false){
  const {header,rows}=profileTable(plots,electrical);
  const parts=Array.from(tabularChunks(header,rows()),chunk=>new Blob([chunk.text]));
  return new Blob(parts,{type:'text/csv;charset=utf-8'});
}
$('export').onclick=()=>{
  if(!current)return;
  const stem=fileName.replace(/\.ice$/i,'');
  const actions=[['CSV · '+tr('csv'),()=>{
    download(stem+'.csv',profileCSV(result.plots),'text/csv');
  }],['OUT · '+tr('out'),()=>download(stem+'.out',outFile(current))],
   [labText('Потоковый экспорт CSV / TSV|Stream CSV / TSV|流式导出 CSV / TSV'),()=>showProfileStream(stem,result.plots),true]];
  if($('canvas').querySelector('svg'))actions.push(['SVG · '+tr('svg'),()=>{
    const svg=$('canvas').firstElementChild.cloneNode(true);
    const h=+svg.getAttribute('height'), w=+svg.getAttribute('width');
    const items=series(selected()).filter(s=>!hidden.has(s.key));
    const height=h+items.length*20+16;
    svg.setAttribute('height',height);svg.setAttribute('viewBox','0 0 '+w+' '+height);
    svg.insertAdjacentHTML('beforeend',items.map((s,i)=>'<text x="65" y="'+(h+20+i*20)+'" font-size="13" fill="'+s.color+'">━━ '+esc(s.name)+'</text>').join(''));
    download(stem+'.svg',svg.outerHTML,'image/svg+xml');
  }]);
  actions.push(['HPGL · '+tr('chart'),()=>download(stem+'.plt',current.hpgl||hpgl(current))]);
  for(const [name,text] of plotFiles())actions.push([name,()=>download(name,text)]);
  extraExports(actions,stem);
  actions.push(['OUT · Win386 / Fortran',()=>run({index:current.i,name:stem+'-win386.out',mode:'save: experimental data format'},runUntil)]);
  result.saved.forEach(s=>actions.push([s.name,()=>download(s.name,s.text??outFile(s.plot))]));
  dialog(tr('export'),'<label>'+labText('Формат для проверки|Format for review|评审格式')+' <select id="rvFormat">'+actions.map(([label],i)=>opt(String(i),label)).join('')+'</select></label>'+actions.map(([label])=>'<button class="choice">'+icon('download')+esc(label)+'</button>').join(''));
  const choices=$('content').querySelectorAll('button.choice');
  choices.forEach((b,i)=>b.onclick=()=>{
   const [,action,opensDialog]=actions[i];
   action();
   if(!opensDialog)$('dialog').close();
  });
  $('rvFormat').onchange=()=>choices.forEach((b,i)=>b.setAttribute('aria-current',String(i===+$('rvFormat').value)));
  $('rvFormat').onchange();
};
$('analysis').onclick=()=>{
  const r=current;
  let html='<p><b>'+esc(labels[r.i])+'</b></p><table><thead><tr><th></th><th>'+tr('peak')+', '+tr('cm')+'</th><th>'+tr('dose')+', '+tr('cm2')+'</th></tr></thead><tbody>';
  const net=r.x.map((_,i)=>r.curves.reduce((a,c)=>a+c.sign*c.y[i],0));
  const transitions=[];
  let prev=-1;
  for(let i=r.no;i<r.x.length;i++){
    if(!net[i])continue;
    if(prev>=0&&net[prev]*net[i]<0){
      const w=net[prev]/(net[prev]-net[i]);
      transitions.push(fmt(r.x[prev]+w*(r.x[i]-r.x[prev]),5));
    }
    prev=i;
  }
  for(const c of r.curves){
    let dose=0;
    for(let i=r.no+1;i<r.x.length;i++)dose+=(c.y[i-1]+c.y[i])*(r.x[i]-r.x[i-1])*5e-5;
    html+='<tr><td>'+c.symbol+'</td><td>'+exp(Math.max(...c.y.slice(r.no)))+'</td><td>'+exp(dose)+'</td></tr>';
  }
  html+='</tbody></table><p>'+tr('junctions')+' ('+tr('um')+') &nbsp; <b>'+(transitions.join(', ')||'—')+'</b></p><small>'+tr('analysisNote')+'</small>';
  let report='';
  for(const s of series([r])){
    for(const c of s.refs){
      let sum=0,n=0;
      c.x.forEach((x,i)=>{
        const j=s.x.findIndex(v=>v>=x);
        if(j<1||c.y[i]<=0||s.y[j]<=0||s.y[j-1]<=0)return;
        const w=(x-s.x[j-1])/(s.x[j]-s.x[j-1]);
        const value=(1-w)*Math.log10(s.y[j-1])+w*Math.log10(s.y[j]);
        sum+=(value-Math.log10(c.y[i]))**2;n++;
      });
      if(n)report+='<p>'+esc(c.symbol)+' · RMSE = '+fmt(Math.sqrt(sum/n),4)+' · n = '+n+'</p>';
    }
  }
  if(report)html+='<hr><b>'+tr('measured')+'</b>'+report+'<small>'+tr('errNote')+'</small>';
  dialog(tr('analysis'),html);
};



function plotFiles(){
  const outputs=new Map();let prior=[];
  for(const r of result.plots){
    if(r.output?.fresh)prior=[];
    if(r.output)prior.push(r);
    if(!r.plotFile)continue;
    const key=iceKey(r.plotFile);
    const old=r.output.overwrite?'':(outputs.get(key)??(Object.hasOwn(files,key)?files[key]:''));
    outputs.set(key,old+(r.hpgl||hpgl(r,prior)+'\r\n'));
  }
  return outputs;
}
function plotCurves(r){
  const style=r.plotStyle,curves=[];
  if(style.IDIV!==false)for(const c of r.curves)curves.push({x:r.x,y:c.y,symbol:c.symbol,name:c.symbol});
  if(style.ACTIVE)for(const c of r.curves)curves.push({x:r.x.slice(r.no),y:c.active.slice(r.no),active:true,symbol:c.symbol,name:c.symbol+' act'});
  if(style.TOTAL)curves.push({name:'TOTAL',x:r.x,y:r.x.map((x,i)=>Math.abs(r.curves.reduce((sum,c)=>sum+c.sign*c.y[i],0)))});
  if(style.CARRIER&&r.electric?.electrons)for(const k of ['electrons','holes'])curves.push({x:r.x.slice(r.no),y:r.electric[k],name:k});
  return curves;
}
function hpgl(r,group=[r]){
  const style=r.plotStyle||{},gray=/^true$/i.test(style['B/W-P']);
  const length=(k,def)=>Math.max(400,Math.min(20000,Math.round((parseFloat(style[k])||def)*400)));
  const w=length('XLEN',22),h=length('YLEN',14),[a,b]=r.window||[0,r.x.at(-1)];
  const items=group.flatMap(plotCurves).slice(-(style.NUCUR||99));
  const top=style.REPMAX?Math.log10(style.REPMAX):Math.ceil(Math.log10(Math.max(1,...items.map(c=>Math.max(...c.y)))));
  const X=x=>Math.round(600+(x-a)/(b-a)*w),Y=y=>Math.round(500+h*(1+(Math.log10(Math.max(y,1e-35))-top)/r.decades));
  const out=['IN;SP1;','PU600,500;PD'+(600+w)+',500,'+(600+w)+','+(500+h)+',600,'+(500+h)+',600,500;PU;'];
  const label=(x,y,s)=>out.push('PU'+x+','+y+';LB'+s.replace(/[^ -~]/g,'?')+'\x03');
  if(style.COMMENT!==false)[r.title,...r.metadata].filter(Boolean).forEach((s,i)=>label(600,h+1050+i*200,s));
  for(let i=0;i<=r.decades;i++)label(115,Math.round(500+h*i/r.decades),'1E'+(top-r.decades+i));
  const ticks=10;
  for(let i=0;i<=ticks;i++)label(Math.round(540+i*w/ticks),250,fmt(a+(b-a)*i/ticks,4));
  label(600,50,'Depth [um]');label(600,h+750,'Concentration [cm^-3]');
  items.forEach((c,k)=>{
    out.push('SP'+(gray?1:k+1)+';');label(3200+k*700,h+750,c.name);
    let down=false;
    c.x.forEach((x,i)=>{
      const y=Y(c.y[i]);
      if(x<a||x>b||y<500||y>h+500||!Number.isFinite(y)){down=false;return}
      out.push((down?'PD':'PU')+X(x)+','+y+';');down=true;
    });
  });
  out.push('PU;SP0;');return out.join('\r\n');
}
