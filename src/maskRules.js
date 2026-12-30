'use strict';
function maskDRC(){
  const L=labText,m=maskState;
  const rules=['Ширина|Width|宽度','Зазор|Gap|间距','Окружение B|Enclosure B|包围 B','Перекрытие B|Overlap B|重叠 B','Угол|Angle|角度','Островок|Island|孤岛','Плотность|Density|密度'].map(L);
  const ids=['width','gap','enclosure','overlap','angle','island','density','maximum','window'];
  const units=['µm','µm','µm','%','°','µm²','%','%','µm'];
  const defaults={'Si-200':[.2,.2,.1,95,60,.7,20,80,2],'Si-90':[.09,.1,.06,90,45,.1,10,90,1]};
  maskPanel('maskRules','<small>'+L('Учебные правила. Ширина и зазор A измеряются сечениями X/Y между уровнями вершин. Для каждого окна B проверяются окружение слоем A и процент перекрытия. Островки по площади. Выберите строку для увеличения.|Teaching rules. A width and spacing use X/Y cuts between vertex levels. Check enclosure and overlap of each B contact by A. Islands by area. Select a row to zoom.|教学规则。沿顶点间的 X/Y 截线检查 A 宽度与间距。检查 A 对 B 的包围及重叠率。按面积查孤岛。选择行放大。')+'</small>'+
   '<div class="measureTools"><select id="drcTech">'+Object.keys(defaults).map(x=>opt(x,x)).join('')+'</select><button id="ruleStore">'+L('Сохранить правила|Save rules|保存规则')+'</button><button id="drcCheck">DRC</button><button id="drcCSV">CSV ↓</button><button id="drcAll">'+L('Обзор|Overview|全图')+'</button></div><div class="labGrid">'+
   ids.map((k,i)=>maskField('drc_'+k,(rules[i]||[L('Верхний предел|Upper limit|上限'),L('Окно|Window|窗口')][i-7])+' '+units[i],'')).join('')+'</div><div role="alert" id="maskError"></div><div id="drcMap"></div><div id="drcList"></div>');
  function check(save=false){
    $('drcCSV').disabled=true;$('drcList').replaceChildren();$('drcMap').replaceChildren();$('maskError').textContent='';
    try{
      const values=ids.map(k=>maskNumbers('drc_'+k,1)[0]),[width,gap,enc,overlap,angle,island,min,max,W]=values;
      labCheck(values.every(v=>v>=0)&&overlap<=100&&angle<=180&&min<=max&&max<=100&&W>=.001);
      const key='studio.drc.'+$('drcTech').value;
      const A=maskBoolean(m.layers.get(m.layer),maskRect(m.box),0),B=maskBoolean(m.layers.get(m.second),maskRect(m.box),0);
      const [x0,y0,x1,y1]=m.box,errors=[],seen=new Set(),vertices=A.flat().length;
      const cols=Math.ceil((x1-x0)/W),rows=Math.ceil((y1-y0)/W);
      labCheck(vertices<=4000&&cols*rows<=2500&&(cols*rows+B.length)*vertices<2e6,'Уменьшите область или увеличьте окно|Reduce clip or increase window size|缩小区域或增大窗口');
      function add(rule,x,y,x2,y2,value,limit){
        const id=[rule,x,y,x2,y2].join('/');
        if(seen.has(id))return;
        seen.add(id);errors.push({rule:ids[rule],x,y,x2,y2,value,limit,unit:units[rule]});
      }
      for(const swap of [false,true]){
        const paths=swap?A.map(p=>p.map(q=>({X:q.Y,Y:q.X}))):A;
        const levels=[...new Set(paths.flat().map(q=>q.Y))].sort((a,b)=>a-b);
        for(let j=1;j<levels.length;j++){
          const y=(levels[j-1]+levels[j])/(2*maskUnit),ends=maskCuts(paths,y).flat();
          for(let i=1;i<ends.length;i++){
            const l=ends[i-1],r=ends[i],k=i%2?0:1,limit=k?gap:width;
            if(r-l>0&&r-l<limit-1e-8)add(k,...(swap?[y,l,y,r]:[l,y,r,y]),r-l,limit);
          }
        }
      }
      for(const p of A){
        const box=maskBounds([p]),area=maskArea([p]);
        if(ClipperLib.Clipper.Orientation(p)&&area<island)add(5,...box,area,island);
        p.forEach((q,i)=>{
          const a=p[(i+1)%p.length],b=p[(i+p.length-1)%p.length];
          const d=Math.abs(Math.atan2((a.X-q.X)*(b.Y-q.Y)-(a.Y-q.Y)*(b.X-q.X),(a.X-q.X)*(b.X-q.X)+(a.Y-q.Y)*(b.Y-q.Y)))*180/Math.PI;
          if(d<angle)add(4,q.X/maskUnit,q.Y/maskUnit,a.X/maskUnit,a.Y/maskUnit,d,angle);
        });
      }
      for(const p of B)if(ClipperLib.Clipper.Orientation(p)){
        const box=maskBounds([p]),pct=100*maskArea(maskBoolean([p],A,0))/maskArea([p]);
        if(pct<overlap-1e-8)add(3,...box,pct,overlap);
        if(maskBoolean(maskOffset([p],enc),A,2).length){
          let lo=0,hi=enc;
          for(let j=0;j<15;j++){
            const d=(lo+hi)/2;
            if(maskBoolean(maskOffset([p],d),A,2).length)hi=d;else lo=d;
          }
          add(2,...box,lo,enc);
        }
      }
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const x=x0+i*W,y=y0+j*W,X=Math.min(x1,x+W),Y=Math.min(y1,y+W);
        if(X-x<.0001||Y-y<.0001)continue;
        const pct=100*maskArea(maskBoolean(A,[maskBox(x,y,X,Y)],0))/((X-x)*(Y-y));
        if(pct<min-1e-6||pct>max+1e-6)add(6,x,y,X,Y,pct,pct<min?min:max);
      }
      if(save)classroomStore.setItem(key,JSON.stringify(values));
      const label=q=>rules[ids.indexOf(q.rule)]+' · '+labNumber(q.value,4)+' '+q.unit;
      function focus(q){
        const pad=q?Math.max(.25,Math.hypot(q.x2-q.x,q.y2-q.y)*.5):0;
        const box=q?[Math.min(q.x,q.x2)-pad,Math.min(q.y,q.y2)-pad,Math.max(q.x,q.x2)+pad,Math.max(q.y,q.y2)+pad]:m.box;
        const markers=(q?[q]:errors.slice(0,250)).map(z=>'<path d="M'+z.x+' '+(-z.y)+'L'+z.x2+' '+(-z.y2)+'" stroke="#ff517a" stroke-width="3" vector-effect="non-scaling-stroke"/>').join('');
        const text=q?'<text x="'+q.x+'" y="'+(-q.y-pad*.12)+'" font-size="'+pad*.14+'" fill="#fff">'+labNumber(q.value,4)+' '+q.unit+'</text>':'';
        $('drcMap').innerHTML=labMetrics({'N':errors.length,A:m.layer,B:m.second,...(q?{'Δ':label(q),'x':q.x,'y':q.y}:{})})+
          maskDrawing([[A,'#27c5bc'],[B,'#fecc63']],box,null,markers+text);
      }
      focus();$('drcAll').onclick=()=>focus();
      $('drcList').innerHTML=errors.slice(0,500).map((q,i)=>'<button data-rule="'+q.rule+'" data-irow="'+i+'">'+esc(label(q))+' · ('+labNumber(q.x)+', '+labNumber(q.y)+')</button>').join('')+(errors.length>500?' … CSV':'');
      $('drcList').onclick=e=>{if(e.target.dataset.irow)focus(errors[+e.target.dataset.irow])};
      $('drcCSV').disabled=!errors.length;$('drcCSV').onclick=()=>matCurveCSV('drc.csv',errors);
    }catch(e){maskError(e)}
  }
  function load(){
    const k=$('drcTech').value;
    let a=defaults[k];
    try{const stored=JSON.parse(classroomStore.getItem('studio.drc.'+k));if(Array.isArray(stored)&&stored.length===ids.length)a=stored}catch{}
    ids.forEach((id,i)=>$('drc_'+id).value=a[i]);check();
  }
  $('drcTech').onchange=load;$('drcCheck').onclick=()=>check();$('ruleStore').onclick=()=>check(true);
  $('sheetRoot').oninput=()=>{$('drcCSV').disabled=true;$('drcList').replaceChildren();$('drcMap').replaceChildren()};
  load();
}
lithoLab({name:'maskRules',title:'Правила DRC|DRC rules|设计规则',open:maskDRC});
