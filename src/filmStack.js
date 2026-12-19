'use strict';
Object.assign(strings,{
 stackEdit:'Редактор стека|Layer editor|叠层编辑器',cutFilm:'Разделить|Split|拆分',joinFilm:'Объединить со следующим|Merge with next|与下一层合并',
 flipGrowth:'Инвертировать рост|Reverse growth|反转生长顺序',repeatFilms:'Повторить период|Repeat period|重复周期',
 lockFilms:'Фиксировать высоту|Lock total height|锁定总高度',filmEdges:'Соседства|Adjacencies|相邻层',
 filmBad:'Проверьте границы, состав и шероховатость|Check bounds, composition and roughness|请检查边界、组分和粗糙度',
 filmCross:'Есть перекрытие слоёв|Layers overlap|膜层相交',filmLock:'Высота зафиксирована|Height is locked|高度已锁定',
 filmMerge:'Нужны смежные однородные слои одного состава|Requires adjacent uniform identical layers|需要相邻且组分一致的均匀层',
 filmHint:'z растёт от поверхности вглубь. x₀ и x₁ — доля компонента на краях с линейным переходом. σ — среднеквадратическая шероховатость нижней границы. Повторяется весь стек. Геометрия не изменяет команды ICE.|Depth increases inward. x₀ and x₁ are endpoint fractions with a linear gradient. σ is bottom-interface RMS roughness. Repeat copies the entire stack. Geometry does not modify ICE commands.|深度从表面向内增加。x₀ 和 x₁ 为线性变化的两端组分，σ 为下界面均方根粗糙度。重复整个叠层。几何结构不改变 ICE 命令。'
});
function validFilms(rows){
  if(!Array.isArray(rows)||rows.length>160)throw Error('filmBad');
  const list=rows.map(({name,a,b,x0,x1,sigma,topSigma=0})=>{
    if(typeof name!=='string'||!name.trim()||name.length>32||![a,b,x0,x1,sigma,topSigma].every(Number.isFinite)||
      a<0||b-a<1e-6||b>1e10||Math.min(x0,x1,sigma,topSigma)<0||Math.max(x0,x1)>1||Math.max(sigma,topSigma)>1e10)throw Error('filmBad');
    return {name:name.trim(),a,b,x0,x1,sigma,topSigma};
  }).sort((l,r)=>l.a-r.a);
  if(list.some((f,i)=>i&&f.a<list[i-1].b-1e-8))throw Error('filmCross');
  for(let i=1;i<list.length;i++)if(Math.abs(list[i].a-list[i-1].b)<1e-8)list[i].topSigma=list[i-1].sigma;
  return list;
}
function editFilms(seed,useSeed=false){
  let films=validFilms(useSeed?seed:(docs[active].films??seed)),index=Math.min(Math.max(0,films.length-1),docs[active].rfeIndex||0),lock=null;
  const span=list=>list.length?list.at(-1).b-list[0].a:0;
  const entry=(id,label,value)=>'<label>'+label+'<input id="'+id+'" type="number" step="any" value="'+value+'"></label>';
  const action=k=>'<button id="'+k+'">'+tr(k)+'</button>';
  dialog(tr('stackEdit'),'<div id="filmLab" class="scienceLab"><small>'+tr('filmHint')+'</small><div class="measureTools"><label>'+tr('layerMaterial')+'<input id="fName" maxlength="32"></label>'+
    ['a','b','x0','x1','sigma'].map((k,j)=>entry('f'+k,['z₀ nm','z₁ nm','x₀','x₁','σ nm'][j],0)).join('')+'</div>'+
    '<div class="measureTools">'+action('addFilm')+'<button id="editFilm">'+tr('apply')+' ✓</button><button id="deleteFilm">−</button>'+entry('cutZnm','z nm',0)+action('cutFilm')+action('joinFilm')+'</div>'+
    '<div class="measureTools">'+entry('filmCount','N',2)+action('repeatFilms')+action('flipGrowth')+checkBox('lockFilms',tr('lockFilms'),false)+'<strong id="spanFilm"></strong></div>'+
    '<p id="filmError" role="alert"></p><div id="filmStrip"></div><div id="filmRows"></div><div id="filmEdges"></div><div class="actions"><button id="useStack" class="primary">'+tr('save')+'</button><button id="stackJson">JSON ↓</button></div></div>');
  function paint(){
    const height=span(films);
    $('spanFilm').textContent='H = '+fmt(height,9)+' nm';
    $('filmRows').innerHTML='<table><thead><tr>'+['#',tr('layerMaterial'),'z₀ nm','z₁ nm','Δz nm','x₀ → x₁','σ₀ → σ₁ nm'].map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+
      films.map((f,i)=>'<tr data-film="'+i+'" aria-selected="'+(i===index)+'"><td>'+(i+1)+'</td><td>'+esc(f.name)+'</td><td>'+fmt(f.a,9)+'</td><td>'+fmt(f.b,9)+'</td><td>'+fmt(f.b-f.a,9)+'</td><td>'+fmt(f.x0,6)+' → '+fmt(f.x1,6)+'</td><td>'+fmt(f.topSigma,6)+' → '+fmt(f.sigma,6)+'</td></tr>').join('')+'</tbody></table>';
    $('filmStrip').innerHTML=films.map((f,i)=>'<span title="'+esc(f.name)+'" style="left:'+100*(f.a-films[0].a)/height+'%;width:'+100*(f.b-f.a)/height+'%;background:linear-gradient(90deg,hsl('+(195+60*f.x0)+' 62% 43%),hsl('+(195+60*f.x1)+' 62% 43%))"></span>').join('');
    const pairs=[];
    films.forEach((f,i)=>{if(i&&Math.abs(f.a-films[i-1].b)<1e-8)pairs.push(i+' ↔ '+(i+1)+' ('+fmt(f.a,9)+' nm)')});
    $('filmEdges').textContent=tr('filmEdges')+' · '+(pairs.join(' · ')||'—');
    const row=films[index]||{name:'SiO₂',a:0,b:5,x0:1,x1:1,sigma:0};
    $('fName').value=row.name;
    for(const k of ['a','b','x0','x1','sigma'])$('f'+k).value=row[k];
    $('cutZnm').value=(row.a+row.b)/2;
    for(const k of ['editFilm','deleteFilm','cutFilm','flipGrowth','joinFilm','repeatFilms'])$(k).disabled=!films.length;
  }
  function mutate(fn){
    try{
      const next=validFilms(fn(films.map(f=>({...f}))));
      if(lock!=null&&Math.abs(span(next)-lock)>1e-7)throw Error('filmLock');
      films=next;index=Math.max(0,Math.min(index,films.length-1));$('filmError').textContent='';paint();
    }catch(e){$('filmError').textContent=tr(e.message)}
  }
  const read=()=>({name:$('fName').value,...Object.fromEntries(['a','b','x0','x1','sigma'].map(k=>[k,$('f'+k).valueAsNumber]))});
  $('filmRows').onclick=e=>{const row=e.target.closest('[data-film]');if(row){index=+row.dataset.film;paint()}};
  $('addFilm').onclick=()=>mutate(list=>list.concat(read()));
  $('editFilm').onclick=()=>mutate(list=>{list[index]={...list[index],...read()};return list});
  $('deleteFilm').onclick=()=>mutate(list=>list.filter((_,i)=>i!==index));
  $('cutFilm').onclick=()=>mutate(list=>{
    const f=list[index],z=$('cutZnm').valueAsNumber;
    const x=f.x0+(f.x1-f.x0)*(z-f.a)/(f.b-f.a);
    list.splice(index,1,{...f,b:z,x1:x,sigma:0},{...f,a:z,x0:x});return list;
  });
  $('joinFilm').onclick=()=>mutate(list=>{
    const f=list[index],g=list[index+1];
    if(!g||f.name!==g.name||f.x0!==f.x1||g.x0!==g.x1||f.x1!==g.x0||Math.abs(f.b-g.a)>1e-8||f.sigma!==0)throw Error('filmMerge');
    list.splice(index,2,{...f,b:g.b,sigma:g.sigma});return list;
  });
  $('lockFilms').onchange=e=>lock=e.target.checked?span(films):null;
  $('repeatFilms').onclick=()=>mutate(list=>{
    const n=$('filmCount').valueAsNumber;
    if(!Number.isInteger(n)||n<2||n*list.length>160)throw Error('filmBad');
    return Array.from({length:n},(_,i)=>list.map(f=>({...f,a:f.a+i*span(list),b:f.b+i*span(list)}))).flat();
  });
  $('flipGrowth').onclick=()=>mutate(list=>{
    const sum=list[0].a+list.at(-1).b;
    return list.map((f,i)=>({...f,a:sum-f.b,b:sum-f.a,x0:f.x1,x1:f.x0,sigma:f.topSigma,topSigma:f.sigma}));
  });
  $('useStack').onclick=()=>{docs[active].films=films;docs[active].rfeIndex=index;changed=true;renderTabs();scheduleDraft();$('dialog').close()};
  $('stackJson').onclick=()=>download('films.json',JSON.stringify({units:'nm',films},null,2),'application/json');
  paint();
}
