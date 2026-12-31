'use strict';
// Execute the same worker entry point and generated kernel as the application.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('src/'+f+'.js','utf8');
const html=fs.readFileSync('ICECREM.html','utf8');
const match=/<script id="worker" type="text\/plain">([\s\S]*?)<\/script>/.exec(html);
assert(match,'Packaged worker is missing');
const body=match[1];
const worker=Function('self','postMessage','module',body+'\nreturn rsJob');
let result;
const create=()=>worker({},r=>result=r,undefined);
const job=create();
function trial(j,energy,conc=1e15){
 const text='GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC='+conc+
  '\nIMPLANT ELEM=P ENERGY='+energy+' DOSE=1e13\nPLOT';
 j({data:{text,line:3}});
 const {times,reused,...numbers}=result;
 return numbers;
}
for(const [energy,conc] of [[50],[75],[85,1e16],[-1],[75],[50]]){
 const expected=trial(create(),energy,conc);
 assert.deepEqual(trial(job,energy,conc),expected);
}
const Native=global.ArrayBuffer;
let count=0;
global.ArrayBuffer=class extends Native{
 constructor(n){super(n);if(n===1048576)count++}
};
const start=performance.now();
try{
 const batch=create();
 for(let j=0;j<100;j++){
  assert.equal(trial(batch,40+j).state,'ok');
  assert.equal(!!result.reused,j>0);
 }
}finally{global.ArrayBuffer=Native}
console.log('100 parameter sweep jobs, kernel images',count,'ms',Math.round(performance.now()-start));
assert.equal(count,1);

for(const mode of [2,5]){
 const k=require('../src/kernel')();
 const counter=(mode===2?0x7ddc0:0x7ddc4)>>2;
 k.I[counter]=23;
 const memory=new DataView(k.I.buffer);
 for(const [msg,command,...expected] of require('./study_abort.json')[mode]){
  assert.equal(k.io.studyDialog(mode,msg,command),Number(msg===0x110));
  const values=[k.I[counter],memory.getUint16(mode===2?0x7ddcc:0x7ddce,true)];
  for(const [study,lock,slot] of [[mode,0,1],[mode,0,2],[mode,1,1],[7-mode,0,1]]){
    k.I[0x75410>>2]=study;
    k.I[0x76ca0>>2]=lock;
    values.push(k.io.cancelTest(slot));
  }
  assert.deepEqual(values,expected);
 }
}
console.log('Win386 study cancellation and reinitialization matched');

require('./abort_queue.json').forEach((rows,index)=>{
 const slot=index+1,k=require('../src/kernel')();
 k.I[0x7ddd0>>2]=97;
 k.I[(0x7ddb4>>2)+slot]=31;
 for(const [msg,cmd,...expected] of rows){
  const reply=k.io.abortDialog(slot,msg,cmd);
  k.I[0x7ddb0>>2]=12<<16|11;
  k.I[0x7ddb4>>2]=14<<16|13;
  const calls=[],events=[11,13,14,25];
  k.io.messageHost={
   peek:()=>events.shift(),
   dialog:(handle,event)=>{calls.push([event,handle]);return handle===event},
   translate:event=>calls.push([event,'translate']),
   dispatch:event=>calls.push([event,'dispatch'])
  };
  assert.deepEqual([reply,k.I[0x7ddd0>>2],k.I[(0x7ddb4>>2)+slot],k.io.cancelTest(slot),calls],expected);
 }
});
console.log('Win386 abort slots, dialog priority and message fallback matched');

for(const [width,height,percent,expected] of require('./abort_paint.json')){
 const k=require('../src/kernel')(),calls=[];
 const replies={GETDLGITEM:20,GETDC:21,GETCLIENTRECT:[0,0,width,height],GETSTOCKOBJECT:22};
 k.io.paintHost=(name,...args)=>{
  calls.push([name,...args]);
  return name==='SELECTOBJECT'?(args[1]===22?23:22):replies[name]??1;
 };
 k.I[0x7ddd0>>2]=percent;
 assert.equal(k.io.abortDialog(1,15,19),0);
 assert.deepEqual(calls,expected);
}
console.log('Win386 progress repaint matched 16 original call sequences');

for(const [slot,mask,calls,flags] of require('./end_abort.json')){
 const k=require('../src/kernel')(),m=new DataView(k.I.buffer),events=[];
 m.setUint16(0x7d836,91,true);
 for(let i=0;i<4;i++){
  m.setUint32(0x7dda0+4*i,1000+i,true);
  m.setUint16(0x7ddb0+2*i,mask&(1<<i)?51+i:0,true);
  m.setUint16(0x7ddc8+2*i,1,true);
 }
 const record=(...args)=>events.push(args);
 k.io.endAbortDialog(slot,record);
 k.io.endAbortDialog(slot,record);
 assert.deepEqual(events,calls);
 assert.deepEqual([0x7ddb0,0x7ddc8].map(base=>[0,1,2,3].map(i=>m.getUint16(base+2*i,true))),flags);
}
console.log('Win386 EndAbortDialog matched all slots and handle masks');

for(const [slot,mask,created,calls,active,proc,handles] of require('./start_dialog.json')){
 const k=require('../src/kernel')(),m=new DataView(k.I.buffer),events=[];
 m.setUint16(0x7d832,92,true);
 m.setUint16(0x7d836,91,true);
 for(let i=0;i<4;i++)m.setUint16(0x7ddb0+2*i,mask&(1<<i)?51+i:0,true);
 assert.equal(k.io.startDialog(slot,(op,...args)=>{
  events.push([op,...args]);
  return op==='MAKE'?0x80001000+slot:created;
 }),created);
 assert.deepEqual(events,calls);
 assert.equal(m.getUint32(0x7ddd4,true),active);
 assert.equal(m.getUint32(0x7dd9c+4*slot,true),proc);
 assert.deepEqual([0,1,2,3].map(i=>m.getUint16(0x7ddb0+2*i,true)),handles);
}
console.log('Win386 StartDialog matched 128 creation and failure traces');

for(const [slot,value,expected] of require('./percent.json')){
 const k=require('../src/kernel')(),events=[],m=new DataView(k.I.buffer);
 m.setUint16(0x7ddae+2*slot,110+slot,true);
 k.I[0x7ddd4>>2]=slot;
 k.io.setPercent(value,(op,...args)=>{
  events.push([op,...args]);
  if(op==='SELECTOBJECT')return args[1]===22?23:22;
  return {GETDLGITEM:20,GETDC:21,GETCLIENTRECT:[0,0,137,13],GETSTOCKOBJECT:22}[op]??1;
 });
 assert.deepEqual(events,expected);
 assert.equal(k.I[0x7ddd0>>2],value);
}
console.log('Win386 SetProcent matched 36 numeric displays and paint sequences');

{
const updates=[];
const simulate=require('../src/engine'),events=[];
const recipe='GRID DXSI=.01 XMAX=2\nSUBSTR ELEM=B CONC=1e15 ORNT=111\nOXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=10 TSINFO=TRUE\nPLOT';
const out=simulate(recipe,{},(i,n,cmd,d)=>{if(d)updates.push(d.percent)},()=>{
 const k=require('../src/kernel')();
 k.io.dialogHost=(op,...args)=>{
  events.push([op,...args]);
  return {MAKE:100,CREATE:23,GETDLGITEM:20,GETDC:21,GETCLIENTRECT:[0,0,137,13],GETSTOCKOBJECT:22}[op]??1;
 };
 return k;
});
assert.equal(events.find(a=>a[0]==='CREATE')[2],'TIMESTEP1');
assert(events.some(a=>a[0]==='DESTROYWINDOW'));
assert.equal(updates[0],0);
assert.equal(updates.at(-1),100);
assert(updates.length>2&&updates.every((x,i)=>!i||x>updates[i-1]));
assert.equal(out.plots[0].ox,simulate(recipe.replace(' TSINFO=TRUE',''),{},()=>{},require('../src/kernel')).plots[0].ox);
}

for(const [slot,row,count,expected] of require('./timeline.json')){
 const k=require('../src/kernel')(),calls=[],view=new DataView(k.I.buffer);
 view.setUint16(0x7ddae+2*slot,110+slot,true);
 const counter=(0x7ddb4>>2)+slot;
 k.I[counter]=row;
 for(let j=0;j<60;j++)view.setUint8(0x92000+j,j+48);
 k.io.timeLine(slot,0x92000,(...args)=>{calls.push(args);return String(args[2])});
 assert.deepEqual(calls,expected);
 assert.equal(k.I[counter],count);
 assert.equal(view.getUint8(0x92000+58),0);
}
console.log('Win386 SetTimeLine matched 28 traces');

for(const [handle,a,b,expected] of require('./sensi_info.json')){
 const k=require('../src/kernel')(),calls=[];
 new DataView(k.I.buffer).setUint16(0x7ddb4,handle,true);
 k.io.setSensiInfo(a,b,(op,...args)=>{
  assert.equal(op,'SETDLGITEMINT');
  calls.push(args);
 });
 assert.deepEqual(calls,expected);
}
console.log('Win386 SetSensiInfo matched 15 pairs of signed controls');

{
 const k=require('../src/kernel')(),events=[];
 k.io.dialogHost=(...args)=>events.push(args);
 k.I[0x75414/4]=2;
 k.I[0x755b0/4]=1;
 for(let i=0;i<2;i++){
  k.I[0x90000/4]=1;
  k.invoke('SENSIT',[0x90000]);
 }
 assert.deepEqual(events.map(e=>e.slice(2)),[[10251,2,1],[10252,3,1],[10251,3,1],[10252,3,1]]);
}

for(const [proc,value,reply,expected,final] of require('./window_calls.json')){
 const k=require('../src/kernel')(),events=[],v=new DataView(k.I.buffer);
 v.setUint16(0x7d832,92,true);v.setUint16(0x7d836,91,true);
 let calls=0;
 k.io.dialogHost=(op,...args)=>{
  if(op==='DIALOG')args.push(v.getUint32(0x6148c,true));
  events.push([op,...args]);
  if(op==='GLOBALALLOC')return ++calls>reply?0x10007:0;
  return op==='MAKE'?reply:op==='GETFOCUS'?0x1002a:1;
 };
 if(proc==='InitPrintWnd_'){
  k.io.initPrintWnd(value);
  assert.equal(v.getUint16(0x7d8a8,true),final);
 }else{
  k.io.startErrDialog(value);
  assert.equal(v.getUint32(0x6148c,true),final);
 }
 assert.deepEqual(events,expected);
}
assert.throws(()=>require('../src/kernel')().io.startErrDialog(1),/MODEL/);
console.log('Win386 print buffer and modal errors matched 23 traces');

for(const [width,height,leading,count,mode,line,events,state,stored] of require('./doc_window.json')){
 const {io,I}=require('../src/kernel')(),calls=[],B=Buffer.from(I.buffer);
 I[0x61474/4]=9;I[0x7d870/4]=12;I[0x7d874/4]=count;
 I[0x7d878/4]=count+(mode==='room');I[0x7d8f0/4]=0x92000;
 B.writeUInt16LE(17,0x61402);B.writeUInt16LE(88,0x7d832);
 B.writeUInt16LE(Number(mode==='blocked'),0x7d886);
 B.write(line.padEnd(131)+'!',0x91000);
 io.dialogHost=(op,...args)=>{
  calls.push([op,...args]);
  return {REALLOC:mode==='fail'?0:0x92000,LOADSTRING:'error',GETFOCUS:18,GETDC:22,
   GETSTOCKOBJECT:23,GETTEXTMETRICS:[16,leading,8],GETCLIENTRECT:[0,0,width,height]}[op]??1;
 };
 io.docuOutput(0x91000);io.showDocu();
 assert.deepEqual(calls,events);
 assert.deepEqual([0x7d870,0x7d874,0x7d878,0x7d87c,0x61474].map(a=>B.readUInt32LE(a)),state);
 const at=0x92000+132*count;
 assert.equal(B.toString('latin1',at,B.indexOf(0,at)),stored);
}
console.log('48 Win386 document and scroll traces matched');

for(const [dialog,created,queue,expected,closed] of require('./print_window.json')){
 const {io,I}=require('../src/kernel')(),v=new DataView(I.buffer),events=[];
 for(const [address,value] of [[0x7d820,dialog],[0x7d832,92],[0x7d834,93],[0x7d836,91],[0x7d8aa,1]])
  v.setUint16(address,value,true);
 let index=0;
 io.openPrintWnd((op,...args)=>{
  events.push([op,...args]);
  if(op==='CREATEWINDOW')return created;
  if(op==='GETMESSAGE'){
   const token=queue[index++];
   if(token==='X')v.setUint16(0x7d8aa,1,true);
   return token;
  }
  if(op==='ISDIALOGMESSAGE')return args[1]==='D';
  if(op==='TRANSLATEMDISYSACCEL')return args[1]==='A';
  if(op==='DISPATCHMESSAGE'&&args[0]==='C')v.setUint16(0x7d8aa,1,true);
 });
 assert.deepEqual(events,expected);
 assert.equal(v.getUint16(0x7d8aa,true),closed);
}
console.log('32 Win386 print window queues matched');

for(const [a,b,expected,copy] of require('./watcom_strings.json')){
 const {I,io}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 for(const [ptr,text] of [[0x90000,a],[0x90100,b]]){
  buf.write(text,ptr,'latin1');
  buf.writeUInt32LE(ptr,ptr+128);buf.writeUInt32LE(text.length,ptr+132);
 }
 assert.equal(io.lexCmp(0x90080,0x90180),expected);
 io.moveString(0x90080,0x90180);
 assert.equal(buf.toString('latin1',0x90000,0x90000+a.length),copy);
}
console.log('100 Watcom string comparisons and moves matched');

for(const [op,width,parts,len,bytes] of require('./watcom_concat.json')){
 const {I,io}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 buf.fill(35,0x90000,0x90018);
 const [dest,...args]=['',...parts].map((text,i)=>{
  const a=0x90000+i*256;
  buf.write(text,a,'latin1');
  buf.writeUInt32LE(a,a+128);buf.writeUInt32LE(i?text.length:width,a+132);
  return a+128;
 });
 io.concatString(dest,args,op==='TCat');
 assert.equal(buf.readUInt32LE(dest+4),len);
 assert.equal(buf.toString('latin1',0x90000,0x90018),bytes);
}
console.log('72 Watcom Cat/TCat fields and descriptor lengths matched');

for(const [op,words,expected] of require('./watcom_extrema.json')){
 const {io}=require('../src/kernel')();
 const data=new Uint32Array(words),type=op==='XMIN0'?Int32Array:Float32Array;
 const answer=new type([io.extreme(op,new type(data.buffer))]);
 assert.equal(new Uint32Array(answer.buffer)[0],expected);
}
console.log('27 signed integer and REAL*4 extrema matched Watcom');

{
 const {io}=require('../src/kernel')();
 for(const [op,x,y,expected] of require('./watcom_rounding.json')){
  assert.equal(op==='SIGN'?io.realSign(x,y):io.nint(x),expected,op+' '+x+' '+y);
 }
 console.log('80 Watcom SIGN and NINT calls matched');
}

{
 const {io}=require('../src/kernel')();
 const cases=require('./watcom_chop.json');
 assert.equal(new Set(cases.map(v=>v[1])).size,66);
 for(const [name,addr,x,expected] of cases)
  assert.equal(io.integerStore(Math.trunc(x)),expected,name+' '+addr.toString(16));
 console.log(cases.length,'Watcom __CHP and integer stores matched');
}

// Run the generated FSTP/FLD pairs in isolation with a sentinel on either side.
for(const [offset,x,memory,loaded] of require('./cmp_double.json')){
 const code=read('kernel').split('\n').filter(line=>line.includes('Float64(esp + 0x'+offset.toString(16)+','));
 assert.equal(code.length,2);
 const mem=Buffer.alloc(128,35),stack=new Float64Array([x]);
 const top=Function('view','esp','s','t',code.join('\n')+'\nreturn t')(new DataView(mem.buffer,mem.byteOffset,mem.length),0,stack,0);
 assert.equal(top,0);
 assert.equal(mem.toString('hex',offset-2,offset+10),memory);
 const out=Buffer.alloc(8);out.writeDoubleLE(stack[0]);
 assert.equal(out.toString('hex'),loaded);
}
console.log('18 CMPWRT double stores, guard bytes and reloads matched');

{
 const {io}=require('../src/kernel')();
 const cases=require('./watcom_idiv.json');
 assert.equal(new Set(cases.map(v=>v[1])).size,13);
 for(const [proc,address,a,b,expected] of cases){
  if(expected===null)assert.throws(()=>io.idiv(a,b),/PROFILE/);
  else assert.deepEqual(io.idiv(a,b),expected,proc+' '+address.toString(16));
 }
 console.log(cases.length,'Watcom IDIV results and arithmetic exceptions matched');
}

{
 const {io}=require('../src/kernel')();
 const cases=require('./watcom_fcompare.json');
 const value=x=>Number(x.replace('inf','Infinity'));
 assert.equal(new Set(cases.map(row=>row[1])).size,27);
 for(const [proc,addr,op,a,b,taken] of cases){
  assert.equal(io.fpBranch(io.fpCompare(value(a),value(b)),op),taken,proc+' '+addr.toString(16));
 }
 console.log(cases.length,'x87 FCOMPP branch decisions matched');
}

{
 const {io}=require('../src/kernel')();
 const cases=require('./watcom_fscale.json');
 assert.equal(new Set(cases.map(row=>row[1])).size,43);
 for(const [proc,addr,x,y,result] of cases)
  assert.equal(io.scale87(x,y),result,proc+' '+addr.toString(16));
 console.log(cases.length,'FSCALE results matched');
}

{
 const {io}=require('../src/kernel')();
 const cases=require('./watcom_dpow.json');
 for(const [x,y,code,expected,math,runtime] of cases){
  io.trace=[];
  const reports=[];
  io.onRuntimeError=(...args)=>reports.push(args);
  const actual=io.dpow(x,y);
  assert.deepEqual(reports,runtime?[[runtime,math,x,y]]:[]);
  const events=code===null?[]:[['DPOW',code,x,y]];
  if(runtime)events.push(['RTErr',math,runtime]);
  assert.deepEqual(io.trace,events);
  if(expected!==null)assert(Math.abs(actual-expected)<=Math.abs(expected)*2e-14);
 }
 assert.equal(io.dpow(-0,3),0);
 console.log(cases.length,'Watcom DPOW results and special dispatches matched');
}

{
 const {io,I}=require('../src/kernel')();
 const cases=require('./watcom_rterr.json');
 for(const [code,flags,line,after,resume] of cases){
  I[0x7e6c4>>2]=flags;
  const args=code===0x2403?[-12,37]:['SAMPLE'];
  assert.deepEqual(io.runtimeError(code,...args),{code,line,resume});
  assert.equal(I[0x7e6c4>>2],after);
 }
 I[0x7e6c4>>2]=0;
 io.runtimeStop=s=>{throw Error(s)};
 assert.throws(()=>io.dpow(0,0),/EX-01/);
 assert.throws(()=>io.dpow(-2,.5),/EX-02/);
 assert.throws(()=>io.dpow(1e200,2),/KO-02/);
 assert.equal(cases.length,237);
 assert.throws(()=>io.runtimeError(0x1109),RangeError);
 assert.throws(()=>io.runtimeError(0x2403,1),RangeError);
 console.log(cases.length,'Watcom RTErr messages and flags matched');
}

{
 const {io,I}=require('../src/kernel')();
 const cases=require('./watcom_resume.json');
 io.runtimeStop=()=>assert.fail('unexpected fatal exit');
 for(const [x,y,flags,expected,after,value] of cases){
  I[0x7e6c4>>2]=flags;
  const lines=[];
  io.runtimeMessage=line=>lines.push(line);
  assert.equal(io.dpow(x,y),value);
  assert.deepEqual(lines,expected);
  assert.equal(I[0x7e6c4>>2],after);
 }
 console.log(cases.length,'resumed Watcom IF@DPOW returns matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const cases=require('./watcom_index.json');
 for(const [text,needle,tail,expected] of cases){
  for(const [d,ptr,value] of [[0x90100,0x91000,text],[0x90200,0x92000,needle]]){
   buf.writeUInt32LE(ptr,d);buf.writeUInt32LE(value.length,d+4);
   buf.write(value+tail+'##########',ptr,'latin1');
  }
  assert.equal(io.charIndex(0x90100,0x90200),expected);
  assert.equal(io.xIndex(0x91000,0x92000,text.length,needle.length),expected);
 }
 assert.throws(()=>io.xIndex(0,0,8193,2),/PROFILE/);
 console.log(cases.length,'Watcom INDEX/XINDEX pairs matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const cases=require('./watcom_char.json');
 for(const [n,flags,word,after,returned,lines] of cases){
  I[0x7e6c4>>2]=flags;
  buf.writeUInt32LE(0x91000,0x90100);buf.writeUInt32LE(1,0x90104);
  buf.writeUInt32LE(0xabcdef37,0x91000);
  const output=[];io.runtimeMessage=line=>output.push(line);
  if(returned)assert.equal(io.charByte(n,0x90100),0x91000);
  else assert.throws(()=>io.charByte(n,0x90100),/LI-05/);
  assert.deepEqual(output,lines);
  assert.equal(I[0x7e6c4>>2],after);
  assert.equal(buf.readUInt32LE(0x91000),word);
 }
 console.log(cases.length,'Watcom CHAR byte writes and exits matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const cases=require('./watcom_ref_real.json');
 for(const [offset,x,y,rounded,signed] of cases){
  const a=0x90000+offset,b=0x90013-offset;
  buf.writeUInt32LE(x,a);buf.writeUInt32LE(y,b);
  assert.equal(io.xNint(a)>>>0,rounded);
  buf.writeFloatLE(io.xSign(a,b),0x90040);
  assert.equal(buf.readUInt32LE(0x90040),signed);
 }
 assert.throws(()=>io.xNint(buf.length-3),/PROFILE/);
 assert.throws(()=>io.xSign(-1,0),/PROFILE/);
 console.log(cases.length,'Watcom REAL*4 reference pairs matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const cases=require('./watcom_overlap.json');
 for(const [name,delta,length,width,hex] of cases){
  for(let i=0;i<40;i++)buf[0x90000+i]=i;
  buf.writeUInt32LE(0x90008+delta,0x90100);buf.writeUInt32LE(13,0x90104);
  buf.writeUInt32LE(0x90008,0x90200);buf.writeUInt32LE(length,0x90204);
  if(name==='Move')io.moveString(0x90100,0x90200);
  else io.concatString(0x90100,[0x90200],name==='TCat');
  assert.equal(buf.readUInt32LE(0x90104),width);
  assert.equal(buf.toString('hex',0x90000,0x90028),hex,[name,delta,length].join('/'));
 }
 console.log(cases.length,'overlapping Watcom copies matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const cases=require('./watcom_icmp.json');
 for(const [op,a,b,n,expected] of cases){
  buf.write(a.padEnd(8,'\0'),0x90001,'latin1');
  buf.write(b.padEnd(8,'\0'),0x90102,'latin1');
  assert.deepEqual(io.compareBytes(op,0x90001,0x90102,n),expected);
  if(op==='stricmp_')assert.deepEqual(io.compareBytes('strcmpi_',0x90001,0x90102,n),expected);
 }
 assert.throws(()=>io.compareBytes('stricmp_',buf.length,0,1),/PROFILE/);
 console.log(cases.length,'Watcom comparisons and return registers matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const cases=require('./watcom_cstrings.json');
 for(const [a,b,n,v,edx] of cases){
  buf.write(a.padEnd(64,'\0'),0x90001,'latin1');
  buf.write(b.padEnd(64,'\0'),0x90102,'latin1');
  assert.equal(io.cLength(0x90001),n);
  assert.deepEqual(io.cCompare(0x90001,0x90102),[v,edx],[a,b].join('/'));
 }
 assert.deepEqual(io.cCompare(7,7),[0,7]);
 buf[buf.length-1]=1;
 assert.throws(()=>io.cLength(buf.length-1),/PROFILE/);
 console.log(cases.length,'Watcom strlen/strcmp pairs matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const cases=require('./watcom_atoi.json');
 for(const [s,n] of cases.integer){
  buf.write(s+'\0',0x90001,'latin1');
  assert.equal(io.cAtoi(0x90001),n);
 }
 for(const [v,u,l] of cases.letters){
  assert.equal(io.cUpper(v),u);
  assert.equal(io.cLower(v),l);
 }
 for(const [s,out] of cases.upper){
  buf.write(s+'\0#',0x90001,'latin1');
  assert.equal(io.cUpperString(0x90001),0x90001);
  assert.equal(buf.toString('latin1',0x90001,0x90001+out.length),out);
 }
 buf[buf.length-1]=48;
 assert.throws(()=>io.cAtoi(buf.length-1),/PROFILE/);
 console.log('Watcom atoi, toupper, tolower and strupr matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 for(const [hex,cases] of require('./watcom_find.json')){
  buf.write(hex+'00',0x90001,'hex');
  for(const [arg,result] of cases){
   const set=typeof arg==='string';
   if(set)buf.write(arg+'00',0x90203,'hex');
   assert.equal(io.cFind(0x90001,set?0x90203:arg,set),result===null?0:0x90001+result);
  }
 }
 assert.throws(()=>io.cFind(buf.length,0),/PROFILE/);
 console.log('Watcom strchr and strpbrk matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer),src=0x90003,dst=0x90301;
 const cases=require('./watcom_copy.json');
 for(const [hex,count,advance,remaining,out] of cases){
  buf.write(hex+'007461696c',src,'hex');
  const end=dst-1+out.length/2;
  buf.fill(126,dst-1,end);
  const [addr,next,left=0x1234]=io.cCopy(dst,src,count??undefined);
  assert.deepEqual([addr,next,left],[dst,src+advance,remaining]);
  assert.equal(buf.toString('hex',dst-1,end),out);
 }
 assert.throws(()=>io.cCopy(buf.length-1,src,2),/PROFILE/);
 assert.throws(()=>io.cCopy(dst,buf.length),/PROFILE/);
 console.log(cases.length,'Watcom strcpy and strncpy calls matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer),ptr=0x90003;
 const rows=require('./watcom_itoa.json');
 for(const [op,value,base,s,edx] of rows){
  buf.fill(126,ptr-1,ptr+36);
  assert.deepEqual(io.cItoa(value|0,ptr,base,op==='itoa_'||op==='ltoa_',op.includes('ltoa')),[ptr,edx]);
  assert.equal(buf.toString('latin1',ptr-1,ptr+36),'~'+s+'\0'+'~'.repeat(35-s.length));
 }
 for(const radix of [1,37,-1])assert.throws(()=>io.cItoa(11,ptr,radix,true),/PROFILE/);
 assert.throws(()=>io.cItoa(31,buf.length-2,16,false),/PROFILE/);
 console.log(rows.length,'Watcom integer conversions matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer),base=0x90000;
 const cases=require('./watcom_memops.json');
 for(const [op,offset,arg,n,edx,hex] of cases){
  const expected=Buffer.from(Array.from({length:224},(_,i)=>i));
  expected.copy(buf,base);expected.write(hex,offset,'hex');
  const [addr,value]=io.byteOp(op,base+offset,arg,n);
  assert.deepEqual([addr,value>>>0],[base+offset,edx]);
  assert.deepEqual(buf.subarray(base,base+224),expected);
 }
 for(const op of ['memcpy_','memmove_','memset_']){
  assert.throws(()=>io.byteOp(op,buf.length-1,base,2),/PROFILE/);
  assert.throws(()=>io.byteOp(op,base,base,-1),/PROFILE/);
 }
 console.log(cases.length,'Watcom memcpy/memmove/memset cases matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const cases=require('./watcom_errors.json');
 for(const [code,address,message] of cases){
  assert.equal(io.cError(code),address);
  assert.equal(buf.toString('ascii',address,address+message.length+1),message+'\0');
 }
 console.log(cases.length,'Watcom strerror pointers and messages matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const rows=require('./watcom_split.json');
 for(const [op,x,ret,out] of rows){
  buf.write(x,0x91000,'hex');buf.writeUInt32LE(0x90003,0x91008);
  buf.fill(126,0x90003,0x9000b);
  buf.writeDoubleLE(io.splitDouble(op,0x91000),0x90100);
  assert.equal(buf.toString('hex',0x90100,0x90108),ret,op+' '+x);
  assert.equal(buf.toString('hex',0x90003,0x9000b),out);
 }
 console.log(rows.length,'Watcom floor/modf/frexp cases matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const rows=require('./watcom_math.json');
 let max=0;
 for(const [op,x,y,value,slot] of rows){
  buf.writeDoubleLE(x,0x91000);buf.writeDoubleLE(y,0x91008);
  const observed=io.stackMath(op,0x91000);
  assert.equal(buf.toString('hex',0x91000,0x91008),slot);
  if(op==='fabs_'||value===0)assert.equal(observed,value);
  else max=Math.max(max,Math.abs((observed-value)/value));
 }
 assert(max<2e-15);
 console.log(rows.length,'Watcom real math calls, maximum relative error',max);
}

{
 const {io,I}=require('../src/kernel')();
 const rows=require('./watcom_intrinsics.json');
 let max=0;
 for(const [op,x,expected,events,code,resume] of rows){
  const fn=op.replace(/^IF@D?/,'');
  const messages=[];
  let error;
  io.onRuntimeError=(id,math)=>error=[id,math];
  io.runtimeMessage=s=>messages.push(s);
  I[0x7e6c4>>2]=0;
  const result=io.intrinsic(fn,x);
  if(code===null){
   assert.equal(error,undefined);
   if(expected===0)assert.equal(result,expected);
   else max=Math.max(max,Math.abs((result-expected)/expected));
  }else{
   assert.deepEqual(error,[code,events[0]]);
   assert.deepEqual(messages,resume[1].slice(0,1));
   messages.length=0;I[0x7e6c4>>2]=0x80;
   assert.equal(io.intrinsic(fn,x),resume[0]);assert.deepEqual(messages,resume[1]);
  }
 }
 assert(max<2e-15);
 console.log(rows.length,'Fortran x87 intrinsics and diagnostics, max relative error',max);
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const rows=require('./watcom_strtod.json');
 for(const [s,n,hex] of rows){
  buf.write(s+'\0',0x90000,'ascii');
  const value=io.cStrtod(0x90000,0x90203);
  assert.equal(buf.readUInt32LE(0x90203),0x90000+n,s);
  assert.equal(io.cStrtod(0x90000,0),value);
  buf.writeDoubleLE(value,0x90100);
  assert.equal(buf.toString('hex',0x90100,0x90108),hex,s);
 }
 console.log(rows.length,'Watcom strtod values and end pointers matched');
}

{
 const {io,I}=require('../src/kernel')(),buf=Buffer.from(I.buffer);
 const rows=require('./watcom_sprintf.json');
 buf.write('Alpha \xe0\xff\0',0x90200,'latin1');
 for(const [fmt,args,hex,count] of rows){
  buf.fill(126,0x90301,0x90307);
  buf.write(fmt+'\0',0x90000,'ascii');
  buf.fill(126,0x91000,0x91100);
  [0x91000,0x90000,...args].forEach((a,i)=>buf.writeUInt32LE(a>>>0,0xe0004+i*4));
  const n=io.cSprintf(0xe0004);
  if(count)assert.equal(buf.toString('hex',0x90301,0x90307),count);
  assert.equal(buf.toString('hex',0x91000,0x91000+n),hex,fmt+' '+args);
  assert.equal(buf[0x91000+n],0);assert.equal(buf[0x91001+n],126);
 }
 console.log(rows.length,'Watcom sprintf byte strings and lengths matched');
}
