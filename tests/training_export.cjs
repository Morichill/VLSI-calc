'use strict';
const assert=require('node:assert/strict');
const {makeTrainingPackage,trainingRules}=require('../src/trainingExport');
const {profileUnitsForImport}=require('../src/profileUnits');
const rules={sampleNames:'aliases',author:'remove',absolutePaths:'remove'};
for(const key of Object.keys(rules))assert.throws(()=>trainingRules({...rules,[key]:undefined}),{message:'rules.'+key});
const row={x:.12,y:2.5e18,minus:1e16,plus:1e16};
const input={skip:1,x:1,y:2,lo:3,hi:0,wafer:4,die:5,data:'Private /root/path'};
const original={sep:';',input,original:{base64:'secret'},lineage:{author:'Secret Name',path:'C:\\secret'},
 rows:[{...row,limit:'',group:1,wafer:'sample',die:'private'}],
 unitReport:{units:profileUnitsForImport('0.001','1'),rows:[{source:{...row,x:120,path:'/secret'},limit:''}]}};
const out=makeTrainingPackage(original,rules);
assert.deepEqual(out.rows[0].display,row);
assert.equal(out.rows[0].wafer,'wafer-1');
assert.equal(out.protocol.conditions.columns.die,5);
assert.equal(out.protocol.units.x.sourceUnit,'nm');
assert(!/secret|Private|base64/.test(JSON.stringify(out)));
assert.equal(makeTrainingPackage(original,{...rules,sampleNames:'remove'}).rows[0].die,'');
assert.throws(()=>makeTrainingPackage({...original,rows:[{...original.rows[0],x:1}]},rules),{message:'rows.0.x'});
console.log('Publication rules, numerical reproduction and allowlisted package passed');
