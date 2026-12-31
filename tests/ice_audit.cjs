'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {compareIceCoordinates}=require('../src/iceLexical');
const {compareIceSyntax}=require('../src/iceSyntax');
const {traceIceMacro}=require('../src/iceMacroTrace');
const {compareIceRecording}=require('../src/iceRecording');
const {inspectIceBinary}=require('../src/iceBinaryArchive');
const {compareIceNumerics}=require('../src/iceNumeric');
const {compareIcePrint}=require('../src/icePrintAudit');
const {printPdfHtml}=require('../desktop/printPdf.cjs');
const fixtures='../examples/training/';
const cases={
 lexical:[compareIceCoordinates,require(fixtures+'ice-lexical.json'),'delimiters'],
 syntax:[compareIceSyntax,require(fixtures+'ice-syntax.json'),'original'],
 'macro-trace':[traceIceMacro,require(fixtures+'ice-macro-trace.json'),'files'],
 recording:[compareIceRecording,require(fixtures+'ice-recording.json'),'merge'],
 'binary-archive':[inspectIceBinary,require(fixtures+'ice-binary-archive.json'),'recordType'],
 numeric:[compareIceNumerics,require(fixtures+'ice-numeric.json'),'original'],
 print:[compareIcePrint,require(fixtures+'ice-print-audit.json'),'settings'],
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

const recording=reports.recording;
assert.equal(recording.matches,true);
assert.equal(recording.replay,recording.conditions.observed);
assert.match(recording.legacyMacro,/OXTHI=0\.02um/);
assert.equal(require('../src/winReader')(recording.legacyMacro,{legacyEOF:true}).errors.length,0);
const reordered=run(compareIceRecording,{...recording.conditions,insertLine:3});
assert.deepEqual(reordered.firstDifference,{step:2,recorded:['DEPOSIT',[['OXTHI','.02um']]],replayed:['PLOT',[]]});
const archive=reports['binary-archive'];
assert.equal(archive.byteLength,243);
assert.equal(archive.records[0].text,'БГУ. Кремний');
assert.deepEqual(archive.records.map(x=>x.offset),[0,81,162]);
assert.equal(archive.unknown[0].end,81);
const marked=Buffer.from(archive.conditions.hex,'hex');
marked[archive.unknown[0].start]=0xa5;
const withPadding=run(inspectIceBinary,{...archive.conditions,hex:marked.toString('hex')});
assert.deepEqual(withPadding.records,archive.records);
assert.equal(Buffer.from(withPadding.conditions.hex,'hex')[archive.unknown[0].start],0xa5);
assert.deepEqual(run(inspectIceBinary,{...archive.conditions,hex:archive.conditions.hex+'3412'}).unknown.at(-1),
 {start:243,end:245,reason:'incomplete-record'});
assert.equal(run(inspectIceBinary,{...archive.conditions,hex:'41'.repeat(81)}).unknown[0].reason,'missing-nul');
const numeric=reports.numeric;
assert(numeric.rows.every(row=>row.status==='exact'));
const points=structuredClone(numeric.conditions.points);
points[0].actual+=1e-10;
points[1].actual+=1;
points[3].actual+=1e-5;
const changed=run(compareIceNumerics,{...numeric.conditions,points,tolerance:{relative:0,absolute:{um:0,'1':0,min:.001}}});
assert.deepEqual(changed.rows.map(x=>x.status),['rounded','different','exact','within-tolerance']);
assert.deepEqual(changed.firstFailure,{step:1,address:'0x749a0'});
assert.equal(changed.statistics.find(x=>x.unit==='1').sumAbs,1);

const print=reports.print;
assert.deepEqual(print.legacy,{pages:2,rows:5,clipped:1,declared:2});
assert.deepEqual(print.modern,{pages:2,rows:6,clipped:0,declared:2});
assert.deepEqual(print.order.map(x=>[x.copy,x.number]),[[1,1],[1,2],[2,1],[2,2]]);
assert.equal(print.layout.height,215.9);
assert.equal(print.layout.width,279.4);
assert(print.trace.some(x=>x[0]==='TEXTOUT'&&x[3].startsWith('БГУ')));
assert.equal(print.deviceResult.driver,'TTY');
assert.equal(print.deviceResult.port,'LPT1:');
const missingDC=run(compareIcePrint,{...print.conditions,
 win386Device:{profile:'',encoding:'cp1252',createDC:false}});
assert.equal(missingDC.deviceResult.calls.at(-1)[1],'No Device Context');
assert(!missingDC.trace.includes('STARTDOC'));
assert.equal(missingDC.modernSheets.length,4);
const empty=run(compareIcePrint,{...print.conditions,range:null});
assert.deepEqual(empty.conditions.settings,print.conditions.settings);
assert.deepEqual(empty.legacySheets,[]);
assert.deepEqual(empty.trace,[]);
const densePrint={...print.conditions,text:('A'.repeat(78)+'\n').repeat(300),rows:200,range:{first:1,last:1}};
const largePrint=run(compareIcePrint,{...densePrint,copies:20});
assert(JSON.stringify(largePrint).length>480000);
assert.deepEqual(run(compareIcePrint,largePrint),largePrint);
assert.throws(()=>run(compareIcePrint,{...densePrint,copies:99}),/range.output/);
const malicious=printPdfHtml({...print.layout,pages:['<script>alert(1)</script>&']});
assert(!malicious.includes('<script>')&&malicious.includes('&lt;script&gt;'));
assert.throws(()=>printPdfHtml({...print.layout,pages:[]}),/payload/);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(reports));
console.log('ICE coordinates, dialects, and nested macro binding provenance passed');
