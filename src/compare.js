'use strict';
Object.assign(strings,{
  seriesLab:'Сравнение серий|Compare runs|系列比较',
  holdRun:'Запомнить выбранные этапы|Keep selected stages|保留所选阶段',
  clearRuns:'Забыть запуски|Clear saved runs|清除保留数据',
  normArea:'Единичная площадь|Unit area|面积归一化',
  paintTemp:'Цвет по T|Color by T|按温度着色',
  ribbon:'Размах серии|Range band|范围带',
  connectRefs:'Соединить измерения при одном x|Link measurements at equal x|连接相同深度的测量值',
  miniProfiles:'Малые графики|Small multiples|分面图',
  relativeBars:'Заданная погрешность измерений, ± %|Assumed measurement error, ± %|假定测量误差，± %',
  comparedTo:'Вычитать|Subtract|减去',
  compareHelp:'Полная концентрация от внешней поверхности. T — начало последней термооперации. Лента и разность строятся в общей части сеток. Сохранённые серии остаются в памяти этой страницы.|Total concentration from the outer surface. T is the last thermal step’s initial temperature. Band and differences use overlapping grids. Kept runs last until the page closes.|从外表面算起的总浓度。T 为最后一步热处理的起始温度。范围带与差值使用网格重合区。保留的系列仅在本页有效。'
});
const heldRuns=[],heldLimit=64;
function comparedCurves(){
  return selected().flatMap(r=>series([r],'total').map((s,i)=>({
    ...s,symbol:r.curves[i].symbol,no:r.no,temperature:r.temperature,ox:r.ox,
    name:fileName+' · '+s.name
  })));
}
function materialProfile(s,region,normal){
  const start=region==='Si'?s.no:0,end=region==='Si'?s.x.length:s.no;
  const x=s.x.slice(start,end),y=s.y.slice(start,end);
  if(x.length<2)return null;
  let area=0;
  if(normal)for(let i=1;i<x.length;i++)area+=(x[i]-x[i-1])*(y[i-1]+y[i])/2;
  if(normal&&area<=0)return null;
  const scale=normal?1/area:1;
  const refs=s.refs.flatMap(r=>r.x.flatMap((v,i)=>(region==='Si'?v>=s.ox:v<s.ox)?[[v,r.y[i]*scale]]:[]));
  if(normal)for(let i=0;i<y.length;i++)y[i]*=scale;
  return {...s,x,y,refs};
}
$('seriesLab').onclick=()=>{
  const activeRows=comparedCurves();
  const combined=()=>[...activeRows,...heldRuns];
  dialog(tr('seriesLab'),'<div id="compareLab"><div class="measureTools"><button id="holdRun">'+tr('holdRun')+'</button><button id="clearRuns">'+tr('clearRuns')+'</button><span id="kept"></span><select id="labRegion"><option>Si</option><option>SiO₂</option></select><select id="labSymbol"></select><label>'+tr('comparedTo')+'<select id="labBase"></select></label></div>'+
    '<div class="measureTools">'+['normArea','paintTemp','ribbon','connectRefs','miniProfiles'].map(k=>'<label><input id="'+k+'" type="checkbox">'+tr(k)+'</label>').join('')+
    '<label>'+tr('relativeBars')+'<input id="relativeBars" type="number" min="0" max="100" value="0" step="any"></label></div><div id="labLegend"></div><div id="labPlot"></div><small>'+tr('compareHelp')+'</small></div>');
  function refresh(){
    const key=$('labSymbol').value;
    const options=[...new Set(combined().map(s=>s.symbol))];
    $('labSymbol').innerHTML=options.map(k=>opt(k,k)).join('');
    if(options.includes(key))$('labSymbol').value=key;
    $('kept').textContent=heldRuns.length+' / '+heldLimit;
    $('holdRun').disabled=heldRuns.length+activeRows.length>heldLimit;
    $('holdRun').title=$('holdRun').disabled?labText('Очистите сохранённые серии|Clear kept runs|清除已保存的曲线'):'';
    render();
  }
  function render(){
    const symbol=$('labSymbol').value,region=$('labRegion').value,normal=$('normArea').checked;
    const rows=combined().filter(s=>s.symbol===symbol).map(s=>materialProfile(s,region,normal)).filter(Boolean);
    const prev=$('labBase').value;
    $('labBase').innerHTML=rows.map((s,i)=>opt(i,s.name)).join('');
    if(rows[+prev])$('labBase').value=prev||0;
    $('labLegend').replaceChildren();$('labPlot').replaceChildren();
    if(!rows.length){$('labPlot').textContent=tr('missing');return}
    const base=rows[+$('labBase').value];
    const ts=rows.map(s=>s.temperature).filter(Number.isFinite),t0=Math.min(...ts),t1=Math.max(...ts);
    rows.forEach((s,i)=>{
      s.color=!$('paintTemp').checked?colors[i%colors.length]:s.temperature==null?'#6b7280':'hsl('+(220-208*(s.temperature-t0)/Math.max(1,t1-t0))+' 73% 42%)';
    });
    $('labLegend').innerHTML=rows.map(s=>'<span style="color:'+s.color+'">'+(s===base?'◆ ':'● ')+esc(s.name)+(s.temperature==null?'':' · '+fmt(s.temperature,5)+' °C')+'</span>').join('');
    const error=Math.max(0,Math.min(100,Number($('relativeBars').value)))/100;
    const min=Math.min(...rows.map(s=>s.x[0])),max=Math.max(...rows.map(s=>s.x.at(-1)));
    const ymax=Math.max(1e-30,...rows.map(s=>Math.max(...s.y,...s.refs.map(r=>r[1]*(1+error)))));
    const X=x=>78+(x-min)/Math.max(1e-20,max-min)*706,Y=y=>205-180*y/ymax;
    const path=(points,color,cls)=>'<path class="'+cls+'" fill="none" stroke="'+color+'" stroke-width="1.8" d="'+points.map(([x,y],i)=>(i?'L':'M')+X(x).toFixed(2)+' '+y.toFixed(2)).join('')+'"/>';
    const title=(x,y,t)=>'<text x="'+x+'" y="'+y+'" font-size="12" fill="#395473">'+esc(t)+'</text>';
    const unit=normal?'1/'+tr('um'):tr('cm');
    const axis='<path d="M78 25V205H784 M78 115H784" stroke="#ccd6e1" fill="none"/>'+title(4,27,exp(ymax))+title(5,118,exp(ymax/2))+title(78,221,fmt(min))+title(706,221,fmt(max)+' '+tr('um'));
    const make=(v,h,cls)=>'<svg class="'+cls+'" viewBox="0 0 800 '+h+'" width="100%" xmlns="http://www.w3.org/2000/svg">'+v+'</svg>';
    let svg=axis+title(78,14,symbol+' · '+unit);
    const drawBand=$('ribbon').checked;
    const commonStart=Math.max(...rows.map(s=>s.x[0]));
    const commonEnd=Math.min(...rows.map(s=>s.x.at(-1)));
    const upper=drawBand?Float64Array.from(base.y):null;
    const lower=drawBand?Float64Array.from(base.y):null;
    const bandPosition=svg.length;
    const links=new Map();let minis='';
    for(const s of rows){
      let line=path(s.x.map((x,i)=>[x,Y(s.y[i])]),s.color,'runLine');
      for(const [x,v] of s.refs){
        if(x<min||x>max)continue;
        if(!links.has(x))links.set(x,[]);
        links.get(x).push([x,Y(v)]);
        if(error)line+='<path class="errorBar" stroke="'+s.color+'" d="M'+X(x)+' '+Y(v*(1-error))+'V'+Y(v*(1+error))+'"/>';
        line+='<circle cx="'+X(x)+'" cy="'+Y(v)+'" r="2.2" fill="#fff" stroke="'+s.color+'"/>';
      }
      svg+=line;
      if($('miniProfiles').checked)minis+=make(axis+title(78,14,s.name+' · '+unit)+line,230,'miniProfile');
    }
    if($('connectRefs').checked)for(const points of links.values())if(points.length>1)svg+=path(points,'#8d97aa','linkRefs');
    // Both region grids increase in depth. Interpolate each pair in one pass.
    let span=1e-30;
    const diff=[];
    for(const s of rows){
      if(s===base)continue;
      const values=new Float64Array(base.x.length);
      let first=-1,end=0,j=0;
      for(let i=0;i<base.x.length;i++){
        const x=base.x[i];
        if(x<s.x[0])continue;
        while(j<s.x.length&&s.x[j]<x)j++;
        if(j===s.x.length)break;
        const v=x===s.x[j]||!j?s.y[j]:s.y[j-1]+(s.y[j]-s.y[j-1])*((x-s.x[j-1])/(s.x[j]-s.x[j-1]));
        if(drawBand){
          upper[i]=Math.max(upper[i],v);
          lower[i]=Math.min(lower[i],v);
        }
        values[i]=v-base.y[i];span=Math.max(span,Math.abs(values[i]));
        if(first<0)first=i;
        end=i+1;
      }
      diff.push({color:s.color,values,first,end});
    }
    if(drawBand){
      const points=[];
      for(let i=0;i<base.x.length;i++){
        const x=base.x[i];
        if(x>=commonStart&&x<=commonEnd)points.push(X(x)+','+Y(upper[i]));
      }
      if(points.length){
        for(let i=base.x.length-1;i>=0;i--){
          const x=base.x[i];
          if(x>=commonStart&&x<=commonEnd)points.push(X(x)+','+Y(lower[i]));
        }
        const band='<polygon class="rangeBand" fill="#95b9ed" opacity=".36" points="'+points.join(' ')+'"/>';
        svg=svg.slice(0,bandPosition)+band+svg.slice(bandPosition);
      }
    }
    svg+=title(78,247,'Δ · '+unit+' · '+tr('comparedTo')+' '+base.name)+title(3,265,exp(span))+title(3,369,'−'+exp(span))+'<path d="M78 260V370 M78 315H784" stroke="#99afc2"/>';
    for(const s of diff){
      let d='';
      for(let i=s.first;i>=0&&i<s.end;i++)d+=(i===s.first?'M':'L')+X(base.x[i]).toFixed(2)+' '+(315-55*s.values[i]/span).toFixed(2);
      svg+='<path class="runDelta" fill="none" stroke="'+s.color+'" stroke-width="1.8" d="'+d+'"/>';
    }
    $('labPlot').innerHTML=make(svg,382,'comparisonPlot')+'<div class="miniGrid">'+minis+'</div>';
  }
  $('holdRun').onclick=()=>{
    const n=1+(heldRuns.at(-1)?.number||0);
    for(const s of activeRows)heldRuns.push({...s,name:'#'+n+' · '+s.name,number:n});
    refresh();
  };
  $('clearRuns').onclick=()=>{heldRuns.length=0;refresh()};
  $('compareLab').onchange=render;refresh();
};
