'use strict';
Object.assign(strings,{
 dataTable:'Таблица узлов|Node table|节点表',tableDigits:'Значащих цифр|Significant digits|有效位数',
 tableColumns:'Величины|Columns|显示列',derivedCol:'Вычисляемый столбец|Calculated column|计算列',
 tableHelp:'Щелчок по столбцу сортирует. Выделите строки мышью или с Shift. Двойной щелчок откроет узел на графике. Прочерк означает отсутствие значения.|Click a header to sort. Select rows with mouse or Shift. Double-click a node to mark it on the chart. A dash means missing data.|点击列标题排序。鼠标或 Shift 选择行。双击节点在图中标记。横线表示缺失值。',
 rangeCopy:'Копировать с единицами|Copy with units|复制并保留单位',showNode:'На график|Show on chart|图中显示',
 meanVal:'Среднее|Mean|平均值',rawOrder:'Исходный порядок|Original order|原始顺序',rangeMismatch:'Несовместимые единицы|Unit mismatch|单位不匹配',
 selectedRows:'Выделено|Selected|已选择'
});
let nodeLocator=null;
function nodeRows(plots){
  const columns=new Map([['stage','#'],['node','#'],['x','µm'],['Nᴅ − Nᴀ','cm⁻³']]);
  const rows=[];
  for(const r of plots){
    const net=netDoping(r);
    for(const c of r.curves){columns.set(c.symbol,'cm⁻³');columns.set(c.symbol+' act','cm⁻³')}
    if(r.electric&&!(r.electric.flags&2))for(const k in units)columns.set(k,units[k]);
    r.x.forEach((x,i)=>{
      const row={stage:r.i+1,node:i+1,x,'Nᴅ − Nᴀ':net[i]};
      for(const c of r.curves){row[c.symbol]=c.y[i];if(i>=r.no)row[c.symbol+' act']=c.active[i]}
      if(i>=r.no&&r.electric&&!(r.electric.flags&2))for(const k in units)row[k]=r.electric[k]?.[i-r.no];
      rows.push(row);
    });
  }
  return {columns,rows};
}
function bindNodeMarker(canvas,plots,frame){
  if(meter)return;
  const {X,top,bottom,depthAt,l,right}=frame;
  function show(){
    canvas.querySelector('.selectedNode')?.remove();
    if(nodeLocator?.owner!==result)return;
    const r=plots.find(a=>a.i===nodeLocator.stage-1);
    if(!r)return;
    const x=X(r.x[nodeLocator.node-1]+depthOffset(r));
    if(x<l||x>right)return;
    canvas.querySelector('svg').insertAdjacentHTML('beforeend','<g class="selectedNode"><path d="M'+x+' '+top+'V'+bottom+'" stroke="#de4f30" stroke-width="2"/><text x="'+x+'" y="'+(top+15)+'" font-size="13" fill="#ab3f2b">#'+nodeLocator.node+'</text></g>');
  }
  show();
  canvas.onclick=e=>{
    const x=e.clientX-canvas.getBoundingClientRect().left;
    if(x<l||x>right)return;
    const r=plots.at(-1),target=depthAt(x)-depthOffset(r);
    const i=r.x.reduce((a,v,j)=>Math.abs(v-target)<Math.abs(r.x[a]-target)?j:a,0);
    nodeLocator={owner:result,stage:r.i+1,node:i+1};show();
  };
}
$('dataTable').onclick=()=>{
  const {columns,rows}=nodeRows(selected());
  let names=[...columns.keys()],filtered=rows.slice(),sort='',direction=1,first=null,last=null,calc=0;
  const visible=new Set(names);
  const select=id=>'<select id="'+id+'"></select>';
  dialog(tr('dataTable'),'<div id="nodesLab" class="scienceLab"><div class="measureTools"><label>'+tr('tableDigits')+'<input id="digits" type="number" min="1" max="15" step="1" value="6"></label>'+select('tableMetric')+'<input id="rowLow" type="number" step="any" placeholder="Min"><input id="rowHigh" type="number" step="any" placeholder="Max"><button id="rawOrder">'+tr('rawOrder')+'</button></div>'+
    '<details><summary>'+tr('tableColumns')+' · '+tr('derivedCol')+'</summary><div id="checkCols" class="measureTools"></div><div class="measureTools">'+select('leftCol')+'<select id="columnOp"><option>−</option><option>+</option><option>×</option><option>÷</option></select>'+select('rightCol')+'<button id="calcCol">+ '+tr('derivedCol')+'</button><span id="calcStatus"></span></div></details>'+
    '<small>'+tr('tableHelp')+'</small><div id="rowWindow" tabindex="0"></div><div class="measureTools"><button id="showNode">'+tr('showNode')+'</button><button id="copyRows">'+tr('rangeCopy')+'</button><button id="saveRows">TSV ↓</button><span id="tableStats"></span></div></div>');
  function updateColumns(){
    const opts=names.map(n=>opt(n,n)).join('');
    for(const id of ['tableMetric','leftCol','rightCol']){
      const old=$(id).value;$(id).innerHTML=opts;$(id).value=names.includes(old)?old:'Nᴅ − Nᴀ';
    }
    $('checkCols').innerHTML=names.slice(3).map((n,i)=>'<label><input type="checkbox" data-n="'+(i+3)+'" '+(visible.has(n)?'checked':'')+'>'+esc(n)+'</label>').join('');
  }
  const box=$('rowWindow'),digits=()=>Math.max(1,Math.min(15,Math.trunc(+$('digits').value)||6));
  const formatted=(row,k)=>Number.isFinite(row[k])?columns.get(k)==='#'?String(row[k]):row[k].toPrecision(digits()):'—';
  const shown=()=>names.filter(k=>visible.has(k)),heading=k=>k+' ['+columns.get(k)+']';
  const selection=()=>first==null?filtered:filtered.slice(Math.min(first,last),Math.max(first,last)+1);
  function stats(){
    const arr=selection(),key=$('tableMetric').value;
    let sum=0,min=Infinity,max=-Infinity,count=0;
    for(const r of arr)if(Number.isFinite(r[key])){sum+=r[key];min=Math.min(min,r[key]);max=Math.max(max,r[key]);count++}
    $('showNode').disabled=last==null;
    $('tableStats').textContent=tr('selectedRows')+' '+arr.length+' / '+filtered.length+' · '+heading(key)+' · n='+count+(count?' · min '+fmt(min,digits())+' · max '+fmt(max,digits())+' · '+tr('meanVal')+' '+fmt(sum/count,digits()):'');
  }
  const rowH=30;
  function paint(){
    const keys=shown(),start=Math.max(0,Math.floor(box.scrollTop/rowH)-6),end=Math.min(filtered.length,start+Math.ceil(box.clientHeight/rowH)+16);
    const spacer=h=>h?'<tr aria-hidden="true"><td colspan="'+keys.length+'" style="padding:0;border:0;height:'+h+'px"></td></tr>':'';
    const body=spacer(start*rowH)+filtered.slice(start,end).map((r,i)=>{
      const n=start+i,selected=first!=null&&n>=Math.min(first,last)&&n<=Math.max(first,last);
      return '<tr data-row="'+n+'" aria-selected="'+selected+'">'+keys.map(k=>'<td>'+formatted(r,k)+'</td>').join('')+'</tr>';
    }).join('')+spacer((filtered.length-end)*rowH);
    const html='<table><thead><tr>'+keys.map(k=>'<th data-col="'+names.indexOf(k)+'">'+esc(heading(k))+(sort===k?direction===1?' ↑':' ↓':'')+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>';
    if(box.innerHTML!==html)box.innerHTML=html;
  }
  function reload(restore=true){
    const metric=$('tableMetric').value,lo=$('rowLow').value,hi=$('rowHigh').value;
    filtered=rows.filter(r=>!lo&&!hi||Number.isFinite(r[metric])&&(!lo||r[metric]>=+lo)&&(!hi||r[metric]<=+hi));
    if(sort)filtered.sort((a,b)=>Number.isFinite(a[sort])?Number.isFinite(b[sort])?direction*(a[sort]-b[sort]):-1:Number.isFinite(b[sort])?1:0);
    const anchor=restore&&nodeLocator?.owner===result?filtered.findIndex(r=>r.stage===nodeLocator.stage&&r.node===nodeLocator.node):-1;
    first=last=anchor<0?null:anchor;
    box.scrollTop=0;paint();box.scrollTop=Math.max(0,(anchor-2)*rowH);paint();stats();
  }
  function reveal(){
    const r=filtered[last];if(!r)return;
    nodeLocator={owner:result,stage:r.stage,node:r.node};
    $('dialog').close();meter=null;table=false;$('stage').value=r.stage-1;hidden.clear();draw();
  }
  box.onscroll=paint;
  box.onclick=e=>{
    const th=e.target.closest('th');
    if(th){const k=names[+th.dataset.col];direction=k===sort?-direction:1;sort=k;reload();return}
    const row=e.target.closest('[data-row]');if(!row)return;
    last=+row.dataset.row;
    if(!e.shiftKey||first==null)first=last;
    const r=filtered[last];nodeLocator={owner:result,stage:r.stage,node:r.node};
    if(e.detail===2){reveal();return}
    for(const el of box.querySelectorAll("[data-row]"))el.setAttribute("aria-selected",+el.dataset.row>=Math.min(first,last)&&+el.dataset.row<=Math.max(first,last));stats();
  };
  $('showNode').onclick=reveal;
  $('rawOrder').onclick=()=>{sort='';$('rowLow').value=$('rowHigh').value='';reload()};
  $('checkCols').onchange=e=>{const k=names[+e.target.dataset.n];if(e.target.checked)visible.add(k);else visible.delete(k);paint()};
  $('calcCol').onclick=()=>{
    const a=$('leftCol').value,b=$('rightCol').value,op=$('columnOp').value,ua=columns.get(a),ub=columns.get(b);
    if((op==='+'||op==='−')&&ua!==ub){$('calcStatus').textContent=tr('rangeMismatch');return}
    $('calcStatus').textContent='';
    const key='C'+(++calc),unit=op==='×'?ua+'·'+ub:op==='÷'?ua===ub?'1':ua+'/('+ub+')':ua;
    for(const r of rows)if(Number.isFinite(r[a])&&Number.isFinite(r[b])){
      const v=op==='+'?r[a]+r[b]:op==='−'?r[a]-r[b]:op==='×'?r[a]*r[b]:r[a]/r[b];
      r[key]=Number.isFinite(v)?v:null;
    }
    columns.set(key,unit);visible.add(key);names.push(key);updateColumns();
    $('calcStatus').textContent=key+' = '+a+' '+op+' '+b;
    $('tableMetric').value=key;$('rowLow').value=$('rowHigh').value='';reload();
  };
  const tsv=()=>[shown().map(heading),...selection().map(r=>shown().map(k=>formatted(r,k)))].map(r=>r.join('\t')).join('\n');
  $('saveRows').onclick=()=>download('nodes.tsv',tsv(),'text/tab-separated-values');
  $('copyRows').onclick=async()=>{
    try{await navigator.clipboard.writeText(tsv());$('copyRows').textContent='✓ '+tr('rangeCopy')}
    catch{const area=document.createElement('textarea');$('nodesLab').append(area);area.value=tsv();area.select();document.execCommand('copy');area.remove()}
  };
  for(const id of ['tableMetric','rowLow','rowHigh','digits'])$(id).onchange=()=>reload(false);
  updateColumns();reload();
};
