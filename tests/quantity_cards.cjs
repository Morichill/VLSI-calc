'use strict';
const assert=require('node:assert/strict');
const {readFileSync,writeFileSync}=require('node:fs');
const {readQuantityCards,findQuantityCards}=require('../src/quantityCards');
const raw=readFileSync('examples/training/quantity-cards.json','utf8');
const result=readQuantityCards(raw);
assert.equal(result.rows.length,6);
assert.deepEqual(readQuantityCards(JSON.stringify(result)),result);
const terms=JSON.parse(raw);
delete terms.terms[0].names.zh;
assert.throws(()=>readQuantityCards(JSON.stringify(terms)),/terms\[0\]\.names\.zh/);
terms.terms[0].names.zh='扩散系数';
terms.terms[1].unit='s';
assert.throws(()=>readQuantityCards(JSON.stringify(terms)),/terms\[1\]\.unit/);
terms.terms[1].unit='µm';
terms.terms[1].symbol='D';
assert.throws(()=>readQuantityCards(JSON.stringify(terms)),/terms\[1\]\.dimension/);
for(const query of ['диффузионная длина','diffusion length','扩散长度','2√(Dt)']){
 for(const language of ['ru','en','zh']){
  const [match,...more]=findQuantityCards(result.rows,query,language);
  assert.equal(more.length,0);
  assert.equal(match.id,'diffusion-length');
  assert.equal(match.label,match[language]);
  assert.equal(match.unit,'µm');
 }
}
assert.equal(findQuantityCards(result.rows,'комбинаторика','ru').length,0);
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result));
console.log('Quantity card validation, multilingual search and stable IDs passed');
