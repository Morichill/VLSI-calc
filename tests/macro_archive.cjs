'use strict';
const assert=require('node:assert/strict');
const expand=require('../src/macros');
const {iceKey}=require('../src/paths');
const winExport=require('../src/winExport');
const winRead=require('../src/winReader');
const winWrite=require('../src/winWriter');
const {iceEncode}=require('../src/iceWorkshop');
const {compareIceRecording}=require('../src/iceRecording');
const recording=require('../examples/training/ice-recording.json');

const nested=text=>expand('MACRO FILE=A.mac',{'a.mac':'MACRO FILE=B.mac','b.mac':text},iceKey,'root.ice');
const legacy=nested('GRID DXSI=1µm\nTITLE TITLE="Пластина ё"');
assert.throws(()=>winExport(legacy),/b.mac · 2 · ASCII/);
assert.throws(()=>winExport(legacy,'cp1252'),{code:'ENCODING',message:'b.mac · 2 · CP1252 · U+041F'});
assert.throws(()=>winExport(nested('PLOT\n* 硅'),'cp866'),/b.mac · 2 · CP866 · U\+7845/);
assert.throws(()=>winExport(nested('TITLE TITLE="raw\0tail"'),'cp866'),/b.mac · 1 · ASCII/);
assert.throws(()=>winExport(nested('GRID DXSI=1e31um'),'cp866'),/REAL/);
assert.throws(()=>winExport(nested('GRID DXSI=10ms'),'cp866'),/10ms/);
assert.equal(winExport(legacy,'cp866'),'GRID DXSI=1um\r\nTITLE TITLE="Пластина ё"\r\n');
const historical=nested('GRID DXSI=1e+um[S] XMAX=1e.3\nGRID DXSI=+ XMAX=e2');
assert.equal(winWrite(winExport(historical)),'GRID     DXSI=1um[S] XMAX=1um \r\nGRID     DXSI=0um XMAX=0um \r\n');

// Keep the Win386 diagnostic stop in normal mode. Export must convert all
// later Studio units and aliases, then validate the finished file normally.
const rows=Array(1000).fill('DEPOSIT OXTHI=20nm');
const long=rows.join('\n');
const native=winRead(long),scan=winRead(long,{continueValueErrors:true});
assert.equal(native.errors.length,10);
assert.equal(native.fields.length,11);
assert.deepEqual(scan.errors,native.errors);
assert.equal(scan.fields.length,rows.length);
assert.equal(winExport(nested(long)),'DEPOSIT OXTHI=0.02um\r\n'.repeat(rows.length));
assert.throws(()=>winExport(nested(long+'\nGRID DXSI=40ms')),/b.mac · 1001 · 40ms/);
const structural='UNKNOWN\n'.repeat(100);
assert.deepEqual(winRead(structural,{continueValueErrors:true}),winRead(structural));
const aliases='SUBSTR ELEM=B CONC=1e15\nPLOT SCREEN=true';
assert.equal(winExport(nested((aliases+'\n').repeat(20).trimEnd())),
  'SUBSTR ELEM=Boron CONC=1e15\r\nPLOT SCREEN=TRUE\r\n'.repeat(20));
const selected=nested('XMODEL a0=10nm model="power-law oxidation" mode="dry oxidation"');
assert.equal(winExport(selected),'XMODEL A0=0.01um MODEL="Power-law oxidation" MODE="Dry oxidation"\r\n');
assert.equal(winExport(nested('TITLE title="abc def=gh"\nGRID\tdxsi=10nm')),
  'TITLE TITLE="abc def=gh"\r\nGRID\tDXSI=0.01um\r\n');
assert.equal(winExport(nested('TITLE title "abc def=gh"\nPLOT\n plotfil "old lot.plt"')),
  'TITLE TITLE "abc def=gh"\r\nPLOT\r\n PLOTFIL "old lot.plt"\r\n');
for(const key of ['TITLE TITLE=', 'GRID DXSI=']){
 assert.throws(()=>winExport(nested(key+'a'.repeat(65536))),/b\.mac · 1 · LONG_ARG · a{128}…$/);
}
for(const [encoding,letter,byte] of [['cp866','ё',0xf1],['cp1251','Я',0xdf],['cp1252','€',0x80]]){
 const macro='TITLE TITLE="'+letter.repeat(57)+'"';
 const expected='TITLE    \r\n         TITLE='+letter.repeat(57)+' \r\n';
 const text=winWrite(winExport(nested(macro),encoding));
 assert.equal(text,expected);
 const bytes=iceEncode(text,encoding);
 assert.equal(bytes.length,text.length);
 assert.equal(bytes.filter(b=>b===byte).length,57);
 const input={...recording,encoding,macro,before:'',observed:macro,insertLine:1};
 const audit=compareIceRecording(JSON.stringify(input));
 assert.equal(audit.matches,true);
 assert.equal(audit.legacyMacro,expected);
 assert.deepEqual(compareIceRecording(JSON.stringify(audit)),audit);
}
const invalid={...recording,encoding:'cp1251',macro:'TITLE TITLE="硅"'};
const audit=compareIceRecording(JSON.stringify(invalid));
assert.equal(audit.legacyMacro,null);
assert.match(audit.diagnostic,/recorded.mac · 1 · CP1251 · U\+7845/);
for(const encoding of ['utf8','__proto__',null,['cp866']]){
 assert.throws(()=>compareIceRecording(JSON.stringify({...invalid,encoding})),/encoding/);
}
console.log('Win386 macro archives, byte widths, source diagnostics and recording reports passed');
