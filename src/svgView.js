'use strict';
// Keep one live SVG. Change only its visible rectangle when navigating.
function svgView(host){
  const controls=document.createElement('div');
  controls.className='measureTools svgNavigation';
  const help=labText('Перетаскивайте для перемещения|Drag to pan|拖动平移');
  controls.innerHTML='<button data-step="-1" aria-label="−">−</button><output>100%</output>'+
    '<button data-step="1" aria-label="+">+</button><button data-step="0">'+labText('Сброс|Reset|重置')+'</button><small>'+help+'</small>';
  host.before(controls);
  const label=controls.querySelector('output');
  let base,svg,x=0,y=0,level=0,drag=null,moved=false;
  const scale=()=>2**(level/2);
  function paint(){
    const w=base.width/scale(),h=base.height/scale();
    x=Math.max(base.x,Math.min(base.x+base.width-w,x));
    y=Math.max(base.y,Math.min(base.y+base.height-h,y));
    svg.setAttribute('viewBox',[x,y,w,h].join(' '));
    svg.style.touchAction=level?'none':'pan-y';
    svg.style.cursor=level?'grab':'';
    label.textContent=Math.round(scale()*100)+'%';
    controls.querySelector('[data-step="-1"]').disabled=!level;
    controls.querySelector('[data-step="1"]').disabled=level===8;
  }
  function zoom(step,a=.5,b=.5){
    const old=1/scale();
    level=step?Math.min(8,Math.max(0,level+step)):0;
    x+=base.width*a*(old-1/scale());
    y+=base.height*b*(old-1/scale());
    paint();
  }
  controls.onclick=e=>{if(e.target.dataset.step!=null)zoom(+e.target.dataset.step)};
  return ()=>{
    svg=host.querySelector('svg');
    controls.hidden=!svg;
    if(!svg)return;
    const v=svg.viewBox.baseVal;
    base={x:v.x,y:v.y,width:v.width,height:v.height};
    x=v.x;y=v.y;level=0;drag=null;moved=false;
    svg.style.touchAction='pan-y';
    svg.setAttribute('tabindex','0');
    svg.setAttribute('aria-label',help);
    svg.onwheel=e=>{
      if(!e.deltaY||e.ctrlKey)return;
      e.preventDefault();
      const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      zoom(e.deltaY<0?1:-1,(point.x-x)*scale()/base.width,(point.y-y)*scale()/base.height);
    };
    svg.onpointerdown=e=>{
      moved=false;
      if(!level||e.button!==0)return;
      drag={id:e.pointerId,cx:e.clientX,cy:e.clientY,x,y,unit:svg.getScreenCTM().a};
    };
    svg.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.cx,dy=e.clientY-drag.cy;
      if(!moved&&Math.hypot(dx,dy)<3)return;
      if(!moved)svg.setPointerCapture(e.pointerId);
      moved=true;x=drag.x-dx/drag.unit;y=drag.y-dy/drag.unit;
      paint();
    };
    svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=()=>{drag=null};
    svg.onpointerleave=()=>{if(!moved)drag=null};
    svg.onclick=e=>{if(moved){e.stopPropagation();moved=false}};
    svg.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))return;
      e.preventDefault();
      if(!e.key.startsWith('Arrow'))return zoom(e.key==='Home'?0:e.key==='-'?-1:1);
      x+=((e.key==='ArrowRight')-(e.key==='ArrowLeft'))*base.width/scale()/8;
      y+=((e.key==='ArrowDown')-(e.key==='ArrowUp'))*base.height/scale()/8;
      paint();
    };
    paint();
  };
}
