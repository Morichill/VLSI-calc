'use strict';
Object.assign(strings,{
  axes:'Оси и масштаб|Axes and scale|坐标轴和缩放',
  origin:'Нуль глубины|Depth origin|深度原点',
  outer:'Внешняя поверхность|Outer surface|外表面',
  wafer:'Исходная поверхность Si|Initial Si surface|初始硅表面',
  reverseDepth:'Обратное направление глубины|Reverse depth|反转深度方向',
  depthNM:'Глубина в нм|Depth in nm|以纳米显示深度',
  dualDepth:'Вторая ось в других единицах|Second depth axis in alternate units|另一单位的深度副轴',
  lockRange:'Общий масштаб этапов и окон|Lock scales across stages and windows|各阶段和窗口使用相同比例',
  minDepth:'Начало диапазона, мкм|Minimum depth, μm|最小深度，μm',
  maxDepth:'Конец диапазона, мкм|Maximum depth, μm|最大深度，μm',
  logFloor:'Нижняя граница log или N₀|Log lower limit or N₀|对数下限或 N₀',
  minorDepth:'Шаг малых делений, мкм|Minor tick spacing, μm|次刻度间距，μm',
  aspectY:'Единиц Y на 1 мкм (для log в декадах)|Y units per μm (decades for log)|每微米的纵轴单位（对数时为数量级）',
  autoAxis:'Авто|Auto|自动',
  axisNote:'Пустые поля задают автомасштаб. Значения по X вводятся в мкм независимо от подписей. После загрузки профиля начало пластины определяется заново.|Blank fields enable autoscale. X inputs are always in μm. Loading a profile resets the wafer reference.|留空时自动缩放。X 输入始终以 μm 为单位。载入分布后重置硅片基准。',
  badRange:'Проверьте диапазон и положительные шаги|Check range and positive steps|请检查范围和正步长',
  axisBack:'Предыдущий масштаб|Previous scale|上一个比例',axisForward:'Следующий масштаб|Next scale|下一个比例'
});
const axisDefault={origin:'outer',reverseDepth:false,depthNM:false,dualDepth:false,lockRange:false,
  minDepth:null,maxDepth:null,logFloor:null,minorDepth:null,aspectY:null};
let axes={...axisDefault},axisStack=[axes],axisIndex=0;
const depthOffset=r=>axes.origin==='outer'?0:(axes.origin==='wafer'?(r.interfaceShift||0):0)-r.ox;
function axisControls(){
  let html='<details id="axesBox"><summary>'+tr('axes')+'</summary><p>'+tr('axisNote')+'</p>';
  html+='<label class="row">'+tr('origin')+'<select id="origin">'+['outer','interface','wafer'].map(k=>opt(k,k==='interface'?'Si/SiO₂':tr(k))).join('')+'</select></label>';
  for(const k in axisDefault){
    if(k==='origin')continue;
    html+='<label class="row">'+tr(k)+(typeof axes[k]==='boolean'?'<input type="checkbox" id="'+k+'" '+(axes[k]?'checked':'')+'>':
      '<input type="number" step="any" id="'+k+'" placeholder="'+tr('autoAxis')+'" value="'+(axes[k]??'')+'">')+'</label>';
  }
  return html+'<div class="actions"><button id="axisBack">'+tr('axisBack')+'</button><button id="autoAxis">'+tr('autoAxis')+'</button><button id="axisForward">'+tr('axisForward')+'</button></div></details><p id="axisError" role="alert"></p>';
}
function bindAxes(){
  $('origin').value=axes.origin;
  $('axisBack').disabled=axisIndex===0;
  $('axisForward').disabled=axisIndex===axisStack.length-1;
  const recall=step=>{
    axes=axisStack[axisIndex+=step];$('dialog').close();draw();
  };
  $('axisBack').onclick=()=>recall(-1);
  $('axisForward').onclick=()=>recall(1);
  $('autoAxis').onclick=()=>{pushAxes({...axisDefault});$('dialog').close();draw()};
}
function pushAxes(next){
  if(JSON.stringify(next)===JSON.stringify(axes))return;
  axisStack.splice(axisIndex+1);
  axisStack.push(axes=next);
  if(axisStack.length>60)axisStack.shift();
  axisIndex=axisStack.length-1;
}
function saveAxes(){
  const next={...axes,origin:$('origin').value};
  for(const k in next){
    if(k==='origin')continue;
    const el=$(k);
    if(!el.reportValidity())return false;
    next[k]=el.type==='checkbox'?el.checked:el.value===''?null:el.valueAsNumber;
  }
  if(next.minDepth!=null&&next.maxDepth!=null&&next.maxDepth-next.minDepth<1e-10||
     ['logFloor','minorDepth','aspectY'].some(k=>next[k]!=null&&!(next[k]>=1e-35&&next[k]<=1e35))||
     Math.max(Math.abs(next.minDepth),Math.abs(next.maxDepth))>1e8){
    $('axesBox').open=true;$('axisError').textContent=tr('badRange');return false;
  }
  pushAxes(next);return true;
}
function axisFrame(w,h,plots,visible,quantity,signedLog){
  const all=axes.lockRange?result.plots.map((r,i)=>({...r,i})):plots;
  const curves=axes.lockRange?series(all):visible;
  const ref=all.at(-1),top=axes.dualDepth?60:34,l=65;
  const xmin=axes.minDepth??Math.min(...all.map(a=>(a.window?.[0]??0)+depthOffset(a)));
  const xmax=axes.maxDepth??Math.max(...all.map(a=>(a.window?.[1]??a.x.at(-1))+depthOffset(a)));
  if(!(xmax-xmin>=1e-10))return null;
  const ymax=Math.max(quantity==='fraction'?100:1e-30,...curves.map(s=>Math.max(...s.y.map(v=>signedLog?Math.abs(v):v))));
  const ymin=Math.min(0,...curves.map(s=>Math.min(...s.y)))*1.08;
  const heightY=ymax*1.08-ymin;
  const maxLog=!(quantity in units)&&quantity!=='fraction'&&ref.plotStyle.REPMAX?Math.log10(ref.plotStyle.REPMAX):Math.ceil(Math.log10(ymax));
  const minLog=axes.logFloor===null?maxLog-ref.decades:Math.log10(axes.logFloor);
  const decades=maxLog-minLog;
  if(log&&!(decades>0))return null;
  const span=Math.log10(1+10**decades);
  let width=w-l-20,height=h-top-43;
  if(axes.aspectY){
    const ratio=(log?signedLog?2*span:decades:heightY)/((xmax-xmin)*axes.aspectY);
    height=Math.min(height,width*ratio);width=Math.min(width,height/ratio);
  }
  if(height<10||width<20)return null;
  const bottom=top+height,right=l+width;
  const X=x=>l+(axes.reverseDepth?xmax-x:x-xmin)/(xmax-xmin)*width;
  const depthAt=x=>axes.reverseDepth?xmax-(x-l)/width*(xmax-xmin):xmin+(x-l)/width*(xmax-xmin);
  return {l,top,bottom,right,width,height,xmin,xmax,ymin,heightY,X,depthAt,decades,minLog,span};
}
