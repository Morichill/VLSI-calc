'use strict';
// Growth results are chronological. The film editor measures depth inward
// from the final surface. A conversion step consumes part of the Si substrate.
const growthModels=new Map();
function growthRead(raw){
 const state={};
 for(const [name,{fields}] of growthModels){
  const p=raw?.[name];
  if(!p)continue;
  const clean={};
  for(const [key,,v,min,max] of fields){
   const x=p[key];
   if(typeof v==='number'?Number.isFinite(x)&&x>=min&&x<=max:
     Array.isArray(v)?v.some(([k])=>k===x):typeof x==='string'&&x.length<=48000)clean[key]=x;
  }
  if(Object.keys(clean).length===fields.length)state[name]=clean;
 }
 return Object.keys(state).length?state:undefined;
}
function growthStack(r,base=[]){
 const old=validFilms(base);
 if(r.consumed>0&&old.length){
  labCheck(/^Si$/i.test(old[0].name)&&old[0].a===0&&old[0].b>r.consumed,
   'Для карбидизации нужен верхний слой Si достаточной толщины.|Carbonization requires enough Si at the surface.|碳化需足够厚的硅表层。');
  old[0].a+=r.consumed;
 }
 const layers=[];
 let depth=0;
 for(const {name,h,x=0} of [...(r.template||[]),...r.layers].reverse()){
  if(h<=0)continue;
  labCheck(h>=1e-6,'Слой тоньше 10⁻⁶ нм|Layer below 10⁻⁶ nm|层厚低于10⁻⁶ nm');
  layers.push({name,a:depth,b:depth+h,x0:x,x1:x,sigma:0});
  depth+=h;
 }
 const shift=depth-(r.consumed||0);
 return validFilms(layers.concat(old.map(f=>({...f,a:f.a+shift,b:f.b+shift}))));
}
function growthLab(sheet){
 const {name,fields}=sheet;
 growthModels.set(name,sheet);
 coatingLab({...sheet,view(r){
  return '<div class="measureTools"><button id="growthKeep">'+labText('Сохранить параметры в проекте|Keep inputs in project|保存参数到项目')+'</button>'+
   (r.layers.length?'<button id="growthStack" '+(r.layers.some(f=>f.h>0)?'':'disabled')+'>'+labText('Добавить в стек…|Add to stack…|添加到叠层…')+'</button>':'')+
   (r.layers.some(f=>f.h>0)?'<span>'+labText('Передать только толщину|Transfer thickness only|仅传递厚度')+'</span>'+
    ['porosity','misfitNet','columns'].map(k=>'<button data-section="'+k+'">'+labText(growthModels.get(k).title)+'</button>').join(''):'')+
   (r.radial?'<button id="growthRadius">r · h CSV ↓</button>':'')+
   '<span id="growthNote" role="status"></span></div>'+sheet.view(r)+
   '<small>'+labText('Учебная модель. Перед прогнозом подберите коэффициенты по измерениям установки.|Teaching model. Fit coefficients to equipment data before prediction.|教学模型。预测前请使用设备实测数据校准系数。')+'</small>';
 },setup({id,result}){
  const saved=docs[active].growth?.[name];
  if(saved)for(const [key] of fields)$(id(key)).value=saved[key];
  sheet.setup?.({id,result});
  $('sheetResult').onclick=e=>{
   const target=e.target.dataset.section;
   if(target){
    const h=trSum(result().layers.map(f=>f.h));
    labSheet(coatingSheets[target+'Lab']);
    $(target+'_h').value=h;
    if(target==='columns')$('columns_width').value=h*3;
    $('sheetRun').click();
    return;
   }
   if(e.target.id==='growthRadius')matCurveCSV(name+'-radial.csv',result().radial);
   if(e.target.id==='growthKeep'){
    (docs[active].growth??={})[name]={...result().input};
    changed=true;renderTabs();scheduleDraft();$('growthNote').textContent='✓ '+name;
   }
   if(e.target.id==='growthStack'){
    try{editFilms(growthStack(result(),docs[active].films),true)}
    catch(error){$('growthNote').textContent=error instanceof RangeError?labText(error.message):tr(error.message)}
   }
  };
 }});
}
const growthRate=(ref,E,T,T0)=>ref*Math.exp(E/trKB*(1/T0-1/T));
const growthSi=4.995e22,growthGe=4.414e22; // atoms/cm³, additive atomic volumes
const growthLayer=(si,ge)=>({name:ge===0?'Si':si===0?'Ge':'SiGe',h:1e7*(si/growthSi+ge/growthGe),x:ge/(si+ge||1)});
const growthTime=['t','t, s',120,0.01,86400];
