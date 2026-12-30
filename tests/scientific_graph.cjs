'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {readScientificGraph,scientificGraphSVG}=require('../src/scientificGraph');
const raw=fs.readFileSync('examples/training/scientific-graph.json','utf8');
const fixture=JSON.parse(raw);
const read=p=>readScientificGraph(JSON.stringify(p));
const report=readScientificGraph(raw);
assert.deepEqual(report.issues,[]);
assert.deepEqual(read(report),report);
assert.equal(report.rows.length,10);
assert.deepEqual(report.rows.find(r=>r.series==='reference'&&r.x===60),
 {series:'reference',x:60,y:30,xUnit:'s',yUnit:'nm'});
const mono=scientificGraphSVG(report,true);
assert.match(mono, /data-series="reference" data-marker="circle" data-line="solid"/);
assert.match(mono, /data-series="model" data-marker="square" data-line="dashed"/);
assert.equal((mono.match(/<polyline [^>]+ stroke="#171717"/g)||[]).length,2);
const broken=structuredClone(fixture);
delete broken.axes.y.unit;
assert.throws(()=>read(broken),/axes.y.unit/);
broken.axes.y.unit='nm';
broken.series[1].points[2][0]=20;
assert.throws(()=>read(broken),/series\[1\]\.points\[2\]\[0\]/);
const warning=structuredClone(fixture);
warning.series[1].style={...warning.series[0].style,color:'#ffffff'};
assert.deepEqual(read(warning).issues,[
 {code:'contrast',series:['model']},{code:'samePattern',series:['reference','model']}
]);
const malicious=structuredClone(fixture);
malicious.title='Lab <script>&';
assert(!scientificGraphSVG(read(malicious)).includes('<script>'));
if(process.argv[2])fs.writeFileSync(process.argv[2],mono);
console.log('Scientific plot validation, contrast and monochrome line patterns passed');
