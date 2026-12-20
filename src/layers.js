'use strict';
Object.assign(strings,{
  layersView:'Слои|Layers|材料层',
  layerScale:'Увеличить тонкие слои|Enlarge thin layers|放大薄层',
  meshCrop:'Только область сетки|Crop to mesh|仅显示网格区域',shownDepth:'Видимая глубина Si|Visible Si depth|可见硅深度',
  maskLayer:'Маска на схеме|Illustrate mask|显示示意掩膜',
  beamLayer:'Пучок на схеме|Illustrate ion beam|显示示意离子束',
  addFilm:'Добавить плёнку|Add film|添加薄膜',
  amorphous:'Аморфная|Amorphous|非晶',crystal:'Кристалл|Crystal|晶体',polyPhase:'Поликристалл|Polycrystal|多晶',
  thicknessNM:'Толщина, нм|Thickness, nm|厚度，nm',chooseBoundary:'Выделить границу|Highlight interface|高亮界面',
  layerHint:'Дополнительные плёнки, маска и стрелки нужны для иллюстрации. Они не изменяют одномерный расчёт. Справа показан профиль на сетке расчёта. Подложка за пределами сетки остаётся без кривой.|Extra films, mask and arrows are illustrations and do not affect the 1D solution. The profile on the right stops at the last computed depth.|附加薄膜、掩膜和箭头仅作说明，不参与一维计算。右侧曲线仅显示计算深度范围。',
  enlarged:'Масштаб по слоям|Layer-specific scale|分层比例',trueScale:'Единый масштаб|Uniform scale|统一比例',
  layerMaterial:'Материал|Material|材料',layerPhase:'Фаза|Phase|相',underlying:'Подложка Si|Si substrate|硅衬底'
});
$('layerLab').onclick=()=>{
  const r=current;
  if(!r)return;
  const oxide={name:'SiO₂',nm:r.ox*1000,phase:'amorphous'};
  const si={name:'Si',nm:Math.max(r.x.at(-1)-r.ox,(r.waferThickness||0)-(r.interfaceShift||0))*1000,phase:'crystal'};
  const layers=[oxide,si];
  dialog(tr('layersView'),'<div id="layerSheet"><div class="measureTools">'+['layerScale','meshCrop','maskLayer','beamLayer'].map(k=>'<label><input type="checkbox" id="'+k+'" '+(k==='layerScale'||r.beam&&k==='beamLayer'?'checked':'')+'>'+tr(k)+'</label>').join('')+
    '<button id="stackEdit">'+tr('stackEdit')+'</button><button id="addFilm">'+tr('addFilm')+'</button><label>'+tr('chooseBoundary')+'<select id="highlightBoundary"></select></label></div><div id="layerInput"></div><div id="crossView"></div><small>'+tr('layerHint')+'</small></div>');
  const resetView=svgView($('crossView'));
  $('stackEdit').onclick=()=>{
    let z=0;
    editFilms(layers.slice(0,-1).map(f=>({name:f.name,a:z,b:z+=f.nm,x0:1,x1:1,sigma:0})));
  };
  function fields(){
    $('layerInput').innerHTML=layers.slice(0,-2).map((f,i)=>'<div class="measureTools"><input aria-label="'+tr('layerMaterial')+'" maxlength="16" value="'+esc(f.name)+'"><select aria-label="'+tr('layerPhase')+'">'+['amorphous','crystal','polyPhase'].map(k=>opt(k,tr(k))).join('')+'</select><label>'+tr('thicknessNM')+'<input type="number" min="0.01" max="1000000" step="any" value="'+f.nm+'"></label><button>×</button></div>').join('');
    [...$('layerInput').children].forEach((row,i)=>{
      const [name,phase,label,remove]=row.children;
      phase.value=layers[i].phase;
      remove.onclick=()=>{layers.splice(i,1);fields()};
      row.onchange=()=>{
        const thickness=label.querySelector('input');
        if(!thickness.reportValidity())return;
        layers[i]={name:name.value||'?',phase:phase.value,nm:Number(thickness.value)};
        boundaries();
      };
    });
    $('addFilm').disabled=layers.length>=7;boundaries();
  }
  function boundaries(){
    $('highlightBoundary').innerHTML=layers.slice(1).map((s,i)=>opt(i,layers[i].name+' / '+s.name)).join('');
    $('highlightBoundary').selectedIndex=layers.length-2;render();
  }
  $('addFilm').onclick=()=>{layers.unshift({name:'Si₃N₄',phase:'amorphous',nm:20});fields()};
  for(const k of ['layerScale','meshCrop','maskLayer','beamLayer','highlightBoundary'])$(k).onchange=()=>render();
  function render(){
    const enhanced=$('layerScale').checked;
    const crop=$('meshCrop').checked;
    si.visible=crop?(r.x.at(-1)-r.ox)*1000:si.nm;
    const height=350,y0=86,total=layers.reduce((sum,f)=>sum+(f.visible??f.nm),0);
    let top=y0;
    for(const f of layers){
      f.y=top;
      const size=f.visible??f.nm;
      f.h=(enhanced?42:0)+(height-(enhanced?42*layers.length:0))*size/total;
      f.zoom=f.h/(height*size/total);
      top+=f.h;
    }
    const txt=(x,y,s,color='#274365',size=12)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'">'+esc(s)+'</text>';
    const scale=v=>v>=1000?fmt(v/1000,6)+' '+tr('um'):fmt(v,6)+' '+tr('nm');
    let svg='<svg viewBox="0 0 860 472" width="100%" xmlns="http://www.w3.org/2000/svg"><defs>'+
      ['amorphous','crystal','polyPhase'].map((k,j)=>'<pattern id="phase'+k+'" width="12" height="12" patternUnits="userSpaceOnUse"><path d="'+['M0 12L12 0','M0 6H12M6 0V12','M1 4L5 0H10L12 5L8 10L3 9Z'][j]+'" fill="none" stroke="#fff" opacity=".35"/></pattern>').join('')+'</defs>';
    svg+=txt(14,21,tr(enhanced?'enlarged':'trueScale'),'#115577',14)+txt(614,21,tr('total'),'#115577',14);
    const mask=$('maskLayer').checked;
    if(mask)svg+='<g class="maskLayer"><path d="M211 67H309V86H211ZM452 67H551V86H452Z" fill="#536581"/>'+txt(216,81,tr('maskLayer'),'white',10)+'</g>';
    if($('beamLayer').checked){
      svg+=txt(319,21,r.beam?[r.beam.symbol,r.beam.energy,r.beam.dose].join(' '):tr('IMPLANT'));
      for(let i=0;i<11;i++){
        const x=230+30*i,stop=mask&&(x<310||x>451)?65:84;
        svg+='<path class="beamArrow" stroke="#cf5423" stroke-width="2" fill="none" d="M'+x+' 30V'+stop+'m-4 -7l4 7 4 -7"/>';
      }
    }
    const accents=['#218f9c','#34598f','#8058ad','#527f74','#915a77','#68819d','#297fa4'];
    let labelY=60;
    for(const [i,f] of layers.entries()){
      const mid=f.y+f.h/2,size=f.visible??f.nm;
      labelY=Math.max(labelY+39,Math.min(mid,407-39*(layers.length-i-1)));
      svg+='<g class="film"><rect x="211" y="'+f.y+'" width="340" height="'+f.h+'" fill="'+accents[i]+'"/><rect x="211" y="'+f.y+'" width="340" height="'+f.h+'" fill="url(#phase'+f.phase+')"/>'+
        '<path d="M196 '+labelY+'L211 '+mid+'" stroke="#648497"/>'+txt(9,labelY-4,(f===si?tr('underlying'):f.name)+' · '+scale(f.nm),'#143e69',13)+
        txt(9,labelY+13,tr(f.phase)+(enhanced?' · ×'+fmt(f.zoom,4):''))+'</g>';
      if(f.h>=35){
        const bar=10**Math.floor(Math.log10(size*.8)),len=f.h*bar/size;
        svg+='<path class="layerRuler" stroke="white" stroke-width="1.7" d="M225 '+(mid-len/2)+'h8m-4 0v'+len+'m-4 0h8"/>'+txt(239,mid+4,scale(bar),'white');
      }
    }
    // Use the identical piecewise depth transformation for geometry and profiles.
    const Y=d=>d<r.ox?oxide.y+d/r.ox*oxide.h:si.y+(d-r.ox)*1000/si.visible*si.h;
    const original=Y(r.ox-(r.interfaceShift||0));
    const active=layers[1+Number($('highlightBoundary').value)].y;
    svg+='<path class="selectedBoundary" d="M205 '+active+'H838" stroke="#f18616" stroke-width="2.4"/>';
    if(crop)svg+=txt(580,458,tr('shownDepth')+' · '+scale(si.visible));
    if(original>=y0&&original<=top)svg+='<path class="originalLevel" d="M211 '+original+'H837" stroke="#031536" stroke-dasharray="5 4"/>';
    svg+=txt(211,458,'– –  '+tr('wafer')+' · '+fmt(-(r.interfaceShift||0)*1000,5)+' '+tr('nm'));
    const maxLog=Math.ceil(Math.log10(Math.max(1,...r.curves.map(c=>Math.max(...c.y)))));
    for(const [j,c] of r.curves.entries()){
      const path=r.x.map((x,i)=>(!i||i===r.no?'M':'L')+(600+225*Math.max(0,1+(Math.log10(Math.max(1,c.y[i]))-maxLog)/10))+' '+Y(x)).join(' ');
      svg+='<path class="layerProfile" d="'+path+'" stroke="'+colors[j]+'" stroke-width="2" fill="none"/>'+txt(605+j*36,45,c.symbol,colors[j],14);
    }
    svg+=txt(592,67,'10^'+(maxLog-10))+txt(729,67,'10^'+maxLog+' '+tr('cm'));
    $('crossView').innerHTML=svg+'</svg>';
    resetView();
  }
  fields();
};
