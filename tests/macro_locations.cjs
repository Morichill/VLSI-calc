'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const expand=require('../src/macros');
const {iceKey,iceDependencies,iceFolderRoutes}=require('../src/paths');
const {traceIceMacro}=require('../src/iceMacroTrace');
const fixture=require('../examples/training/ice-macro-trace.json');

const source='GRID DXSI=.01 XMAX=1\nSUBSTR ELEM=B CONC=1e15\n* first\n\nMACRO FILE=outer.mac\n D=50nm\nPLOT';
const files={
  'outer.mac':'#@param D:length\r* spacer\rMACRO\r FILE=inner.mac\r D={{D}}',
  'inner.mac':'* spacer\r\n#@param D:length\r\n#@local X:length={{D}}\r\nDEPOSIT OXTHI={{X}}'
};
const audit=traceIceMacro(JSON.stringify({...fixture,source,files}));
assert.deepEqual(audit.calls.map(c=>[c.file,c.line,c.bindings[0].line,c.bindings[0].argumentLine]),
  [['outer.mac',5,1,6],['inner.mac',3,2,5]]);
const result=expand(source,files,iceKey);
const row=result.lines.find(r=>r.file==='inner.mac'&&r.line===4);
assert.equal(row.text,'DEPOSIT OXTHI=50nm');
assert.equal(row.line,4);
assert.equal(row.rootLine,5);
assert.deepEqual(row.stack.map(f=>[f.file,f.callsite,f.rootLine]),
  [['main.ice',0,0],['outer.mac',5,5],['inner.mac',3,5]]);
const invalid={...files,'inner.mac':'\n#@param D:time\nOXIDIZE TIME={{D}}'};
assert.throws(()=>expand(source,invalid,iceKey),/^Error: 5\|VALUE\|outer\.mac → inner\.mac · 2 · D \(time\)$/);
assert.throws(()=>expand(source.replace('50nm','1D999nm'),files,iceKey),/5\|VALUE\|outer\.mac · 1/);
assert.throws(()=>expand('MACRO\n FILE=outer.mac\n* spacer\n D=2nm\n d=3nm',files,iceKey),/5\|DUP\|main\.ice · 5 · D/);
assert.throws(()=>expand('MACRO\n FILE=missing.mac',files,iceKey),/2\|FILE\|main\.ice · 2 · missing\.mac/);
assert.throws(()=>expand('MACRO FILE=outer.mac\nD="bad',files,iceKey),/2\|SYNTAX\|main\.ice · 2/);
assert.throws(()=>expand('MACRO FILE=inner.mac\n D=5nm\n EXTRA=3',files,iceKey),/3\|KEY\|main\.ice · 3 · inner\.mac · EXTRA/);
assert.equal(expand('MACRO\nEND\nMACRO FILE=missing.mac',{},iceKey).text,'MACRO\nEND');

// The unnamed worker route must not reserve a real attachment's name.
const helper={'main.ice':'GRID DXSI=.01 XMAX=1\nSUBSTR ELEM=B CONC=1e15\nPLOT'};
const includeMain='MACRO FILE=main.ice';
assert.equal(expand(includeMain,helper,iceKey).calls[0].number,1);
assert.throws(()=>expand(includeMain,helper,iceKey,'main.ice'),/MACRO ↻/);
assert.throws(()=>expand(includeMain,{'main.ice':includeMain},iceKey),/MACRO ↻/);
const simulate=require('../src/engine'),kernel=require('../src/kernel');
const included=simulate(includeMain,helper,undefined,kernel);
assert.equal(included.macros[0].number,1);
assert.deepEqual(included.plots[0].curves,simulate(helper['main.ice'],{},undefined,kernel).plots[0].curves);

const deep={'data.ref':'profile'};
for(let i=1;i<=16;i++)deep[i+'.mac']=i<16?'MACRO FILE='+(i+1)+'.mac':'PARAMS REFFIL=data.ref';
let leaf=iceDependencies('MACRO FILE=1.mac',deep)[0];
while(leaf.children.length)leaf=leaf.children[0];
assert.equal(leaf.key,'data.ref');
assert.equal(leaf.cycle,false);
assert.equal(expand('MACRO FILE=1.mac',deep,iceKey).calls.length,16);
deep['16.mac']='MACRO FILE=17.mac';
deep['17.mac']='PLOT';
assert.throws(()=>expand('MACRO FILE=1.mac',deep,iceKey),/\|LIMIT\|/);

// Each call resolves its own defaults and local names in the recipe directory.
const input={
  'runs/main.ice':'MACRO FILE=step.mac NAME="sample one"\nMACRO FILE=step.mac\nPLOT',
  'runs/step.mac':'#@param NAME:text=second\r#@local REF:text="../shared/{{NAME}}.ref"\rMACRO FILE="../shared/load.mac"\r PATH="{{REF}}"',
  'shared/load.mac':'#@param PATH:text\nDATA FILE="{{PATH}}" MODE="Load: Experimental profiles"',
  'shared/sample one.ref':'first',
  'shared/second.ref':'second',
  'shared/other.ref':'not referenced'
};
const [route]=iceFolderRoutes(input);
assert.deepEqual(Object.keys(route.files).sort(),['../shared/load.mac','../shared/sample one.ref','../shared/second.ref','step.mac']);
const deps=iceDependencies(route.source,route.files);
assert.deepEqual(deps.map(call=>call.children[0].children[0].key),['../shared/sample one.ref','../shared/second.ref']);
assert.equal(expand(route.source,route.files,iceKey).text,
  'DATA FILE="../shared/sample one.ref" MODE="Load: Experimental profiles"\nDATA FILE="../shared/second.ref" MODE="Load: Experimental profiles"\nPLOT');
const stopped=iceDependencies('MACRO FILE=stop.mac\nMACRO FILE=missing.mac',{'stop.mac':'PLOT\rEND\rMACRO FILE=unused.mac'});
assert.deepEqual(stopped.map(n=>n.key),['stop.mac']);
assert.equal(stopped[0].children.length,0);
assert.equal(iceDependencies('MACRO FILE=stop.mac\nSTAT-R FILE=unreached.sta',{'stop.mac':'END'}).length,1);
const growth=['#@local X0:text=seed'];
for(let i=1;i<=27;i++)growth.push('#@local X'+i+':text={{X'+(i-1)+'}}{{X'+(i-1)+'}}');
assert.throws(()=>expand(growth.join('\n'),{},iceKey),/\|LIMIT\|/);

// Compare operation boundaries in the actual editor parser. Count source
// slices instead of depending on machine-specific latency thresholds.
const code=fs.readFileSync('src/route.js','utf8');
const scope={iceFields:require('../src/recipeFields')};
vm.runInNewContext('const slice=Array.prototype.slice;let count=0;'+
  'Array.prototype.slice=function(...args){count++;return slice.apply(this,args)};'+
  'this.slices=()=>count;\n'+code.slice(code.indexOf('function parseOperations('),code.indexOf('function modules(')),scope);
const parse=text=>JSON.parse(JSON.stringify(scope.parseOperations(text)));
const blocks=parse('GRID\r\n DXSI=.01\r\n\r\n* XMAX=12\r\n XMAX=1\r\nEND\r\nBAD\r\n! Z=1');
assert.deepEqual(blocks.map(o=>[o.cmd,o.line,o.end]),[['GRID',0,4],['END',5,5],['BAD',6,6]]);
assert.equal(blocks[0].raw,'GRID\n DXSI=.01\n\n* XMAX=12\n XMAX=1');
assert.deepEqual(blocks[0].p,{DXSI:'.01',XMAX:'1'});
assert.equal(parse('\n D=1\nEND')[0].line,1);
const quoted=parse('GRID "label" DXSI=.01um\nTITLE\n\n* TITLE "ignored"\n TITLE "old lot"\n'+
  'DATA\n FILE "old lot.sta" MODE "Save: Internal status file"\nPLOT\n PLOTFIL "old lot.plt" SCREEN=TRUE');
assert.deepEqual(quoted.map(o=>[o.cmd,o.line,o.end,o.p]),[
  ['GRID',0,0,{DXSI:'.01um'}],['TITLE',1,4,{TITLE:'old lot'}],
  ['DATA',5,6,{FILE:'old lot.sta',MODE:'Save: Internal status file'}],
  ['PLOT',7,8,{PLOTFIL:'old lot.plt',SCREEN:'TRUE'}],
]);
assert.deepEqual(parse('TITLE "label" TITLE "a=b"')[0].p,{TITLE:'a=b'});
assert.deepEqual(parse('TITLE TITLE ""')[0].p,{TITLE:''});
assert.equal(parse('PLOT\nCOMMENT "note"').length,2);
assert.deepEqual(['GRID "label"','GRID "label"','GRID "label"'].map(scope.iceFields),[[],[],[]]);
const start=scope.slices();
const [long]=parse('GRID'+'\n X=1'.repeat(10000));
assert.equal(long.end,10000);
assert.equal(scope.slices()-start,1);
console.log('Nested macro arguments, diagnostics, dynamic folder links and 10000 continuations passed');
