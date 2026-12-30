const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({TextDecoder,console});
for(const name of ['winTable','winReader','iceCases','iceWorkshop','watcomFloat','winWriter'])
 vm.runInContext(fs.readFileSync('src/'+name+'.js','utf8'),ctx);
for(const item of vm.runInContext('iceCases',ctx)){
 for(const v of item.variants){
  const r=ctx.iceCompare(ctx.iceBytes(v.hex),item.encoding,v);
  if(!r.match)console.log(item.id,JSON.stringify([r.error,v.error,r.diff,r.records.flat()[r.diff],v.records.flat()[r.diff]]));
  assert(r.roundtrip&&r.match);
  if(!v.error){
   const result=ctx.winRead(ctx.winWrite(r.text));
   assert(!result.errors.length);
   assert.deepEqual(result.packed,r.packed);
  }
 }
}
const legacy=ctx.winRead('GRID DXSI=1\rGRID DXSI=2\nPLOT\n');
assert.equal(legacy.records[1][0][2],1);
assert.deepEqual(ctx.winRead(ctx.winWrite('GRID DXSI=1\rGRID DXSI=2\nPLOT\n')).packed,legacy.packed);
const original='* comment\rGRID DXSI=1\nPLOT\n';
assert.equal(ctx.winCompile(original,ctx.winRead(original)),'* comment\n*GRID DXSI=1\nPLOT\n');
for(const [input,compiled] of [
 ['GRID DXSI=.01\nPLOT','GRID DXSI=.01\n'],
 ['GRID DXSI=.01\n  XMAX=1','GRID DXSI=.01\n  '],
 ['GRID DXSI=.01\nPLOT\n','GRID DXSI=.01\nPLOT\n']
]){
 const parsed=ctx.winRead(input,{legacyEOF:true});
 assert.equal(parsed.errors.length,0);
 assert.equal(ctx.winCompile(input,parsed),compiled);
 assert.deepEqual(ctx.winRead(compiled).packed,parsed.packed);
}
const trailingQuote='TITLE TITLE="tail"';
const quoteAtEOF=ctx.winRead(trailingQuote,{legacyEOF:true});
assert.equal(quoteAtEOF.errors[0].code,'TRAIL');
assert.equal(ctx.winCompile(trailingQuote,quoteAtEOF),trailingQuote);
const nulSource='\uFEFFGRID\0x DXSI\0x=.02um\0junk XMAX=2Eum\0junk\nSUBSTR ELEM="Boron\0junk" CONC=1e15\nPLOT SCREEN=TRUE\0junk';
const nulParsed=ctx.winRead(nulSource);
assert.equal(nulParsed.errors.length,0);
const normalized=ctx.winCompile(nulSource,nulParsed);
assert.equal(normalized,'GRID DXSI=.02um XMAX=2um\nSUBSTR ELEM="Boron" CONC=1e15\nPLOT SCREEN=TRUE');
assert.deepEqual(ctx.winRead(normalized).packed,nulParsed.packed);
const spacing='TITLE TITLE=thermal\x0bprofile\nPLOT PLOTFIL=thermal\u00a0run.plt';
const spaced=ctx.winRead(spacing);
assert.equal(spaced.errors.length,0);
assert.equal(ctx.winWrite(spacing),'TITLE    TITLE=thermal\x0bprofile \r\nPLOT     PLOTFIL=thermal\u00a0run.plt \r\n');
assert.equal(ctx.winCompile(spacing,spaced),'TITLE TITLE="thermal\x0bprofile"\nPLOT PLOTFIL="thermal\u00a0run.plt"');
const byteStream=s=>ctx.iceStream(new TextEncoder().encode(s),'cp1251');
assert.deepEqual(Array.from(byteStream('GRID DXSI=bad TOOLONGNAME=1').errors,e=>e.code),['LONG_KEY','REAL','TRAIL']);
const quitQuote=byteStream('TITLE TITLE=\t"unfinished');
assert.deepEqual(Array.from(quitQuote.errors,e=>e.code),['QUOTE']);
assert.equal(quitQuote.errors[0].argumentColumn,17);
assert.equal(quitQuote.records.length,0);
const hidden=byteStream('* hidden\rGRID DXSI=1\rPLOT SCREEN=TRUE\r\n');
assert.equal(hidden.records.length,0);
assert.equal(ctx.iceEditableText(hidden),'* hidden\n*GRID DXSI=1\n*PLOT SCREEN=TRUE\n');
assert.deepEqual(Array.from(hidden.parts,p=>p.line),[1,1,1]);
const emptyArg=byteStream('GRID DXSI=bad\r\nXMAX=');
assert.deepEqual(Array.from(emptyArg.errors,e=>e.code),['ASSIGN']);
assert.equal(emptyArg.errors[0].physical,2);
assert.equal(emptyArg.records.length,0);
const western=Uint8Array.from(Buffer.from('TITLE TITLE="\xc9talon \x96 s\xe9rie \xb5"\r\nDATA MODE="Save: Internal status file" FILE="mesur\xe9 \x801.sta"\r\n','latin1'));
const decoded=ctx.iceStream(western,'cp1252');
assert.equal(decoded.errors.length,0);
assert.equal(decoded.records[0][1][1],'"Étalon – série µ"');
assert.equal(decoded.records[1].at(-1)[1],'"mesuré €1.sta"');
assert.equal(decoded.parts[1].start,western.indexOf(10)+1);
assert.deepEqual(ctx.winRead(ctx.winWrite(decoded.text)).packed,decoded.packed);
assert.deepEqual(Buffer.from(ctx.iceEncode(decoded.text,'cp1252')),Buffer.from(western));
assert.deepEqual(Buffer.from(ctx.iceEncode('Яё','cp1251')),Buffer.from([0xdf,0xb8]));
assert.deepEqual(Buffer.from(ctx.iceEncode('Яё','cp866')),Buffer.from([0x9f,0xf1]));
assert.throws(()=>ctx.iceEncode('硅','cp1251'),{message:'U+7845'});
assert.equal(ctx.decodeIceFile(new Uint8Array([0xdf,0x20,0xb8])),'Я ё');
assert.equal(ctx.decodeIceFile(new Uint8Array([0xdf,0xb8]),'cp1251'),'Яё');
assert.equal(ctx.decodeIceFile(new Uint8Array([0x9f,0xf1]),'cp866'),'Яё');
assert.equal(ctx.decodeIceFile(new Uint8Array([0xc9,0x80]),'cp1252'),'É€');
assert.equal(ctx.decodeIceFile(Buffer.from('\uFEFFОбразец 硅')),'Образец 硅');
assert.equal(ctx.decodeIceFile(new Uint8Array([0xdf]),'utf8'),'�');
const continuation='TITLE TITLE="ok"\r\n* note\rGRID DXSI=bad\rTITLE TITLE="hidden"\r\nPLOT SCREEN=TRUE\r\n';
const normalizedClip=ctx.normalizeIceContinuation(continuation);
assert.equal(normalizedClip,'TITLE TITLE="ok"\r\n* note\n*GRID DXSI=bad\n*TITLE TITLE="hidden"\r\nPLOT SCREEN=TRUE\r\n');
const expectedContinuation=ctx.winRead(continuation,{legacyEOF:true});
assert.equal(expectedContinuation.errors.length,0);
assert.deepEqual(ctx.winRead(normalizedClip).packed,expectedContinuation.packed);
assert.equal(ctx.normalizeIceContinuation('* a\r\n* b\r\n'),'* a\r\n* b\r\n');
assert.equal(ctx.normalizeIceContinuation('* a\r'),'* a\n');
const implied='GRID "note" DXSI=.01um XMAX=2um\nTITLE TITLE "old lot"\nPLOT';
const impliedRead=ctx.winRead(implied);
assert.equal(impliedRead.errors.length,0);
assert.equal(ctx.winCompile(implied,impliedRead),'GRID  DXSI=.01um XMAX=2um\nTITLE TITLE ="old lot"\nPLOT');
assert.deepEqual(ctx.winRead(ctx.winWrite(implied)).packed,impliedRead.packed);
assert.deepEqual(Array.from(ctx.winRead('GRID\n"UNKNOWN"\r\n',{legacyEOF:true}).errors,e=>e.code),['LONG_KEY']);
const packedOption='XMODEL A0=.1um MODEL="Power-law oxidation" MODE="Dry oxidation"';
const packedOptionWrite=ctx.winWrite(packedOption);
assert.equal(packedOptionWrite,'XMODEL   MODEL="Power-law oxidation" MODE="Dry oxidation" A0=0.1um \r\n');
assert.deepEqual(ctx.winRead(packedOptionWrite).packed,ctx.winRead(packedOption).packed);
console.log('1501–1700 · 40 Win386 streams matched');
