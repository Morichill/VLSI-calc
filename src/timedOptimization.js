'use strict';

function timedSpec(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format==='VLSI.timed-optimization-result/1')p=p.resume;
 if(p?.format==='VLSI.timed-checkpoint/1')p={format:'VLSI.timed-optimization/1',operation:'continue',checkpoint:p};
 if(p?.format!=='VLSI.timed-optimization/1')throw new RangeError('format');
 const operation=p.operation;
 if(operation!=='start'&&operation!=='continue')throw new RangeError('operation');
 const checkpoint=operation==='continue'?p.checkpoint:null;
 if(operation==='continue'&&checkpoint?.format!=='VLSI.timed-checkpoint/1')throw new RangeError('checkpoint.format');
 const read=checkpoint??p,source=read.problem;
 const number=(v,min,max,key,integer=false)=>{
  if(!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw new RangeError(key);
  return v===0?0:v;
 };
 const token=(v,pattern,key)=>{
  if(typeof v!=='string'||!pattern.test(v))throw new RangeError(key);
  return v;
 };
 const id=(v,key)=>token(v,/^[a-zA-Z][a-zA-Z0-9_-]{0,20}$/,key);
 const unit=(v,key)=>token(v,/^[\p{L}\p{N}][\p{L}\p{N} .·/^_-]{0,19}$/u,key);
 const named=(v,key)=>({id:id(v?.id,key+'.id'),unit:unit(v?.unit,key+'.unit')});
 const seed=number(source?.seed,0,4294967295,'problem.seed',true);
 if(!Array.isArray(source.variables)||source.variables.length<1||source.variables.length>6)throw new RangeError('problem.variables');
 const variables=source.variables.map((v,i)=>{
  const key='problem.variables.'+i,min=number(v?.min,-1e4,1e4,key+'.min');
  const max=number(v.max,min,1e4,key+'.max');
  if(min===max)throw new RangeError(key+'.max');
  return {...named(v,key),min,max};
 });
 if(new Set(variables.map(v=>v.id)).size!==variables.length)throw new RangeError('problem.variables.id');
 const model=(v,key)=>{
  const meta=named(v,key),offset=number(v.offset,-1e30,1e30,key+'.offset');
  if(!Array.isArray(v.terms)||!v.terms.length||v.terms.length>12)throw new RangeError(key+'.terms');
  const terms=v.terms.map((term,i)=>{
   const here=key+'.terms.'+i;
   const coefficient=number(term?.coefficient,-1e9,1e9,here+'.coefficient');
   if(!Array.isArray(term.powers)||term.powers.length!==variables.length)throw new RangeError(here+'.powers');
   const powers=term.powers.map((x,j)=>number(x,0,4,here+'.powers.'+j,true));
   const degree=powers.reduce((a,b)=>a+b,0);
   if(degree<1||degree>6)throw new RangeError(here+'.powers');
   return {coefficient,powers};
  });
  return {...meta,offset,terms};
 };
 const direction=source.objective?.direction;
 if(direction!=='min'&&direction!=='max')throw new RangeError('problem.objective.direction');
 const objective={...model(source.objective,'problem.objective'),direction};
 if(!Array.isArray(source.constraints)||source.constraints.length>4)throw new RangeError('problem.constraints');
 const constraints=source.constraints.map((v,i)=>{
  const key='problem.constraints.'+i,m=model(v,key);
  const lower=v.lower===null?null:number(v.lower,-1e45,1e45,key+'.lower');
  const upper=v.upper===null?null:number(v.upper,lower??-1e45,1e45,key+'.upper');
  if(lower===null&&upper===null)throw new RangeError(key+'.lower');
  return {...m,lower,upper};
 });
 if(new Set(constraints.map(v=>v.id)).size!==constraints.length)throw new RangeError('problem.constraints.id');
 const problem={seed,variables,objective,constraints};
 const stop={maxEvaluations:number(read.stop?.maxEvaluations,1,1e6,'stop.maxEvaluations',true),
  target:read.stop?.target===null?null:number(read.stop?.target,-1e45,1e45,'stop.target')};
 if(!checkpoint)return {operation,problem,stop,state:{evaluations:0,feasible:0,best:null}};
 const state=checkpoint.state;
 const evaluations=number(state?.evaluations,0,stop.maxEvaluations,'checkpoint.state.evaluations',true);
 const feasible=number(state.feasible,0,evaluations,'checkpoint.state.feasible',true);
 let best=null;
 if(feasible){
  const value=number(state.best?.value,-1e45,1e45,'checkpoint.state.best.value');
  const evaluation=number(state.best.evaluation,1,evaluations,'checkpoint.state.best.evaluation',true);
  if(!Array.isArray(state.best.recipe)||state.best.recipe.length!==variables.length)throw new RangeError('checkpoint.state.best.recipe');
  const recipe=state.best.recipe.map((v,i)=>number(v,variables[i].min,variables[i].max,'checkpoint.state.best.recipe.'+i));
  best={value,evaluation,recipe};
 }else if(state.best!==null)throw new RangeError('checkpoint.state.best');
 return {operation,problem,stop,state:{evaluations,feasible,best}};
}

function solveTimedOptimization({spec,slice,timeMs},clock=()=>performance.now()){
 for(const [key,value,min,max] of [['slice',slice,1,100000],['timeMs',timeMs,1,5000]])
  if(!Number.isInteger(value)||value<min||value>max)throw new RangeError(key);
 const {operation,problem,stop,state}=timedSpec(spec);
 const {seed,variables,objective,constraints}=problem;
 const compile=model=>{
  const polynomial=compilePolynomialResponse(model.terms);
  return recipe=>model.offset+polynomial(recipe);
 };
 const objectiveAt=compile(objective);
 const restrictions=constraints.map(c=>({lower:c.lower,upper:c.upper,at:compile(c)}));
 const permitted=recipe=>restrictions.every(c=>{
  const v=c.at(recipe);
  return (c.lower===null||v>=c.lower)&&(c.upper===null||v<=c.upper);
 });
 const draw=random=>variables.map(v=>v.min+(v.max-v.min)*random());
 let {evaluations,feasible,best}=state;
 if(best){
  const repeated=draw(rsRandom(seed,(best.evaluation-1)*variables.length));
  const value=objectiveAt(best.recipe);
  const rounding=8*Number.EPSILON*Math.max(1,Math.abs(value),Math.abs(best.value));
  if(repeated.some((v,i)=>v!==best.recipe[i])||!permitted(best.recipe)||Math.abs(value-best.value)>rounding)
   throw new RangeError('checkpoint.state.best');
  best={...best,value};
 }
 const random=rsRandom(seed,evaluations*variables.length);
 const sign=objective.direction==='min'?1:-1;
 const targetReached=()=>best&&stop.target!==null&&sign*best.value<=sign*stop.target;
 const end=Math.min(stop.maxEvaluations,evaluations+slice);
 const started=clock();
 while(evaluations<end&&!targetReached()&&clock()-started<timeMs){
  const recipe=draw(random);
  evaluations++;
  if(!permitted(recipe))continue;
  feasible++;
  const value=objectiveAt(recipe);
  if(!best||sign*value<sign*best.value)best={value,evaluation:evaluations,recipe};
 }
 const reason=targetReached()?'target':evaluations===stop.maxEvaluations?'evaluation-limit':evaluations===end?'slice-limit':'time-limit';
 const checkpoint={format:'VLSI.timed-checkpoint/1',problem,stop,state:{evaluations,feasible,best}};
 const resume={format:'VLSI.timed-optimization/1',operation:'continue',checkpoint};
 const rows=best?[{evaluation:best.evaluation,objective:best.value,objectiveUnit:objective.unit,
  ...Object.fromEntries(variables.map((v,i)=>['recipe_'+v.id,best.recipe[i]]))}]:[];
 // The normalized checkpoint carries the input; avoid embedding earlier result files on resume.
 return {input:undefined,format:'VLSI.timed-optimization-result/1',method:'seeded-uniform-search/1',operation,
  budget:{slice,timeMs},reason,evaluationsThisRun:evaluations-state.evaluations,
  units:{objective:objective.unit,recipe:Object.fromEntries(variables.map(v=>[v.id,v.unit]))},resume,rows};
}
