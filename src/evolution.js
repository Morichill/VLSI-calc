'use strict';
Object.assign(strings,{
  evolve:'Динамика|Evolution|演变',gasStop:'Пауза при смене среды|Pause on ambient change|气氛改变时暂停',
  syncEvo:'Сравнить по времени|Sync by time|按时间同步',solvedFrame:'Кадр расчёта|Solved frame|计算帧',
  interpFrame:'Интерполяция|Interpolated|插值',frameList:'Кадры|Frames|帧',openPlot:'Открыть снимок|Open snapshot|打开快照',
  frameHint:'Бирюзовая линия показывает движение границы Si в нм. Оранжевая показывает температуру. Точки PLOT открывают рассчитанные профили. Между кадрами линейно меняются только геометрия и температура.|Teal shows Si interface displacement in nm. Orange shows temperature. PLOT points open solved profiles. Only geometry and temperature are interpolated.|青色表示硅界面位移（nm），橙色表示温度。PLOT 点打开计算分布。仅几何和温度插值。',
  saveMotion:'Запомнить серию|Keep series|保留序列',limitSteps:'Записаны первые {N} внутренних шагов|First {N} internal steps kept|仅保留前 {N} 个内部步',
  gasChanged:'Смена среды|Ambient changed|气氛改变',crossTime:'Найти смещение Si, нм|Find Si shift, nm|查找硅位移，nm'
});
let heldMotion=null;
function frameAt(frames,t){
  let i=0,k=frames.length;
  while(i<k){const m=(i+k)>>1;if(frames[m].time<=t)i=m+1;else k=m}
  const a=frames[Math.max(0,i-1)],b=frames[i];
  if(!b||t<=a.time||b.time===a.time)return a;
  const f={...a,time:t,kind:'interpolation',plots:null};
  for(const key of ['temperature','front','oxide'])if(a[key]!=null&&b[key]!=null)f[key]=a[key]+(b[key]-a[key])*(t-a.time)/(b.time-a.time);
  return f;
}
$('evolve').onclick=()=>{
  if(!result?.frames?.length)return;
  const groups=[];
  for(const f of result.frames)(groups[f.experiment]??=[]).push(f);
  let frames,time=0,choice=null,timer=0,previous=0,other,total=0;
  const options=groups.map((fs,i)=>opt(i,'#'+(i+1)+' · '+fmt(fs.at(-1).time,6)+' '+tr('min'))).join('');
  dialog(tr('evolve'),'<div id="motion" class="scienceLab"><div class="measureTools"><select id="experiment">'+options+'</select><button id="keepMotion">'+tr('saveMotion')+'</button><label>'+tr('syncEvo')+' <select id="syncEvo"></select></label><button id="saveMotion">JSON ↓</button></div>'+
  '<div id="movingLayers"></div><input id="motionTime" type="range" min="0" step="any" value="0" style="width:100%">'+
  '<div class="measureTools"><button id="playMotion">▶</button><select id="motionSpeed">'+[.25,1,4,16].map(v=>opt(v,v+'×')).join('')+'</select><label><input type="checkbox" id="gasStop" checked>'+tr('gasStop')+'</label><span id="motionState" role="status"></span></div>'+
  '<div class="measureTools"><label>'+tr('frameList')+' <select id="motionFrame"></select></label><button id="openMotion">'+tr('openPlot')+'</button><label>'+tr('crossTime')+' <input id="shiftTarget" type="number" step="any" value="5"></label><button id="findMotion">→</button></div><small>'+tr('frameHint')+(result.truncated?' '+tr('limitSteps').replace('{N}',result.frameLimit):'')+'</small></div>');
  $('motionSpeed').value='1';$('experiment').value=current.experiment;
  const sync=()=>{$('syncEvo').innerHTML=opt('','—')+options+(heldMotion?opt('held',heldMotion.name):'')};
  sync();
  function stop(){cancelAnimationFrame(timer);timer=0;$('playMotion').textContent='▶'}
  $('motion').dataset.motion='';
  $('motion').addEventListener('pause-motion',()=>{if(timer)stop()});
  $('dialog').addEventListener('close',stop,{once:true});
  function labelFrame(f){
    const label=fmt(f.time,7)+' '+tr('min')+' · '+(f.plots?'PLOT '+(f.plots[0]+1):f.kind)+' · '+f.line;
    return Number.isFinite(f.pressureBar)?label+' · PRES '+fmt(f.pressureBar,7)+' '+tr('pressureUnit'):label;
  }
  function chart(fs,f,caption){
    const bounds=fs.reduce(([l,h],q)=>[Math.min(l,q.front-q.oxide),Math.max(h,q.front)],[0,.001]);
    const range=bounds[1]-bounds[0],x=t=>245+450*t/(total||1),y=z=>40+115*(z-bounds[0])/range;
    const temp=v=>155-115*v/1450;
    let front='',heat='',dots='';
    const stride=Math.ceil(fs.length/1600);let tick=0;
    for(const q of fs){
      if(q.kind==="OXID2"&&!q.plots&&tick++%stride)continue;
      front+=(front?'L':'M')+x(q.time).toFixed(2)+' '+y(q.front).toFixed(2);
      if(q.temperature!=null)heat+=(heat?'L':'M')+x(q.time).toFixed(2)+' '+temp(q.temperature).toFixed(2);
      if(q.plots)dots+='<circle class="plotMark" data-snap="'+q.plots[0]+'" cx="'+x(q.time)+'" cy="'+y(q.front)+'" r="5" fill="#065f67" stroke="white"><title>'+esc(labelFrame(q))+'</title></circle>';
    }
    const top=y(f.front-f.oxide),junction=y(f.front);
    return '<svg viewBox="0 0 730 214" width="100%"><text x="15" y="19">'+esc(caption)+' · '+esc(f.gas||f.kind)+'</text>'+
      '<rect x="15" y="'+junction+'" width="200" height="'+Math.max(0,167-junction)+'" fill="#31649d"/>'+
      '<rect x="15" y="'+top+'" width="200" height="'+(junction-top)+'" fill="#3bc1b8"/>'+
      '<path stroke="#718ca0" stroke-dasharray="4 3" d="M15 '+y(0)+'H215 M245 '+y(0)+'H695"/>'+
      '<text x="15" y="186">SiO₂ '+fmt(f.oxide*1000,5)+' '+tr('nm')+'</text><text x="15" y="204">Si Δ '+fmt(f.front*1000,5)+' '+tr('nm')+'</text>'+
      '<path fill="none" stroke="#06968b" stroke-width="2.3" d="'+front+'"/><path fill="none" stroke="#d85a20" stroke-width="2.3" d="'+heat+'"/>'+
      '<path stroke="#42546b" d="M245 35V167H695 M'+x(f.time)+' 33V167"/>'+dots+
      '<text x="246" y="187">0</text><text x="405" y="187">'+fmt(f.time,7)+' '+tr('min')+'</text><text x="626" y="187">'+fmt(total,6)+' '+tr('min')+'</text>'+
      '<text x="475" y="19" fill="#b44412">'+(f.temperature==null?'—':fmt(f.temperature,6))+' °C</text><text x="555" y="19">'+tr(f.kind==='interpolation'?'interpFrame':'solvedFrame')+'</text></svg>';
  }

  function render(message=''){
    const f=choice||frameAt(frames,time);
    $('motionTime').value=time;
    $('movingLayers').innerHTML=chart(frames,f,'A')+(other?chart(other,frameAt(other,time),'B'):'');
    if(other)for(const el of $('movingLayers').lastElementChild.querySelectorAll('[data-snap]'))el.removeAttribute('data-snap');
    $('openMotion').disabled=!f.plots;
    $('motionFrame').value=String(frames.indexOf(f));
    $('motionState').textContent=message||labelFrame(f);
  }
  function reset(){
    stop();time=0;frames=groups[+$('experiment').value];choice=frames[0];
    const value=$('syncEvo').value;
    other=value==='held'?heldMotion.frames:value?groups[+value]:null;
    total=Math.max(frames.at(-1).time,other?.at(-1).time||0);
    $('motionTime').max=total||1;
    $('motionTime').disabled=$('playMotion').disabled=!total;
    $('motionFrame').innerHTML=frames.map((f,i)=>opt(i,labelFrame(f))).join('');
    render();
  }
  $('keepMotion').onclick=()=>{heldMotion={name:fileName+' · #'+(1+Number($('experiment').value)),frames};sync();reset()};
  $('experiment').onchange=$('syncEvo').onchange=reset;
  $('motionTime').oninput=e=>{stop();choice=null;time=+e.target.value;render()};
  $('motionFrame').onchange=e=>{stop();choice=frames[+e.target.value];time=choice.time;render()};
  function open(i){
    if(i==null)return;
    stop();$('dialog').close();$('stage').value=i;hidden.clear();switchView('visual');
  }
  $('movingLayers').onclick=e=>{if(e.target.dataset.snap)open(+e.target.dataset.snap)};
  $('openMotion').onclick=()=>open((choice||frameAt(frames,time)).plots?.[0]);
  $('findMotion').onclick=()=>{
    stop();const target=Number($('shiftTarget').value)/1000;
    const hit=frames.find((f,i)=>i&&(frames[i-1].front-target)*(f.front-target)<=0);
    if(!hit){$('motionState').textContent=tr('missing');return}
    choice=hit;time=hit.time;render();
  };
  function tick(t){
    if(!$('dialog').open||!$('motion'))return;
    const next=Math.min(total,time+(t-previous)*total*Number($('motionSpeed').value)/20000);
    previous=t;
    const hit=$('gasStop').checked&&frames.find((f,i)=>f.time>time&&f.time<=next&&f.kind==='start'&&i>0&&frames[i-1].gas&&frames[i-1].gas!==f.gas);
    choice=hit||null;time=hit?hit.time:next;
    render(hit?tr('gasChanged'):'');
    if(hit||time>=total)stop();else timer=requestAnimationFrame(tick);
  }
  $('playMotion').onclick=()=>{
    if(timer){stop();return}
    if(time>=total)time=0;
    previous=performance.now();$('playMotion').textContent='Ⅱ';timer=requestAnimationFrame(tick);
  };
  $('saveMotion').onclick=()=>download('frames.json',JSON.stringify({units:{time:'min',temperature:'°C',front:'um',oxide:'um',pressureBar:'bar',durationMin:'min'},frames,comparison:other}),'application/json');
  reset();
};
