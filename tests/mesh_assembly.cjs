'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const mesh=fs.readFileSync('src/mesh3.js','utf8');
const [check,exportMesh]=Function(mesh.slice(mesh.indexOf('function gmshText'),mesh.indexOf("$('mesh3').onclick"))+
 fs.readFileSync('src/meshAssembly.js','utf8')+'\nreturn [checkMeshAssembly,assemblyMSH]')();
const sample=require('../examples/exchange/mesh-assembly.json');
function run(change=()=>{}){
 const m=structuredClone(sample);change(m);
 return check(JSON.stringify(m));
}
const good=run();
assert(good.valid);
assert.equal(good.adjacent,1);
assert.deepEqual(good.rows.map(c=>c.volume),[.5,1/6]);
assert.deepEqual(check(JSON.stringify(good)),good);
assert.throws(()=>run(m=>delete m.order),/order/);
assert.throws(()=>run(m=>delete m.cells[1].material),/cells\[1\].material/);
assert.throws(()=>run(m=>m.cells[0].vertices.pop()),/vertices/);
assert.throws(()=>run(m=>m.materials[0].name='a"b'),/name/);
assert.throws(()=>run(m=>m.cells[0].type='hex8'),/type/);
const inverted=run(m=>m.cells[1].vertices=[5,4,6,7]);
assert.equal(inverted.rows[1].status,'inverted');
assert.equal(inverted.rows[1].volume,-1/6);
assert.equal(inverted.totalVolume,null);
assert.throws(()=>exportMesh(inverted),/mesh/);
const gap=run(m=>m.surfaces.splice(2,1));
assert.deepEqual(gap.issues,[{kind:'gap',vertices:'4 5 6',cells:'1 2'}]);
for(const [kind,change] of [
 ['repeated',m=>m.surfaces[0].faces.push([1,3,2])],
 ['mismatch',m=>m.surfaces[2].materials.pop()],
 ['winding',m=>m.surfaces[1].faces[0].reverse()],
 ['orphan',m=>m.surfaces[0].faces.push([1,3,4])],
 ['nonmanifold',m=>m.cells.push(m.cells[1])],
 ['orientation',m=>m.cells[1].vertices=[5,4,6,7]]
]){
 const r=run(change);
 assert(!r.valid&&r.issues.some(f=>f.kind===kind),kind);
}
assert.equal(run(m=>m.nodes[6]=[.2,.2,1]).rows[1].status,'degenerate');
// Both triangular ends have positive Jacobians. Inside the prism, the
// two axes reverse at different heights, producing a folded layer.
const folded=run(m=>{m.nodes[4][0]=-3;m.nodes[5][1]=-1});
assert(folded.rows[0].volume>0&&folded.rows[0].minimumJacobian<0&&!folded.valid);
if(process.argv[2])fs.writeFileSync(process.argv[2],exportMesh(good));
console.log('Mesh order, signed volumes, folded prism, adjacency and boundaries passed');
