'use strict';

function thermalHdf(result,template){
 const datasets={};
 for(const name of ['source','target']){
  const grid=result[name],shape=[grid.ny,grid.nx];
  datasets[name+'/x_edges_m']=[grid.x,[grid.x.length]];
  datasets[name+'/y_edges_m']=[grid.y,[grid.y.length]];
  datasets[name+'/temperature_K']=[grid.temperature,shape];
  datasets[name+'/power_W']=[grid.power,shape];
 }
 datasets['target/center_delta_K']=[result.discrepancy,[result.target.ny,result.target.nx]];
 datasets.translation_m=[result.translationM,[2]];
 const header=atob(template.header),entries=Object.entries(datasets);
 const length=entries.reduce((bytes,[,[data]])=>bytes+8*data.length,header.length);
 const output=new Uint8Array(length),view=new DataView(output.buffer);
 for(let i=0;i<header.length;i++)output[i]=header.charCodeAt(i);
 // Fields in the generated metadata are uint64 LE. The capped export fits uint32.
 view.setUint32(40,length,true);
 let offset=header.length;
 for(const [name,[data,shape]] of entries){
  const [dimensions,layout]=template.positions[name];
  shape.forEach((size,i)=>{
   view.setUint32(dimensions+8*i,size,true);
   view.setUint32(dimensions+8*(shape.length+i),size,true);
  });
  view.setUint32(layout,offset,true);
  view.setUint32(layout+8,8*data.length,true);
  for(const value of data){
   view.setFloat64(offset,value,true);
   offset+=8;
  }
 }
 return output;
}

if(typeof module!=='undefined'&&module.exports)module.exports={thermalHdf};
