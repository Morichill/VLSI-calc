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
console.log('1501–1700 · 40 Win386 streams matched');
