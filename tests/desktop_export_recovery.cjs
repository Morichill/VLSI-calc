'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

(async()=>{
 const [exe,runDirectory,source]=process.argv.slice(2);
 const dir=path.resolve(runDirectory);
 await fs.mkdir(dir,{recursive:true});
 const target=path.join(dir,'profile.csv');
 await fs.writeFile(target,'existing export');
 const args=['--vlsi-compact','--user-data-dir='+path.join(dir,'settings')];
 if(source)args.push(path.resolve(source));
 const app=await _electron.launch({executablePath:path.resolve(exe),args,timeout:60000});
 const pendingFiles=async()=>(await fs.readdir(dir)).filter(name=>name.startsWith('.vlsi-export-'));
 try{
  await app.evaluate(({dialog},file)=>{
   dialog.showSaveDialog=async()=>({canceled:false,filePath:file});
  },target);
  const page=await app.firstWindow();
  await page.waitForLoadState('load');
  const begin=()=>page.evaluate(()=>studioDesktop.beginTabularExport('profile.csv','csv'));
  const append=id=>page.evaluate(token=>studioDesktop.appendTabularExport(token,new Uint8Array([65])),id);
  const first=await begin();
  assert.ok(first.id,JSON.stringify(first));
  assert.deepEqual(await append(first.id),{bytes:1});
  assert.deepEqual(await begin(),{error:'export.busy'});
  assert.equal((await pendingFiles()).length,1);
  await page.reload();
  const second=await begin();
  assert.ok(second.id,JSON.stringify(second));
  assert.notEqual(first.id,second.id);
  assert.deepEqual(await append(first.id),{error:'export.unavailable'});
  assert.equal(await fs.readFile(target,'utf8'),'existing export');
  assert.deepEqual(await append(second.id),{bytes:1});
  assert.deepEqual(await page.evaluate(token=>studioDesktop.finishTabularExport(token),second.id),{bytes:1});
  assert.equal(await fs.readFile(target,'utf8'),'A');
  const third=await begin();
  assert.deepEqual(await append(third.id),{bytes:1});
 }finally{await app.close()}
 assert.deepEqual(await pendingFiles(),[]);
 assert.equal(await fs.readFile(target,'utf8'),'A');
 console.log('Desktop export recovered after reload, rejected a stale token and discarded unfinished work on quit');
})().catch(error=>{console.error(error);process.exitCode=1});
