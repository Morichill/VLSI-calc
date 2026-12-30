'use strict';

function thermalSlice(result){
 const {source,target}=result,centerY=(target.y[0]+target.y.at(-1))/2;
 function series(grid,key){
  const upper=grid.y.findIndex(edge=>edge>centerY);
  const y=upper<0?grid.ny-1:upper-1;
  const row=grid.temperature.slice(y*grid.nx,(y+1)*grid.nx);
  return row.flatMap((v,i)=>[{x:grid.x[i],[key]:v},{x:grid.x[i+1],[key]:v}]);
 }
 const rows=[...series(source,'source'),...series(target,'target')];
 return labPlot(rows,'x',[
  ['source',labText('До переноса|Source|源网格')],
  ['target',labText('После переноса|Target|目标网格')]
 ],'x · m',labText('Срез по x · K|X section · K|沿 x 的截面 · K'));
}

function thermalErrorMap({target,discrepancy}){
 const peak=Math.max(...discrepancy.map(Math.abs)),{x,y,nx}=target;
 const width=x.at(-1)-x[0],height=y.at(-1)-y[0];
 const X=i=>600*(x[i]-x[0])/width,Y=i=>245*(y.at(-1)-y[i])/height;
 const cells=discrepancy.map((delta,i)=>{
  const ix=i%nx,iy=Math.floor(i/nx);
  const tone=delta<0?'24 88 165':'194 71 27';
  return '<rect x="'+X(ix)+'" y="'+Y(iy+1)+'" width="'+(X(ix+1)-X(ix))+'" height="'+(Y(iy)-Y(iy+1))+
   '" fill="rgb('+tone+')" fill-opacity="'+(peak?Math.abs(delta)/peak:0)+'" stroke="#7993a6" stroke-width=".65"><title>'+
   esc('('+ix+', '+iy+') · '+labNumber(delta)+' K')+'</title></rect>';
 }).join('');
 const label=labText('Карта отклонения от температуры исходной ячейки в центре целевой|Difference from source at target cell center|相对于目标单元中心处源网格的温差');
 return '<h4>'+label+'</h4><div>'+labText('Синий − · оранжевый +|Blue − · orange +|蓝色 − · 橙色 +')+' · '+labNumber(peak)+' K</div>'+
  '<svg id="thermalExchangeError" role="img" aria-label="'+esc(label)+'" viewBox="0 0 600 245" width="100%" style="max-height:250px">'+cells+'</svg>';
}

researchLab({
 name:'thermalExchange',title:'Обмен температурными полями|Thermal field exchange|温度场交换',
 hint:'Перенос температуры и мощности между прямоугольными сетками общей области.|Transfer temperature and power between rectilinear grids covering the same domain.|在覆盖同一区域的直角网格之间传递温度和功率。',
 fields:[['spec','Поля · JSON|Fields · JSON|场 · JSON',/*THERMAL_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return {...solveThermalExchange(spec),input:undefined}},
 view(result){
  const t=labText;
  return '<div id="thermalExchangeSummary">'+labMetrics({
   [t('Мощность на входе · Вт|Source power · W|源功率 · W')]:result.sourcePowerW,
   [t('Мощность после переноса · Вт|Target power · W|目标功率 · W')]:result.targetPowerW,
   [t('Невязка мощности · Вт|Power residual · W|功率残差 · W')]:result.powerResidualW
  })+'</div><button id="thermalExchangeHdf">HDF5 ↓</button><div id="thermalExchangeSlice">'+thermalSlice(result)+'</div>'+thermalErrorMap(result);
 },
 mount(result){
  const button=$('thermalExchangeHdf');
  button.onclick=async()=>{
   const controller=new AbortController();
   button.disabled=true;
   const finish=dialogLifetime(button,()=>{controller.abort();button.disabled=false});
   try{
    const template=await deferredAssets.load('thermalTemplate',controller.signal);
    if(button.isConnected&&!controller.signal.aborted){
     download('thermal-field.h5',new Blob([thermalHdf(result,template)],{type:'application/x-hdf5'}));
    }
   }catch(error){if(button.isConnected&&!controller.signal.aborted)$('sheetError').textContent=error.message}
   finally{finish()}
  };
 }
});
