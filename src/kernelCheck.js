'use strict';
// Runs in a short-lived worker, independent of the current recipe.
function checkPortableKernel(fixtures){
 const k=iceKernel(),base=0x90000/4,{I,F,invoke}=k,header=[];
 const args=Array.from({length:14},(_,i)=>(base+i)*4);
 k.io.now=new Date(1996,4,22,14,2,1);
 k.io.legacyDate=true;
 k.io.documentLine=s=>header.push(s.trimEnd());
 I[base]=1;invoke('DOINIT',[args[0]]);
 const counts={IMPPAR:0,AMOIMP:0,CUMIN:0},errors=[];
 function compare(proc,x,expected,actual){
  counts[proc]++;
  for(let i=0;i<expected.length;i++){
   if(expected[i]!==actual[i])errors.push([proc,x,i+1,expected[i],actual[i]]);
  }
 }
 for(const [[proc,id,energy,dose],expected] of fixtures.implant){
  const imp=proc==='IMPPAR';
  I.fill(-1,base,base+14);
  I[base+(imp?1:0)]=id;F[base+(imp?0:1)]=energy;
  if(!imp)F[base+2]=dose;
  invoke(proc,imp?args:args.slice(0,6));
  compare(proc,id+' / '+energy,expected,I.subarray(base+(imp?2:3)));
 }
 for(const [x,y] of fixtures.cumin){
  F[base]=x;
  compare('CUMIN',x,[y],[invoke('CUMIN',[args[0]])]);
 }
 for(const [proc,rows] of Object.entries(fixtures.thermal)){
  counts[proc]=0;
  const {cases,setup}=thermalCases(proc,iceKernel,processFlow);
  for(const c of Array.isArray(cases)?cases:Object.keys(cases)){
   const name=typeof c==='string'?c:proc==='OXITRI'?c.join('-'):c[0];
   const {b,run,steps=[]}=setup(c);
   run();
   const [words,times]=rows[name],memory=new Uint32Array(b.buffer);
   const expected=Object.values(words).concat(times.length,times.flat());
   const actual=Object.keys(words).map(a=>memory[Number(a)/4]).concat(steps.length,steps.flat());
   compare(proc,name,expected,actual);
  }
 }
 for(const [proc,rows] of Object.entries(fixtures.electrical)){
  counts[proc]=0;
  const {cases,setup}=electricalCases(proc,iceKernel,processFlow);
  for(const [index,row] of cases.entries()){
   const {run,I}=setup(row);
   run();
   const words=rows[index];
   compare(proc,row.join(' / '),Object.values(words),Object.keys(words).map(a=>I[Number(a)/4]));
  }
 }
 return {header,counts,errors};
}
function kernelPanel(){
 return '<details id="kernelPanel"><summary>DOINIT · IMPPAR · AMOIMP · CUMIN · OXID1 · OXID2 · OXITRI · EPI · RESDEP · SESTRT · UTH · CNIEFF · UMOD · CHASUM · SENSIT · ANPASS</summary><p>'+
 labText('Сравните результаты этого компьютера с образцами Win386. Для CUMIN при неопределённом выходе использован нулевой стек.|Compare this device with Win386 samples. Undefined CUMIN outputs use a zeroed stack.|与 Win386 样本比较。CUMIN 未定义的结果使用清零的堆栈。')+
 '</p><button id="checkKernel">'+labText('Проверить ядро|Check kernel|检查内核')+'</button><pre id="kernelResult" role="status"></pre></details>';
}
async function checkKernel(){
 const out=$('kernelResult'),button=$('checkKernel');
 const root=$('kernelPanel'),controller=new AbortController();
 button.disabled=true;out.textContent=tr('wait');
 let job;
 const finish=dialogLifetime(root,()=>{
  controller.abort();
  job?.stop();button.disabled=false;
 });
 try{
  const fixtures=await deferredAssets.load('kernelFixtures',controller.signal);
  if(controller.signal.aborted||!root.isConnected)return;
  const source=$('worker').textContent+'\n'+checkPortableKernel.toString()+
   '\nonmessage=e=>postMessage(checkPortableKernel(e.data));';
  job=dialogWorker(root,source);
  job.task.onerror=e=>{out.textContent=e.message;finish()};
  job.task.onmessage=({data:{header,counts,errors}})=>{
   out.textContent=Object.entries(counts).map(([key,n])=>key+' × '+n).join(' · ')+
    '\n'+labText('Расхождения|Mismatches|差异')+' = '+errors.length+
    (errors.length?'\n'+errors.slice(0,8).map(row=>row.join(' · ')).join('\n'):'')+
    '\n\nDOINIT\n'+header.join('\n');
   finish();
  };
  job.task.postMessage(fixtures);
 }catch(e){if(!controller.signal.aborted)out.textContent=e.message;finish()}
}
