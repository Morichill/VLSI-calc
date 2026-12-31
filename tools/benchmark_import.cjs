'use strict';
// Run from the repository root with the pre-indexing revision available.
const {execFileSync}=require('node:child_process');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {performance}=require('node:perf_hooks');

const previous='99d45db';
const read=name=>execFileSync('git',['show',previous+':src/'+name],{encoding:'utf8'});
const code=read('projects.js');
const start=code.indexOf('function relativeTo(');
const stop=code.indexOf('async function openProfile(');
assert(start>=0&&stop>start);
// Both paths operate on the same decoded strings. Leave file I/O and UI out.
const baseline={
  fileList:inputs=>inputs,
  addRoutes:tabs=>{baseline.tabs=tabs},
  failProject:message=>{throw Error(message)},
  $:()=>({close(){}})
};
vm.runInNewContext(read('paths.js')+'\n'+code.slice(start,stop),baseline);
const current={};
vm.runInNewContext(fs.readFileSync('src/paths.js','utf8'),current);

function snapshot(tabs){
  return JSON.stringify(tabs.map(({name,source,files})=>[name,source,Object.entries(files).sort()]));
}
function median(values){
  values.sort((a,b)=>a-b);
  return Number(values[Math.floor(values.length/2)].toFixed(2));
}
async function trial(input,passes){
  const before=[],after=[];
  for(let i=0;i<passes;i++){
    const begin=performance.now();
    await baseline.importRoutes(input);
    const split=performance.now();
    const tabs=current.iceFolderRoutes(input);
    const end=performance.now();
    assert.equal(snapshot(tabs),snapshot(baseline.tabs));
    before.push(split-begin);
    after.push(end-split);
  }
  console.log(JSON.stringify({routes:baseline.tabs.length,files:Object.keys(input).length,
    passes,beforeMs:median(before),afterMs:median(after)}));
}
async function main(){
  const archive=Object.create(null);
  for(const name of fs.readdirSync('Icecrem')){
    if(/\.(ice|dat|ref|rf\d+|out)$/i.test(name))archive[name.toLowerCase()]=fs.readFileSync('Icecrem/'+name,'latin1');
  }
  await trial(archive,7);
  for(const count of [25,100,250,500]){
    const input={
      'shared/nested.mac':'DATA FILE="../shared/test.ref" MODE="Load: Experimental profiles"',
      'shared/test.ref':'data'
    };
    for(let i=0;i<count;i++){
      input[i+'/run.ice']='PARAMS REFFIL="local.ref"\nMACRO FILE="../shared/nested.mac"\nPLOT';
      input[i+'/local.ref']='data'+i;
    }
    await trial(input,5);
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
