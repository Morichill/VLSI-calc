'use strict';
const assert=require('node:assert/strict');
const [journal,demo]=Function(require('fs').readFileSync('src/fab.js','utf8')+';return [fabJournal,fabDemo]')();
for(let kind=0;kind<10;kind++){
 const j=journal(),r=demo()[kind];
 const doc=i=>({...r,id:'doc'+i,no:'doc'+i,parents:[],docs:i?['doc'+(i-1)]:[]});
 j.batch([doc(0),doc(1),doc(2),...demo()]);
 const row={...r,docs:['doc2'],base:1,name:'renamed'};
 j.batch([row]);
 assert.equal(j.current(r.id).name,'renamed');
 if(kind<9)assert.ok(j.trace('B10').includes(r.id));
 assert.throws(()=>j.batch([{...row,base:2,value:''}]));
 assert.equal(j.version(r.id,1).name,r.name);
 assert.equal(j.version(r.id,2).name,'renamed');
 j.batch([{...r,id:'other',site:'S2'}]);
 assert.throws(()=>j.batch([{...row,base:2,parents:['B10']}]));
 assert.equal(j.trace(r.id,'docs').at(-1),'doc0');
 assert.throws(()=>j.batch([{...row,base:2,state:3}]));
 assert.throws(()=>j.batch([{...row,name:'parallel'}]),e=>e.conflicts.some(v=>v.join()==='name,renamed,parallel'));
 assert.throws(()=>j.batch([{...row,base:2},{...row,base:3,value:''}]));
 assert.equal(j.current(r.id).rev,2);
 const issue={...row,base:2,exception:'Q1',reason:'missing data',owner:'C:/private'};
 j.batch([issue]);
 assert.deepEqual(j.dies('Q1'),['B6']);
 const time=j.timeline('B10');
 assert.equal(time[3].idle,4);assert.equal(time[3].gap,3);
 assert.deepEqual(j.diff(r,{...r,value:'changed'}),[['value',r.value,'changed']]);
 const shared=JSON.parse(JSON.stringify(j.exchange()));
 assert(!JSON.stringify(shared).includes('private'));
 assert(shared.records.every(x=>x.parents.every(p=>shared.records.some(y=>y.id===p))));
 j.batch([1,2,3].map(state=>({...issue,base:2+state,state})));
 const replay=journal();replay.batch(JSON.parse(JSON.stringify(j.snapshot())));
 assert.deepEqual(replay.snapshot(),j.snapshot());
 assert.deepEqual(replay.timeline('B10'),time);
}
const big=journal();
for(let i=0;i<100000;i+=1000){
 const rows=Array.from({length:1000},(_,k)=>({id:String(i+k),name:'A',kind:k%10,site:'A',area:'B',no:String(i+k),
  base:0,value:'1',start:i,end:i+1,state:0}));
 big.batch(rows);
}
let n=0;
for(let page=0;page*73<big.length;page++)for(const r of big.page(page,73))assert.equal(r.id,String(n++));
assert.equal(n,100000);
console.log('7501–7800: ten passport types, 100000 events OK');
