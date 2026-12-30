const fs=require('node:fs'),assert=require('node:assert/strict');
const read=k=>fs.readFileSync('src/'+k+'.js','utf8'),life=read('reliability');
const [m,stats,sheets,labels]=Function('$','strings','labCheck',
 life.slice(life.indexOf('function lifeLogQ'),life.indexOf('function lifeFit'))+
 ['sortModel','riskSets','arrhenius','qualStats','qualProcess','qualLab'].map(read).join('\n')+
 ';return [qualProcess,qualStats,qualSheets,qualLabels]')(()=>({}),{},ok=>{if(!ok)throw RangeError()});
const names=fs.readFileSync('roadmap/fab/objects.txt','utf8').trim().split(/\r?\n/);
const close=(x,y,t=1e-7)=>assert(Math.abs(x-y)<=t*Math.max(1,Math.abs(x),Math.abs(y)),x+' vs '+y);
const defaults=s=>Object.fromEntries(s.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
const selection=JSON.stringify({format:'VLSI-sort/1',decisions:[1,2,3].map(value=>({
 id:'D'+value,lot:'L',value,result:value===2?'fail':'pass'}))});
const steps=[0,3,7,9].map(time=>({time,read:time!==7}));
const event=m.observe({},steps,[0,0,2,2],1);
assert.deepEqual(event,{type:'primary',time:9,lower:3});
assert.equal(m.observe({},steps,[0,0,2,0],1).type,'censored');
assert.equal(m.observe({},steps,[0,0,2,2],1,9).type,'other');
const csv='id,lot,lower,upper,type\na,L,0,4,primary\nb,L,4,4,other\nc,L,7,7,censored';
assert.throws(()=>stats.observations(csv+'\na,L,1,1,other'));
assert.throws(()=>stats.observations(csv+'\nd,L,1,2,censored'));
const tie=stats.empirical(stats.observations(csv)).at(-1);
for(const k of ['primary','other','S'])close(tie[k],1/3);
for(const [g,s] of sheets.entries()){
 for(let i=0;i<10;i++){
  const p={...defaults(s),mode:String(i),coupling:.9,useT:398};
  const r=s.run(p),{states:a,program:b}=r;
  assert(labels[g][i].startsWith(names[90+2*g].split(';')[i].replace('=',' · ')+' · '));
  assert(r.limit>0&&(r.value===null||Number.isFinite(r.value)));
  assert.equal(b.calendar,192);assert.equal(b.active,128);
  b.entries.forEach((v,j)=>{assert.equal(v.start,a[j].time);close(a[j+1].local,.9*v.level)});
  if(g===0)assert(a[1].trap>a[2].trap&&a[3].trap<0);
  if(g===1){
   const constant=m.path(g,p,m.schedule({...p,rest:0,reverse:'no'})).at(-1);
   assert.equal(constant.active,b.active);assert(constant.damage>a.at(-1).damage);
  }
  const avg=p.T+(p.ambient-p.T)*(1-Math.exp(-16))/16;
  close(a[1].equivalent,8*.9**2*stats.acceleration(avg,p.T,p.Ea));
  if(g===2)assert(a[1].T<a[1].bench&&a[2].T>a[2].bench);
  if(g===3)for(const {pulse:u} of a.filter(x=>x.on)){
   assert(u.input>0);assert(Math.abs(u.error)<1e-10*u.input);
  }
  assert.equal(r.samples.length,64);assert.equal(new Set(r.samples.map(a=>a.id)).size,64);
  assert.equal(stats.sum(Object.values(r.counts)),64);
  for(const row of r.empirical)close(row.S+row.primary+row.other,1);
  close(r.stress.Ea,p.Ea);close(r.projection.exposure,p.mission);
  assert.equal(r.report.automaticApproval,false);
  const c=s.run({...p,selection,compete:0,schedule:'1,1,398,0\n3,0,300,0',maxT:350});
  assert.deepEqual(c.samples.map(u=>u.initial),[1,3]);
  assert.equal(c.counts.censored,2);assert.equal(c.fit.point,null);
  close(c.fit.noEvent.lowerSurvival,Math.sqrt(.05));
  assert(c.projection.outside&&c.projection.risk===null);
  assert(!c.planning.feasible);assert(stats.planning({...p,budget:1e6}).feasible);
  assert(!stats.planning({...p,budget:1}).feasible);
 }
}
const data=stats.grid(256,j=>{
 const time=80*(-Math.log1p(-(j+.5)/256))**(1/1.8);
 return {lower:time,time,type:'primary'};
});
const fit=stats.estimate(data);
close(fit.shape,1.8,.01);close(fit.eta,80,.01);close(fit.point,80*(-Math.log(.9))**(1/1.8),.01);
assert(fit.low<fit.point&&fit.point<fit.high);
const logSample=stats.grid(81,j=>{
 const time=100*Math.exp((j-40)/40);
 return {time:time*1.01,lower:time/1.01,type:'primary'};
});
close(stats.estimate(logSample,true).point,100,.001);
const pulse=m.pulse({...defaults(sheets[3]),tcr:0,width:30},300,1,300);
close(pulse.front,Math.log(9)*2,.01);
const p=defaults(sheets[4]);
const levels=[350,400,450].map(T=>[T,100/stats.acceleration(T,400,.6)].join(',')).join('\n');
const r=sheets[4].run({...p,levels,observations:csv});
close(r.stress.Ea,.6);close(r.projection.arrhenius,stats.acceleration(p.T,p.useT,.6));
assert.throws(()=>m.schedule({...p,schedule:'-1,1,398,1'}));
console.log('50 qualification modes, energy balance, censoring, acceleration and lifetime fits passed');
