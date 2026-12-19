'use strict';
const rfeLibrary=[
 {name:'Si',physics:'si',mat:'main/Si/Green-2008',color:'#70cce3'},
 {name:'SiO₂',physics:'sio2',mat:'main/SiO2/Malitson',color:'#acdfff'},
 {name:'ITO',physics:'ito',mat:'ec:ito',color:'#99e2cc'}
];
function projectModule(id,commands){
 return Object.freeze({id,version:1,commands:Object.keys(commands),execute(command,data){
  labCheck(Object.hasOwn(commands,command));return commands[command](data);
 }});
}
const projectModules={
 VLSI:projectModule('VLSI',{
  layers:()=>docs[active].films,
  select:i=>docs[active].rfeIndex=i,
  conductivity:()=>{const {rows,ox}=dvProfile();return rows.map(r=>({z_m:(ox+r.x)*1e-6,S_m:100*r.sigma}))}
 }),
 RFE:projectModule('RFE',{
  layers:data=>{
   labCheck(data?.version===2&&(!data.vlsi||data.vlsi.version===1),'Ожидается RFE v2 и обмен v1|Expected RFE v2 and exchange v1|需要 RFE v2 和交换格式 v1');
   const layers=data.project?.layers;
   labCheck(Array.isArray(layers)&&layers.length>0&&layers.length<=160);
   let z=0;
   return validFilms(layers.map(v=>{
    const mat=rfeLibrary.find(m=>m.mat===v.mat);
    labCheck(mat&&v.shape==='film'&&Number.isFinite(v.thickness)&&v.thickness>0,'Поддерживаются плёнки Si, SiO₂, ITO|Only Si, SiO₂, ITO films|仅支持 Si、SiO₂、ITO 薄膜');
    const a=z;z+=v.thickness;
    return {name:mat.name,a,b:z,x0:1,x1:1,sigma:0};
   }));
  },
  encode:films=>films.map(({name,a,b},i)=>{
   const material=rfeLibrary.find(m=>m.name===name.replace('SiO2','SiO₂'));
   labCheck(material&&Math.abs(a-(i?films[i-1].b:0))<1e-8);
   return {...material,x:180,y:180,shape:'film',thickness:b-a};
  })
 })
};
const rfeDefault={version:2,project:{name:'VLSI',mode:'tmm',lo:400,hi:1000,count:61,px:360,py:360,dx:5,r:210,t:210,pad:300,pml:500,decay:120,pol:'Ex',
 layers:[{shape:'film',mat:rfeLibrary[1].mat,thickness:100},{shape:'film',mat:rfeLibrary[0].mat,thickness:1000}]}};
courseLab({name:'rfeBridge',title:'Обмен RFEStudio|RFEStudio exchange|RFEStudio 交换',
 hint:'Плоские слои от поверхности вдоль +z. Геометрия в нм. Дополнительные поля vlsi в СИ. Пары z (мкм), P (Вт/м³) и λ (нм), ε′, ε″.|Planar layers along +z from the surface in nm. Additional vlsi fields in SI. Enter z (µm), P (W/m³) and λ (nm), ε′, ε″.|沿 +z 从表面起的平面薄膜 (nm)。扩展字段使用国际单位。输入 z (µm)、功率密度及波长、介电常数。',
 fields:[courseField('from','Стек|Stack|膜层',['RFE','VLSI']),['index','№',1,1,160],courseField('sigma','σ ICECREM',[...courseYN].reverse()),
 ['data','RFE .optics.json',JSON.stringify(rfeDefault)],['power','z, P','0 0\n0.1 1e8\n1.1 0'],['eps','λ, ε′, ε″','400 2.16 0\n800 2.11 0']],
 setup({id,calculate,result}){
  const dest=$(id('data')),upload=document.createElement('input');upload.type='file';upload.accept='.json';upload.id='rfeLoad';
  dest.parentNode.before(upload);
  upload.onchange=async()=>{
   const f=upload.files[0];if(!f)return;
   if(f.size>16000000){$('sheetError').textContent='≤ 16 MB';return}
   const text=await f.text();if(!dest.isConnected||upload.files[0]!==f)return;
   try{
    const data=JSON.parse(text);projectModules.RFE.execute('layers',data);
    dest.value=JSON.stringify({version:data.version,project:data.project,vlsi:data.vlsi});
    $(id('from')).value='RFE';$(id('index')).value=(data.vlsi?.selected??0)+1;
    $(id('power')).value=(data.vlsi?.power||[]).map(v=>v.z_m*1e6+' '+v.W_m3).join('\n');
    $(id('eps')).value=(data.vlsi?.epsilon||[]).map(v=>[v.lambda_m*1e9,v.real,v.imag].join(' ')).join('\n');
    calculate();
   }catch(e){$('sheetError').textContent=labText(e.message)}
  };
  courseLink('rfeSave','RFE ↓',()=>{if(!$('sheetJSON').disabled)download('stack.optics.json',JSON.stringify(result().bundle),'application/json')});
  courseLink('rfeEdit','В редактор слоёв|Open layer editor|打开膜层编辑器',()=>{
   if($('sheetJSON').disabled)return;
   projectModules.VLSI.execute('select',result().bundle.vlsi.selected);editFilms(result().films,true);
  });
  if(docs[active].films?.length&&docs[active].films.every(v=>rfeLibrary.some(m=>m.name===v.name.replace('SiO2','SiO₂')))){$(id('from')).value='VLSI';$(id('index')).value=(docs[active].rfeIndex||0)+1}
 },
 run({data,index,from,sigma,power,eps}){
  const {RFE,VLSI}=projectModules,src=from==='RFE'?JSON.parse(data):rfeDefault;
  const films=from==='RFE'?RFE.execute('layers',src):VLSI.execute('layers');
  labCheck(films?.[index-1]);
  const layers=RFE.execute('encode',films);
  const read=(s,n)=>{const v=labNumericLines(s,n);labCheck(v.every(([x],i)=>x>=0&&(!i||x>v[i-1][0])));return v};
  const fields={version:1,axis:'+z',selected:index-1,
   power:read(power,2).map(([x,p])=>({z_m:x*1e-6,W_m3:p})),
   epsilon:read(eps,3).map(([l,real,imag])=>({lambda_m:l*1e-9,real,imag})),
   conductivity:sigma==='yes'?VLSI.execute('conductivity'):src.vlsi?.conductivity||[]};
  const bundle={version:2,project:{...rfeDefault.project,layers},vlsi:fields};
  const rows=films.map((v,i)=>({layer:i+1,material:v.name,z0_nm:v.a,z1_nm:v.b,z1_um:v.b*.001,selected:i===index-1}));
  return {rows,bundle,films,catalog:Object.values(projectModules).map(m=>({id:m.id,commands:m.commands.join(' · ')}))};
 },
 view:r=>dvSvg(r.rows.map((v,i)=>{const w=680/r.rows.length;return dvBox(20+i*w,24,Math.max(1,w-1),48,v.selected?'#ffa452':'#99ccd9')+(r.rows.length<=8?dvLabel(20+(i+.5)*w,54,v.material)+dvLabel(20+(i+.5)*w,96,labNumber(v.z1_nm-v.z0_nm)+' nm'):'')}).join(''),112)+rsTable(r.rows)+rsTable(r.catalog)
});
