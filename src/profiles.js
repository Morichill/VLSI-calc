'use strict';
Object.assign(strings,{
  both:'Полная и активная|Total and active|总浓度和电活性浓度',
  fraction:'Доля активации|Activation fraction|激活率',
  signedNet:'Компенсация Nᴅ − Nᴀ|Net doping Nᴅ − Nᴀ|净掺杂 Nᴅ − Nᴀ',
  profileOptions:'Отображение профилей|Profile display|曲线显示',
  dopantMarks:'Доноры ▲ и акцепторы ■|Donors ▲ and acceptors ■|施主 ▲ 和受主 ■',
  nodeMarks:'Узлы сетки|Mesh points|网格点',
  typeChanges:'Смена типа по полной концентрации в Si|Type changes from total doping in Si|硅中按总浓度计算的导电类型变化',
  endNames:'Подписи у концов линий|End labels|曲线末端标签',
  splitBoundary:'Разрыв на границе SiO₂/Si|Break at the SiO₂/Si interface|在 SiO₂/Si 界面处断开',
  measureFloor:'Предел обнаружения, см⁻³ (0 отключает)|Detection limit, cm⁻³ (0 disables)|检出限，cm⁻³（0 关闭）',
  netHelp:'Nᴅ − Nᴀ по полной концентрации. Знаковая шкала использует sign(N) · log₁₀(1 + abs(N)/N₀). N₀ зависит от числа декад. Крестики смены типа указывают интерполяцию в Si, а не электрические переходы.|Nᴅ − Nᴀ uses total doping. Signed scale uses sign(N) · log₁₀(1 + abs(N)/N₀), with N₀ set by the decade count. Type markers interpolate in Si and do not represent electrical junctions.|按总浓度计算 Nᴅ − Nᴀ。对称对数为 sign(N) · log₁₀(1 + abs(N)/N₀)，N₀ 取决于数量级数。类型变化标记由硅内插值得出，不代表电学结。',
  ratioHelp:'В Si доля равна 100 × активная / полная. При нулевом знаменателе ставится прочерк. Нулевая активная концентрация может означать отсутствие данных об активации.|In Si the fraction is 100 × active / total. Zero denominators are blank. Zero active values can also indicate missing activation data.|硅内激活率为 100 × 电活性浓度 / 总浓度。分母为零时显示横线。电活性浓度为零也可能表示缺少激活数据。'
});
const profileOptions={dopantMarks:false,nodeMarks:false,typeChanges:false,endNames:false,splitBoundary:true,measureFloor:0};
$('profileOptions').onclick=()=>{
  dialog(tr('profileOptions'),Object.keys(profileOptions).map(k=>k==='measureFloor'
    ?'<label class="row">'+tr(k)+'<input id="'+k+'" type="number" step="any" min="0" value="'+profileOptions[k]+'"></label>'
    :'<label class="row"><input type="checkbox" id="'+k+'" '+(profileOptions[k]?'checked':'')+'>'+tr(k)+'</label>').join('')+
    axisControls()+'<p>'+tr('netHelp')+'</p><p>'+tr('ratioHelp')+'</p><button class="primary" id="applyProfile">'+tr('apply')+'</button>');
  bindAxes();
  $('applyProfile').onclick=()=>{
    if(!$('measureFloor').reportValidity()||!saveAxes())return;
    for(const k in profileOptions)profileOptions[k]=k==='measureFloor'?Number($(k).value):$(k).checked;
    $('dialog').close();draw();
  };
};
// The Fortran table stores acceptors with positive sign.
function netDoping(r){
  return r.x.map((_,i)=>r.curves.reduce((a,c)=>a-c.sign*c.y[i],0));
}
function typeCrossings(r){
  const net=netDoping(r),xs=[];
  let prev=-1;
  for(let i=r.no;i<net.length;i++){
    if(!net[i])continue;
    if(prev>=0&&net[i]*net[prev]<0){
      xs.push(i===prev+1?r.x[prev]+(r.x[i]-r.x[prev])*net[prev]/(net[prev]-net[i]):(r.x[prev+1]+r.x[i-1])/2);
    }
    prev=i;
  }
  return xs;
}
function profilePath(s,X,Y,top,bottom,l,right,limit){
  let path='',marks='',last=null,move=true;
  const m=profileOptions,step=Math.max(1,Math.floor(s.x.length/9));
  for(let i=s.first||0;i<s.x.length;i++){
    const value=s.y[i];
    if(!Number.isFinite(value)){move=true;continue}
    const x=+X(s.x[i]).toFixed(2),y=+Y(value).toFixed(2);
    if(m.splitBoundary&&i===s.boundary)move=true;
    path+=(move?'M':'L')+x+' '+y+' ';move=false;
    if(x<l||x>right||y<top||y>bottom)continue;
    last={x,y,s};
    if(m.nodeMarks)marks+='<circle class="meshPoint" cx="'+x+'" cy="'+y+'" r="1.6"/>';
    if(m.dopantMarks&&s.sign&&i%step===0)marks+='<path transform="translate('+x+' '+y+')" '+(s.sign<0?'class="donor" d="M0 -4L4 3H-4Z"':'class="acceptor" d="M-3 -3H3V3H-3Z"')+'/>';
  }
  let svg='<path class="profileLine" d="'+path+'" stroke="'+s.color+'" fill="none" stroke-dasharray="'+(s.dash||'')+'" stroke-width="2.3" stroke-linejoin="round"/><g fill="'+s.color+'">'+marks+'</g>';
  if($('refs').checked)for(const c of s.refs)svg+=c.x.map((x,i)=>'<circle cx="'+X(x)+'" cy="'+Y(c.y[i])+'" r="2.6" stroke="'+s.color+'" stroke-width="1.4" fill="'+(limit&&c.y[i]<limit?'#ffc66c':'#fff')+'"/>').join('');
  return {svg,last};
}
function profileLabels(ends,top,bottom,right){
  const gap=15*access.labels/100;
  let out='',row=top-4;
  ends.sort((a,b)=>a.y-b.y);
  for(let i=0;i<ends.length;i++){
    const {x,y,s}=ends[i];
    row=Math.max(row+gap,Math.min(y+4,bottom-3-gap*(ends.length-1-i)));
    if(row>bottom)break;
    const anchor=x>right-120?'end':'start',tx=x+(anchor==='end'?-8:8);
    out+='<g fill="'+s.color+'"><path stroke="'+s.color+'" d="M'+x+' '+y+'L'+tx+' '+(row-4)+'"/><text class="endName" x="'+tx+'" y="'+row+'" font-size="11" text-anchor="'+anchor+'" stroke="white" stroke-width="3" paint-order="stroke">'+esc(s.name)+'</text></g>';
  }
  return out;
}
