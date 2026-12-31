'use strict';
const assert=require('node:assert/strict');
const {iceFolderRoutes,iceDependencies}=require('../src/paths.js');
const folder={
  'lab/run.ice':'MACRO FILE="../shared/first.mac"\nPLOT',
  'lab/data/x.dat':'a',
  'lab/next.ice':'MACRO FILE="next.ice"',
  'shared/first.mac':'MACRO FILE="../shared/second.ice"',
  'shared/second.ice':'DATA FILE="../shared/y.ref" MODE="Load: Experimental profiles"',
  'shared/y.ref':'b',
  'elsewhere/z.txt':'unrelated'
};
const [next,run,second]=iceFolderRoutes(folder);
assert.equal(run.name,'lab/run.ice');
assert.deepEqual(Object.keys(run.files).sort(),['../shared/first.mac','../shared/second.ice','../shared/y.ref','data/x.dat']);
assert.deepEqual(Object.keys(next.files),['data/x.dat']);
assert.equal(iceDependencies(next.source,next.files)[0].missing,true);
assert.equal(iceDependencies(run.source,run.files)[0].children[0].children[0].missing,false);
assert.notEqual(run.files,next.files);
assert.equal(second.files['first.mac'],folder['shared/first.mac']);
const many=Object.create(null);
for(let i=0;i<5000;i++){
  many[i+'/run.ice']='PARAMS REFFIL="own.ref"';
  many[i+'/own.ref']=String(i);
}
const start=performance.now(),routes=iceFolderRoutes(many);
assert.equal(routes.length,5000);
for(const route of routes){
  assert.deepEqual(Object.keys(route.files),['own.ref']);
  assert.equal(route.files['own.ref'],route.name.split('/')[0]);
}
console.log('5000 isolated recipe folders and shared references passed in',Math.round(performance.now()-start),'ms');
