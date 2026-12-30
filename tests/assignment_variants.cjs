'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {generateAssignmentVariant}=require('../src/assignmentVariants');
const fixture='examples/training/assignment-variants.json';
const raw=fs.readFileSync(fixture,'utf8');
const base=JSON.parse(raw);
const generate=spec=>generateAssignmentVariant(JSON.stringify(spec));
const expected=generateAssignmentVariant(raw);
assert.deepEqual(expected.counts,{tested:9,accepted:6});
assert.equal(expected.assignment.inputs.D.value,5e-13);
assert.equal(expected.assignment.inputs.t.value,100);
assert.equal(expected.assignment.id,'diffusion-lesson-1-73-2');
for(const name of ['source','template','parameters','rules','variant','grading']){
 const changed=structuredClone(base);
 delete changed[name];
 assert.throws(()=>generate(changed),new RegExp('^RangeError: '+name+'\\.'));
}
const seen=new Set();
for(let number=1;number<=6;number++){
 const spec={...base,variant:{...base.variant,number}};
 const result=generate(spec);
 seen.add(JSON.stringify(result.assignment.inputs));
 assert(result.reference.lengthUm>=0.12&&result.reference.lengthUm<=0.32);
}
assert.equal(seen.size,6);
assert.throws(()=>generate({...base,variant:{seed:73,number:7}}),/variant.number/);
assert.throws(()=>generate({...base,rules:{minLengthUm:1,maxLengthUm:2}}),/rules.noPhysicalVariant/);
assert.equal(expected.assignment.steps.join(' '),'GRID SUBSTR DIFFUSE');
assert.deepEqual(generate(expected),expected);
base.parameters.D.values.reverse();
base.parameters.t.values.reverse();
assert.deepEqual(generate(base),expected);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(expected));
console.log('Assignment variant validation, filtering, determinism and round trip passed');
