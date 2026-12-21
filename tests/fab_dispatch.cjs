'use strict';
const assert=require('node:assert/strict');
const [journal,demo,line,plan]=Function(require('fs').readFileSync('src/fab.js','utf8')+
 ';return [fabJournal,fabDemo,fabLineDemo,fabDispatch]')();
const tool=line()[0], op=line()[1];
function sample(kind,id='test'){
 const value=kind===11||kind===12?'A,B':kind===16?'13':'5';
 const r={...op,kind,id,name:id,no:id,value,parents:['B6'],start:100,end:105,idle:1};
 if(kind<20)return r;
 if(kind<30)return {...tool,kind,id,no:id,name:id,parents:r.parents,start:100,end:105,idle:1};
 return {...r,payload:'private formula',message:id,unit:'K'};
}
for(let kind=10;kind<50;kind++){
 const j=journal(),r=sample(kind);
 const doc=i=>({...demo()[0],id:'D'+i,no:'D'+i,docs:i?['D'+(i-1)]:[]});
 j.batch([...demo(),doc(0),doc(1),doc(2),tool,r]);
 const child={...doc(3),parents:[r.id]};
 j.batch([child]);
 const row={...r,name:'renamed',base:1,docs:['D2'],message:'second'};
 j.batch([row]);
 assert(j.trace(child.id).includes(row.id));
 assert.throws(()=>j.batch([{...row,value:'',base:2,message:'blank'}]));
 assert.equal(j.version(r.id,1).name,r.name);
 assert.equal(j.version(r.id,2).name,row.name);
 j.batch([{...r,site:'alternate',id:'other',message:'other'}]);
 assert.equal(j.trace(r.id,'docs').at(-1),'D0');
 assert.throws(()=>j.batch([{...row,state:3,base:2,message:'skip'}]));
 assert.throws(()=>j.batch([{...row,name:'parallel',message:'stale'}]),e=>e.conflicts.some(v=>v.join()==='name,renamed,parallel'));
 const issue={...row,base:2,message:'third',exception:'X',owner:'private',reason:'hold'};
 assert.throws(()=>j.batch([issue,{...issue,base:3,message:'bad',value:''}]));
 assert.equal(j.current(r.id).rev,2);
 j.batch([issue]);
 assert.deepEqual(j.dies('X'),['B6']);
 const time=j.timeline(r.id).at(-1);
 assert.equal(time.gap,13);
 assert.equal(time.idle,1);
 assert.deepEqual(j.diff(row,{...row,value:'2'}),[['value',row.value,'2']]);
 const shared=JSON.parse(JSON.stringify(j.exchange()));
 assert(!JSON.stringify(shared).includes('private'));
 assert(shared.records.every(x=>x.docs.every(d=>shared.records.some(y=>y.id===d))));
 j.batch([1,2,3].map(state=>({...issue,base:2+state,state,message:'state'+state})));
 if(kind<20){
  const copy={...r,id:'copy',no:'2'};
  j.batch([copy]);
  const slots=plan(j).filter(x=>x.tool===tool.id&&x.status==='ok');
  if(kind===18||kind===19)assert(!slots.length);
  else if(kind===15||kind===16)assert.equal(slots.length,1);
  else{assert.equal(slots.length,2);assert(slots[1].start>=slots[0].end)}
 }else if(kind<30){
  const job={...op,tool:r.id};
  j.batch([job]);
  assert.equal(plan(j)[0].status,'ok');
  j.batch([{...r,base:6,availability:'service'}]);
  assert.equal(plan(j)[0].status,'service');
 }else if(kind<40){
  j.batch([{...doc(2),base:1,name:'D2 revised'}]);
  const restored=j.restore(r.id,2);
  assert.deepEqual(restored.links,[['B6',1],['D2',1]]);
  assert.equal(restored.rev,7);
  assert.equal(restored.name,'renamed');
  assert(Object.isFrozen(restored.links[0]));
 }else{
  const before=j.length;
  j.batch([r,issue]);
  assert.equal(j.length,before);
  assert.throws(()=>j.batch([{...r,unit:'s'}]));
  assert.throws(()=>j.batch([{...r,base:6,message:'new',unit:''}]));
 }
 const replay=journal();replay.batch(JSON.parse(JSON.stringify(j.snapshot())));
 assert.deepEqual(replay.snapshot(),j.snapshot());
 assert.deepEqual(plan(replay),plan(j));
}
{
 const j=journal();j.batch(line());
 const result=Object.fromEntries(plan(j).map(r=>[r.id,r]));
 assert.deepEqual([result.Q2.start,result.Q1.start,result.Q3.start,result.Q3.late],[0,24,34,4]);
 assert.equal(result.Q4.status,'expired');
 j.batch([{...tool,base:1,budget:15}]);
 assert.equal(plan(j).find(r=>r.id==='Q1').status,'budget');
 assert.equal(plan(j).find(r=>r.id==='Q3').status,'dependency');
}
const big=journal();
for(let i=0;i<100000;i+=500){
 const rows=Array.from({length:500},(_,k)=>{
  const r=sample(10+k%40,'id'+(i+k));r.parents=[];return r;
 });
 big.batch(rows);
}
let n=0;
for(let page=0;page*73<big.length;page++)for(const r of big.page(page,73))assert.equal(r.id,'id'+n++);
assert.equal(n,100000);
{
 const q=journal();
 q.batch([{...tool,blocks:'',budget:1e6}]);
 for(let i=0;i<100000;i+=500){
  q.batch(Array.from({length:500},(_,k)=>({...op,id:'q'+(i+k),no:String(i+k),value:String(k%5)})));
 }
 const queued=plan(q);
 assert.equal(queued.length,100000);
 assert.equal(queued.at(-1).remaining,0);
 for(let i=1;i<queued.length;i++){
  assert(queued[i-1].priority>=queued[i].priority);
  assert.equal(queued[i-1].end,queued[i].start);
 }
}
console.log('7801–9000: 40 passport types, dispatch, revisions, deduplication and 100000 events OK');

// Compare against a minute-by-minute simulation with an independent selection rule.
for(let seed=1;seed<=12;seed++){
 const j=journal(),jobs=[];
 let rnd=seed;
 const int=max=>{rnd=rnd*16807%2147483647;return rnd%max};
 for(let i=0;i<60;i++){
  const start=int(100);
  jobs.push({...op,id:'o'+i,no:String(i),start,end:start+1+int(14),value:String(int(6))});
 }
 const stops=[[13,19],[70,72],[100,130],[170,173]];
 j.batch([{...tool,budget:2000,blocks:stops.map(pair=>pair.join('-')).join(',')},...jobs]);
 const actual=plan(j);
 const waiting=jobs.slice();
 let minute=0;
 for(const r of actual){
  let candidates=[];
  for(;minute<2000;minute++){
   candidates=waiting.filter(a=>a.start<=minute&&!stops.some(([s,e])=>minute<e&&minute+a.end-a.start>s));
   if(candidates.length)break;
  }
  assert(candidates.length);
  const priority=Math.max(...candidates.map(x=>+x.value));
  assert.equal(r.start,minute);
  assert.equal(r.priority,priority);
  const found=candidates.find(x=>x.id===r.id);
  assert(found);
  minute+=found.end-found.start;
  assert.equal(r.end,minute);
  waiting.splice(waiting.indexOf(found),1);
 }
 assert.equal(waiting.length,0);
}
console.log('720 operations matched independent minute-step scheduling checks');
