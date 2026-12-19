'use strict';
function diffusionKernel(simd){
 if(typeof WebAssembly==='undefined')return null;
 for(let lane=Number(simd);lane>=0;lane--){
  const bytes=Uint8Array.from(atob(diffusionBinary[lane]),ch=>ch.charCodeAt(0));
  try{
   const {step,mem}=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
   return {step,data:new Float64Array(mem.buffer,0,6),mode:lane?'SIMD':'scalar'};
  }catch{}
 }
 return null;
}
let platformStencil=diffusionKernel(true);
function diffusionInterior(input,out,alpha,kernel){
 if(!kernel)return;
 const {step,data}=kernel;
 for(let i=1;i<input.length-2;i+=2){
  for(let j=0;j<4;j++)data[j]=input[i+j-1];
  step(alpha);out[i]=data[4];out[i+1]=data[5];
 }
}
function platformCheck(kernel){
 const a=[1,3,6,4,1,0],b=a.slice();
 for(let i=1;i<5;i++)b[i]=a[i]+.25*((a[i+1]-a[i])-(a[i]-a[i-1]));
 diffusionInterior(a,b,.25,kernel);
 return b;
}
const platformRef=[1,3.25,4.75,3.75,1.5,0];
const platformBoot=platformCheck(platformStencil).every((x,i)=>x===platformRef[i]);
if(!platformBoot)platformStencil=null;
function ulpDifference(a,b){
 labCheck(Number.isFinite(a)&&Number.isFinite(b));
 const buf=new DataView(new ArrayBuffer(8));
 function code(v){buf.setFloat64(0,Math.abs(v));return (v<0?-1n:1n)*buf.getBigUint64(0)}
 const delta=code(a)-code(b);return String(delta<0n?-delta:delta);
}
const platformKeys=['course','research','materials','nano','devices','transport','waferDesign'];
courseLab({name:'platformLab',title:'Самопроверка|Diagnostics|自检',
 hint:'Контрольный шаг диффузии и сравнение с отчётом другой машины. Режим применяется к формуле Фика. Пакет локализации меняет подписи инструментов.|Check a diffusion step and compare a report from another system. Mode applies to the Fick exercise. Locale packs change tool labels.|扩散单步自检并比较其他系统的报告。模式用于菲克实验。语言包修改工具标签。',
 fields:[courseField('path','WebAssembly',['auto','scalar','JS']),['ref','VLSI.check/1','']],
 setup({id,calculate,result}){
  const input=document.createElement('input');input.type='file';input.id='checkFile';input.accept='.json';$(id('ref')).parentNode.after(input);
  const pack=document.createElement('input');pack.type='file';pack.id='packFile';pack.accept='.json';pack.style.display='none';input.after(pack);
  input.onchange=async()=>{const f=input.files[0];if(f&&f.size<=8192){$(id('ref')).value=await f.text();calculate()}};
  courseLink('reportCheck','ULP ↓',()=>{if(!$('sheetJSON').disabled)download('check.json',JSON.stringify(result().report),'application/json')});
  courseLink('packSave','RU / EN / ZH ↓',()=>download('locale.json',JSON.stringify({version:1,labels:Object.fromEntries(platformKeys.map(k=>[k,strings[k]]))}),'application/json'));
  courseLink('packLoad','RU / EN / ZH ↑',()=>pack.click());
  pack.onchange=async()=>{
   try{
    const f=pack.files[0];labCheck(f.size<16384);
    const p=JSON.parse(await f.text());
    labCheck(p.version===1&&platformKeys.every(k=>typeof p.labels?.[k]==='string'&&p.labels[k].split('|').length===3&&!/[<>&]/.test(p.labels[k])));
    for(const k of platformKeys)strings[k]=p.labels[k];staticLabels();
   }catch{$('sheetError').textContent='Locale v1'}
  };
  if(!window.studioDesktop&&navigator.userAgentData?.getHighEntropyValues){
   const dest=$(id('path'));
   navigator.userAgentData.getHighEntropyValues(['architecture','bitness']).then(v=>{
    if(dest.isConnected&&v.architecture){dest.info=v;calculate()}
   }).catch(()=>{});
  }
 },
 run({path,ref}){
  const e=window.studioDesktop,b=$('platformLab_path').info;
  const arch=e?.architecture||b?.architecture||'?',bits=e?(/64/.test(arch)?64:32):b?.bitness||'?';
  const kernel=path==='JS'?null:diffusionKernel(path==='auto'),values=platformCheck(kernel);
  const report={format:'VLSI.check/1',platform:e?.platform||navigator.userAgentData?.platform||'?',arch,bits,mode:kernel?.mode||'JS',values};
  const other=ref?JSON.parse(ref):{...report,values:platformRef};
  labCheck(other?.format===report.format&&Array.isArray(other.values)&&values.length===other.values.length);
  const rows=values.map((x,i)=>({i,x,reference:other.values[i],ULP:ulpDifference(x,other.values[i])}));
  const valid=values.every((x,i)=>platformRef[i]===x);if(valid)platformStencil=kernel;
  return {report,valid,boot:platformBoot,rows};
 },
 view:r=>labMetrics({OS:r.report.platform,CPU:r.report.arch,Compact:compactMode?'✓':'–',bit:r.report.bits,WebAssembly:r.report.mode,boot:r.boot?'✓':'×',test:r.valid?'✓':'×'})+
 depCurve(r.rows,'i',['x','reference'],'i','C')+rsTable(r.rows)
});
