'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const [model,m,sheets,labels]=Function('$','strings','labCheck',
 ['sortModel','sortProcess','sortLab'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n')+
 ';return [sortModel,sortProcess,sortSheets,sortLabels]')(()=>({}),{},(ok,msg)=>{if(!ok)throw RangeError(msg)});
const names=fs.readFileSync('roadmap/fab/objects.txt','utf8').trim().split(/\r?\n/);
const close=(x,y,t=1e-7)=>assert(Math.abs(x-y)<=t*Math.max(1,Math.abs(x),Math.abs(y)),x+' vs '+y);
const defaults=s=>Object.fromEntries(s.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
for(const [g,s] of sheets.entries()){
 for(let i=0;i<10;i++){
  const p={...defaults(s),mode:String(i)};
  const r=s.run(p);
  assert(labels[g][i].startsWith(names[79+2*g].split(';')[i].replace('=',' · ')+' · '));
  assert(Number.isFinite(r.metric),[g,i]);
  const cfg={...r.history.parameters,noise:0,quantum:0},c=model.setup(g,cfg);
  const raw=modelRows(),a=m.readout(raw,c,cfg);
  function modelRows(){return m.synthetic(g,cfg,c)}
  assert(raw.some(x=>x.kind==='ref')&&raw.some(x=>x.kind==='test'));
  assert(raw.filter(x=>x.kind==='test').every(x=>x.reference===null));
  const parsed=m.parse(m.csv(raw));
  assert.deepEqual(parsed,raw);
  assert(parsed.some(x=>x.raw===null&&x.flag==='missing'));
  assert.deepEqual(m.digitize(p.max,p),{raw:p.max,flag:'ok'});
  assert.deepEqual(m.digitize(p.max+1,p),{raw:p.max,flag:'high'});
  assert.equal(m.digitize(1.31,{...p,quantum:.1}).raw,1.3);
  assert.deepEqual(m.align({mark:'SW',x:2,y:-1}),{mark:'NE',x:-2,y:1});
  assert.deepEqual(m.calibrate(raw.filter(x=>x.kind==='ref'),c),a.calibration);
  close(a.calibration['M1/A'].gain,p.gain);
  close(a.calibration['M1/A'].offset,p.offset+(g===1?p.gain*(p.probe*p.mA+p.fixture):0));
  const noise=model.random(p.seed);
  const measured=Array.from({length:4000},()=>m.digitize(3+.2*noise(),cfg).raw);
  close(model.vari(measured),.04,.003);
  const known=c.target+.37*c.tolerance;
  close(c.invert(c.fn(known)),known);
  if(g===0&&i===0)close(c.invert(model.psi(53.8,cfg)),53.8);
  if(g===1){
   const series=p.gain*(c.fn(known)+p.probe*p.mA+p.fixture)+p.offset;
   const cal=a.calibration['M1/A'];
   close(c.invert((series-cal.offset)/cal.gain),known);
  }
  if(g===2){
   assert(c.ateOK.trace.every(x=>!x.fail));
   assert(c.ateBad.trace.some(x=>x.fail));
   assert.notEqual(c.ateOK.value,c.ateBad.value);
   assert(a.dies.every(x=>x.result==='missing'||x.result===x.truth));
  }
  if(g===3){
   const synth=a.dies.map(x=>({...x,value:Number(x.lot.slice(1))%2}));
   const v=m.components(synth);
   close(v.die,0);close(v.wafer,0);assert(v.lot>0);
   const other=m.components(synth.map(x=>({...x,value:x.x})));
   assert(other.die>0);close(other.lot,0);
  }
  if(g===4){
   const blind=m.localize(a.units.map(({truth,...u})=>u),c,{...cfg,hotX:0,hotY:0});
   assert.deepEqual([blind.ranked[0].x,blind.ranked[0].y],[p.hotX,p.hotY]);
   assert.equal(blind.hypotheses[0].name,'spot');
  }
  close(a.instrument,0);
  assert.equal(m.classify(c.target+c.tolerance,c,p.guard),'repeat');
  assert.equal(m.classify(null,c,p.guard),'missing');
  const missing=a.dies.filter(x=>x.result==='missing');
  assert(missing.length&&missing.every(x=>x.count===0));
  const d=a.dies[0],matches=m.trace(a,m.provenance(d));
  assert(matches.every(x=>x.tool===d.tool&&x.lot===d.lot&&x.step===p.step));
  assert.equal(matches.length,p.size**2*p.reps*(g===4?2:1));
  const gold=['pass','fail','repeat','missing'].map((result,j)=>({...d,id:String(j),result,truth:j===1?'fail':'pass'}));
  const stats=m.summary(gold,{...p,budget:1},c);
  assert.equal(stats.yield,.25);
  assert.deepEqual(stats.matrix.pass,{pass:1,fail:0,repeat:1,missing:1});
  assert.equal(stats.matrix.fail.fail,1);
  assert.equal(stats.review.length,1);
  const uneven=m.summary(a.dies.slice(3),p,c);
  close(model.sum(uneven.groupsByTool.map(x=>x.yield*x.total))/(a.dies.length-3),uneven.yield);
  const next=m.retest(raw,missing[0].id,c.fn(c.target)*p.gain+p.offset,p);
  assert.equal(next.length,raw.length+1);
  const replay=m.readout(m.parse(m.csv(next)),c,cfg);
  assert.deepEqual(replay.observations.slice(0,-1),a.observations);
  assert.equal(replay.observations.at(-1).repeat,p.reps);
  assert.deepEqual(JSON.parse(JSON.stringify(r.history)).decisions,r.dies);
 }
 console.log(g,'10 metrology and selection cases passed');
}

const guide=fs.readFileSync('GUIDE.md','utf8').split(m.header+'\n')[1].split('\n```')[0];
const example=sheets[1].run({...defaults(sheets[1]),data:m.header+'\n'+guide});
assert.deepEqual(example.counts,{pass:1,fail:0,repeat:0,missing:1});
close(example.yield,.5);
close(example.metric,100,1e-5);
console.log('GUIDE probe CSV, explicit missing die and yield passed');
