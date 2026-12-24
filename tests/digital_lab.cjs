'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','transport','research','profileUnits','trainingExport','measureImport','digitalLab'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [run,example,protocol,methods]=Function('strings','$',body+'\nreturn [dlRun,dlExample,dlProtocol,dlMethods]')({},()=>({}));
const close=(a,b)=>assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),a+' vs '+b);
const config=i=>({mode:String(i),limit:3,...example(i)});
assert.equal(methods.length,20);
for(let i=0;i<20;i++){
 const input=config(i),r=run(input);
 assert.equal(r.columns.length,5);
 assert(r.outliers&&r.rows.length===41&&r.uncertainty>0&&r.noise>0,i+' '+r.outliers);
 assert(r.rows.every(row=>Number.isFinite(row.z)&&row.sigma>=row.independent));
 const saved=JSON.parse(JSON.stringify({...r,input,rows:[],area:-1}));
 assert.deepEqual(run(protocol(saved)),r);
 const raw=run({...input,width:0});
 assert(raw.response.some((v,j)=>v[1]!==r.response[j][1]));
 assert(r.rows.every(v=>v.outlier===Number(Math.abs(v.z)>3)));
}
const input={...config(9),gain:2,offset:1,ug:.1,uo:.5,width:0,range:0,
 data:'sigma_blank [mA];blank [mA];current [A];sigma [mA];voltage [mV]\n0;1;0,002;1;2000\n0;1;0,002;1;0\n0;1;0,002;1;1000',
 model:'X [V],model [mA]\n0,1\n1,1\n2,1'};
const r=run(input);
close(r.area,6);close(r.scale,3);close(r.shift,0);close(r.uncertainty,Math.sqrt(6+.04+1));
close(r.rmsZ,0);assert.equal(r.rows[2].x,2);
const shifted=run({...input,range:1,model:'X [V],model [mA]\n-1,1\n0,1\n1,1\n2,2\n3,5'});
assert(shifted.atLimit&&!r.atLimit);close(shifted.shift,1);close(shifted.scale,3);
for(const data of [input.data.replace('[A]','[K]'),input.data.replace('1000','2000'),input.data.replace('blank','no')])
 assert.throws(()=>run({...input,data}),RangeError);
for(const bad of [{mode:'20'},{date:'2025-02-29'},{limit:-1},{data:123}])
 assert.throws(()=>protocol({...r,input:{...input,...bad}}),RangeError);
assert.throws(()=>protocol({...r,input,protocol:'old'}),RangeError);
console.log('20 lab profiles, replay, units, shift, uncertainty, outliers and invalid inputs passed');
