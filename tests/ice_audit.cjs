'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {compareIceCoordinates}=require('../src/iceLexical');
const {compareIceSyntax}=require('../src/iceSyntax');
const {traceIceMacro}=require('../src/iceMacroTrace');
const fixtures='../examples/training/';
const cases={
 lexical:[compareIceCoordinates,require(fixtures+'ice-lexical.json'),'delimiters'],
 syntax:[compareIceSyntax,require(fixtures+'ice-syntax.json'),'original'],
 'macro-trace':[traceIceMacro,require(fixtures+'ice-macro-trace.json'),'files'],
};
const run=(fn,value)=>fn(JSON.stringify(value));
const reports={};
for(const [name,[fn,example,field]] of Object.entries(cases)){
 const result=run(fn,example);
 assert.deepEqual(run(fn,result),result);
 assert.throws(()=>run(fn,{...example,[field]:undefined}),new RegExp(field));
 reports[name]=result;
}
const lexical=reports.lexical;
const [first]=lexical.diagnostics;
const bytes=Buffer.from(lexical.conditions.hex,'hex');
assert.deepEqual([first.code,first.line,first.column],['QUOTE',2,15]);
assert.equal(bytes.subarray(first.byteStart,first.byteEnd).toString(),'"');
assert.equal(lexical.rows[0].ending,'CRLF');
const unix=run(compareIceCoordinates,{...lexical.conditions,hex:Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1').toString('hex')});
assert.deepEqual(unix.diagnostics.map(({code,line,column})=>[code,line,column]),[['QUOTE',2,15]]);
assert.equal(unix.diagnostics[0].byteStart,first.byteStart-1);
const unicode=Buffer.from('\uFEFF* 示例\r\nTITLE\tTITLE="missing\r');
const utf=run(compareIceCoordinates,{...lexical.conditions,encoding:'utf8',hex:unicode.toString('hex')});
assert.equal(utf.rows[0].byteStart,3);
assert.equal(utf.diagnostics[0].byteStart,unicode.indexOf('"'));
assert.equal(utf.diagnostics[0].column,15);
assert.throws(()=>run(compareIceCoordinates,{...lexical.conditions,encoding:'utf8',hex:'ff'}),/encoding/);
const syntax=reports.syntax.rows;
assert.deepEqual(syntax.map(r=>r.status),['matches','different','different','rejected','rejected','matches','matches','matches','matches']);
assert.equal(syntax[3].problems[0].code,'REAL');
const trace=reports['macro-trace'];
assert.deepEqual(trace.calls.map(r=>[r.file,r.number,r.depth,r.bindings[0].source,r.bindings[0].value]),
 [['sequence.mac',1,1,'call','20nm'],['sample.mac',1,2,'call','20nm'],
  ['sequence.mac',2,1,'default','10nm'],['sample.mac',2,2,'call','10nm']]);
assert.equal(trace.origins[0].stack.length,3);
const recursive=run(traceIceMacro,{...trace.conditions,files:{...trace.conditions.files,'sample.mac':'#@param VALUE:length=10nm\nMACRO FILE=sequence.mac'}});
assert.equal(recursive.diagnostics[0].code,'LIMIT');
assert(recursive.diagnostics[0].detail.includes('sequence.mac → sample.mac → sequence.mac'));
const legacy=run(traceIceMacro,{...trace.conditions,syntax:'win386-4.3/1'});
assert.equal(legacy.diagnostics[0].code,'KEY');
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(reports));
console.log('ICE coordinates, dialects, and nested macro binding provenance passed');
