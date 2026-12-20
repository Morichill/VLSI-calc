'use strict';
strings.lithography='Литография|Lithography|光刻';
const lithoSheets=Object.create(null);
const lithoLab=sheet=>lithoSheets[sheet.name+'Lab']={...sheet,litho:true};
const maskUnit=10000; // integer geometry grid, 0.1 nm per tick
const maskXY=(x,y)=>({X:Math.round(x*maskUnit),Y:Math.round(y*maskUnit)});
const maskBox=(a,b,c,d)=>[maskXY(a,b),maskXY(c,b),maskXY(c,d),maskXY(a,d)];
const maskArea=paths=>Math.abs(trSum(paths.map(p=>ClipperLib.Clipper.Area(p))))/maskUnit**2;
const maskRect=box=>[maskBox(...box)];
function maskBoolean(A,B,op=1){
  const c=new ClipperLib.Clipper(),out=[];
  if(!A.length&&!B.length)return [];
  c.AddPaths(A,0,true);c.AddPaths(B,1,true);
  labCheck(c.Execute(op,out,1,1));
  return out;
}
function maskBounds(paths){
  const b=ClipperLib.Clipper.GetBounds(paths);
  return [b.left,b.top,b.right,b.bottom].map(x=>x/maskUnit);
}
function maskCuts(paths,Y){
  const ends=[],y=Y*maskUnit;
  for(const p of paths)for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length];
    if((a.Y>y)!==(b.Y>y))ends.push((a.X+(b.X-a.X)*(y-a.Y)/(b.Y-a.Y))/maskUnit);
  }
  ends.sort((a,b)=>a-b);
  const out=[];
  for(let i=0;i<ends.length;i+=2)if(ends[i+1]>ends[i])out.push([ends[i],ends[i+1]]);
  return out;
}
function maskDrawing(groups,box,y,extra=''){
  const [x0,y0,x1,y1]=box,w=x1-x0,h=y1-y0,s=Math.min(850/w,350/h);
  const poly=p=>'M'+p.map(q=>q.X/maskUnit+','+(-q.Y/maskUnit)).join('L')+'Z';
  return '<svg id="maskDrawing" viewBox="'+[x0,-y1,w,h].join(' ')+'" style="display:block;background:#112337;width:100%;height:350px;touch-action:none">'+
    groups.map(([paths,color])=>'<path fill-rule="evenodd" d="'+paths.map(poly).join('')+'" fill="'+color+'" fill-opacity=".65" stroke="'+color+'" stroke-width="'+.7/s+'"/>').join('')+
    (y==null?'':'<path d="M'+x0+' '+(-y)+'H'+x1+'" stroke="#ffda76" stroke-width="'+2/s+'"/>')+extra+'</svg>';
}
function maskNumbers(id,n){
  const a=$(id).value.trim().split(/\s+/).map(Number);
  labCheck(a.length===n&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<1e5));return a;
}
function maskField(id,label,v){
  return '<label>'+labText(label)+' <input id="'+id+'" value="'+esc(v)+'"></label>';
}
function maskError(e){
  $('maskError').textContent=e instanceof RangeError?labText(e.message):labText('Ошибка геометрии или формата|Invalid geometry or format|几何或格式错误');
}
function maskPanel(name,html){
  dialog(labText(lithoSheets[name+'Lab'].title),'<div class="scienceLab" id="sheetRoot">'+html+'</div>');
  lithoMenu($('sheetRoot'));$(name+'Lab').setAttribute('aria-current','page');$('content').scrollTop=0;
}
function lithoMenu(target){
  const menu=document.createElement('div');menu.className='measureTools labMenu';
  for(const [id,s] of Object.entries(lithoSheets)){
    const b=document.createElement('button');b.id=id;b.textContent=labText(s.title);
    b.onclick=()=>s.open?s.open():labSheet(s);menu.append(b);
  }
  target.prepend(menu);
}
const maskState={box:[0,0,10,6],y:3,layer:'1/0',second:'2/0',name:'DEMO',cells:[],roots:[],unit:.001,format:'DEMO',
 layers:new Map([['1/0',[maskBox(1,1,3,5),maskBox(4,1,4.12,5),maskBox(4.25,1,7,5)]],['2/0',[maskBox(1.3,2,2,3),maskBox(6.7,2,7.2,3)]]])};
let maskJob=0;
// Run the offline gdstk decoder in a short-lived worker. Only return contour data.
function maskDecode(bytes,root){
  const task=async function(e){
    try{
      const m=await createGdstkModule({noInitialRun:true});
      m.FS.writeFile('/layout',new Uint8Array(e.data.bytes));m.setInstanceThreshold(2147483647);
      const r=m.parseGdsToLayers('/layout',e.data.root?{root:e.data.root}:{});
      if(!r.ok||!r.hasGeometry||r.instanceGroups.length||!r.hierarchy?.cells||r.hierarchy.omitted)throw Error();
      const {cells,library}=r.hierarchy;
      if(cells.length>5000||r.layers.reduce((s,l)=>s+l.outlineVertexCount,0)>200000)throw Error();
      const layers=[],transfer=[];
      for(const l of r.layers){
        const idx=l.outlineIndices,v=l.vertices;
        const coords=new Float64Array(idx.length),ends=[];
        let start=0,first;
        for(let i=0;i<idx.length;i+=2){
          const k=idx[i];
          if(i===start)first=k;
          const x=v[k*2],y=v[k*2+1];
          if(!(Math.abs(x)<100000&&Math.abs(y)<100000))throw Error();
          coords[i]=x;coords[i+1]=y;
          if(idx[i+1]===first){start=i+2;ends.push(start)}
        }
        if(start!==idx.length)throw Error();
        if(ends.length){
          const offsets=Uint32Array.from(ends);
          layers.push([l.layer+'/'+l.datatype,coords,offsets]);
          transfer.push(coords.buffer,offsets.buffer);
        }
      }
      if(!layers.length)throw Error();
      postMessage({done:true,layers,format:r.format,unit:library.precision*1e6,roots:r.topCells,
        cells:cells.map(c=>({name:c.name,refs:c.refs.map(q=>[cells[q.cell].name,q.count])}))},transfer);
    }catch{postMessage({done:true,error:true})}
  };
  const src=Uint8Array.from(atob($('layoutEngine').textContent),c=>c.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([src,'\nonmessage='+task.toString()],{type:'text/javascript'}));
  return new Promise((resolve,reject)=>{
    const w=new Worker(url),timer=setTimeout(()=>finish(null),30000);
    function finish(r){
      clearTimeout(timer);w.terminate();URL.revokeObjectURL(url);
      if(r&&!r.error)resolve(r);else reject(new RangeError('Проверьте формат и размер топологии|Check layout format and size|检查版图格式和大小'));
    }
    w.onmessage=e=>{if(e.data?.done)finish(e.data)};
    w.onerror=e=>{e.preventDefault();finish(null)};
    w.postMessage({bytes,root},[bytes]);
  });
}
function layoutWindow(){
  const m=maskState,L=labText;
  maskPanel('maskLayout','<small>'+L('Учебные фрагменты до 16 МиБ и 200 000 вершин. Координаты в мкм. Жёлтая линия — сечение. A и B используются в редакторе и DRC.|Clips up to 16 MiB and 200,000 vertices. Units µm. Yellow section line. A and B feed editor and DRC.|最大 16 MiB、20 万顶点。单位 µm。黄色为截线。A 和 B 用于编辑与规则检查。')+'</small>'+
    '<div class="measureTools"><input type="file" id="maskFile" accept=".gds,.gdsii,.oas,.oasis"><select id="maskTop"></select><select id="maskA"></select><select id="maskB"></select></div>'+
    '<div class="measureTools">'+maskField('maskClip','x₀ y₀ x₁ y₁','')+maskField('maskY','Y','')+
    '<button id="maskApply">'+L('Применить|Apply|应用')+'</button><button id="maskReset">'+L('Весь кристалл|Full die|全部')+'</button><button id="maskSave">JSON ↓</button></div><div role="alert" id="maskError"></div><div id="maskResult"></div>');
  const file=$('maskFile');
  function show(){
    const keys=[...m.layers.keys()];
    $('maskTop').innerHTML=opt('',m.format+' · '+L('Все верхние|All roots|全部顶层'))+m.cells.map(c=>opt(c.name,c.name)).join('');
    $('maskTop').value=m.root||'';
    for(const [id,code,key] of [['maskA','A',m.layer],['maskB','B',m.second]]){
      $(id).innerHTML=keys.map(k=>opt(k,code+' · '+k)).join('');$(id).value=key;
    }
    $('maskClip').value=m.box.join(' ');$('maskY').value=m.y;draw();
  }
  function draw(){
    try{
      $('maskSave').disabled=true;$('maskResult').replaceChildren();
      const box=maskNumbers('maskClip',4),[x0,y0,x1,y1]=box,[y]=maskNumbers('maskY',1);
      labCheck(x1-x0>=.0001&&y1-y0>=.0001&&y>=y0&&y<=y1);
      const layer=$('maskA').value,second=$('maskB').value;
      const clip=key=>maskBoolean(m.layers.get(key),maskRect(box),0);
      const paths=clip(layer),other=second===layer?[]:clip(second),cuts=maskCuts(paths,y);
      const data={format:m.format,root:m.root||m.roots,dbu:m.unit,box,layer,second,y,cuts,area:maskArea(paths)};
      $('maskResult').innerHTML=labMetrics({'DBU, µm':m.unit,'Δx, µm':x1-x0,'Δy, µm':y1-y0,'A, µm²':data.area,'N':cuts.length})+
       maskDrawing([[paths,'#2bd7be'],[other,'#ff836b']],box,y)+
       '<p id="maskIntervals">A ∩ Y, µm · '+cuts.map(a=>a.map(v=>labNumber(v)).join(' … ')).join(' / ')+'</p>'+
       '<table><tr><th>'+L('Слой / тип|Layer / type|层 / 类型')+'</th><th>'+L('Контуры|Contours|轮廓')+'</th></tr>'+
       [...m.layers].map(([k,p])=>'<tr><td>'+esc(k)+'</td><td>'+p.length+'</td></tr>').join('')+'</table>'+
       '<details><summary>'+L('Иерархия|Hierarchy|层次')+'</summary>'+m.cells.map(c=>'<div>'+esc(c.name)+' → '+esc(c.refs.map(([name,n])=>name+' × '+n).join(', '))+'</div>').join('')+'</details>';
      Object.assign(m,{box,y,layer,second});$('maskError').textContent='';
      $('maskSave').disabled=false;$('maskSave').onclick=()=>download('section.json',JSON.stringify(data),'application/json');
    }catch(e){maskError(e)}
  }
  async function load(f,root){
    const job=++maskJob;
    try{
      labCheck(f&&f.size>0&&f.size<=16*1024**2);
      $('maskError').textContent='…';$('maskTop').disabled=true;
      const r=await maskDecode(await f.arrayBuffer(),root);
      if(job!==maskJob||!file.isConnected)return;
      const layers=new Map();
      for(const [key,coords,ends] of r.layers){
        const paths=[];
        let i=0;
        for(const end of ends){
          const path=[];
          for(;i<end;i+=2)path.push(maskXY(coords[i],coords[i+1]));
          if(path.length<3)continue;
          if(!ClipperLib.Clipper.Orientation(path))path.reverse();
          paths.push(path);
        }
        if(paths.length)layers.set(key,paths);
      }
      labCheck(layers.size);
      const box=maskBounds([...layers.values()].flat()),[layer,second=layer]=[...layers.keys()].sort();
      labCheck(box[2]>box[0]&&box[3]>box[1]);
      Object.assign(m,r,{file:f,root,layers,box,layer,second,y:(box[1]+box[3])/2});show();
    }catch(e){if(job===maskJob&&file.isConnected){show();maskError(e)}}
    finally{if(job===maskJob&&file.isConnected)$('maskTop').disabled=false}
  }
  file.onchange=()=>{if(file.files.length)load(file.files[0],'')};
  $('maskTop').onchange=()=>load(m.file,$('maskTop').value);
  $('maskApply').onclick=$('maskA').onchange=$('maskB').onchange=draw;
  $('maskReset').onclick=()=>{m.box=maskBounds([...m.layers.values()].flat());m.y=(m.box[1]+m.box[3])/2;show()};
  for(const id of ['maskClip','maskY'])$(id).oninput=()=>{$('maskSave').disabled=true};
  show();
}
lithoLab({name:'maskLayout',title:'Топология|Layout|版图',open:layoutWindow});
$('lithography').onclick=layoutWindow;
