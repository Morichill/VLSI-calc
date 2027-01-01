'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

async function main(){
 const [exe,folder]=process.argv.slice(2);
 const dir=path.resolve(folder),target=path.join(dir,'Работа 硅.vlsi');
 await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(target,'existing',{flag:'wx'});
 const app=await _electron.launch({executablePath:path.resolve(exe),
  args:['--vlsi-compact','--user-data-dir='+path.join(dir,'profile')],timeout:60000});
 try{
  const page=await app.firstWindow(),errors=[];
  page.setDefaultTimeout(40000);
  page.on('pageerror',error=>errors.push(String(error)));
  await page.waitForFunction(()=>typeof current!=='undefined'&&current&&!worker,null,{polling:150});
  await app.evaluate(({session})=>{
    session.defaultSession.on('will-download',event=>event.preventDefault());
  });
  const choose=file=>app.evaluate(({dialog},destination)=>{
    dialog.showSaveDialog=async()=>destination?{canceled:false,filePath:destination}:{canceled:true};
  },file);
  const pending=async()=>assert.deepEqual((await fs.readdir(dir)).filter(n=>n.startsWith('.vlsi-export-')),[]);
  await page.evaluate(()=>{
    automatic=false;
    files['source.ref']='Ёж 硅 😃'.repeat(88000);
    mark();
    projectDialog();
    $('projectName').value='Работа 硅';
  });
  await choose(null);
  await page.click('#writeProject');
  await page.waitForFunction(()=>!$('dialog').open||!$('writeProject').disabled);
  assert.equal(await page.evaluate(()=>changed),true,'cancel must retain unsaved edits');
  assert(await page.isVisible('#writeProject'));
  await pending();
  await choose(path.join(dir,'missing','test.vlsi'));
  await page.click('#writeProject');
  await page.waitForSelector('#projectSaveStatus[data-state=failed]');
  assert(await page.evaluate(()=>changed));
  assert.equal(await fs.readFile(target,'utf8'),'existing');
  await choose(target);
  await page.click('#writeProject');
  await page.waitForFunction(()=>!$('dialog').open&&!changed);
  await pending();
  const saved=JSON.parse(await fs.readFile(target,'utf8'));
  assert.equal(saved.name,'Работа 硅');
  assert.equal(saved.routes[0].files['source.ref'],'Ёж 硅 😃'.repeat(88000));
  assert.equal(saved.routes[0].changed,false);
  await page.evaluate(()=>{changed=true;files['extra.ref']='new';scheduleDraft()});
  await choose(null);
  await page.keyboard.press('Control+s');
  await page.waitForSelector('#projectSaveStatus[data-state=cancelled]');
  assert.equal(await page.locator('#deps').count(),0);
  assert.equal(await page.evaluate(()=>changed),true);
  await choose(target);
  await page.click('#writeProject');
  await page.waitForFunction(()=>!changed);
  assert.equal(JSON.parse(await fs.readFile(target,'utf8')).routes[0].files['extra.ref'],'new');
  await pending();
  assert.deepEqual(errors,[]);
  console.log('Desktop project save passed cancellation, failed open, UTF-8 round trip and Ctrl+S');
 }finally{await app.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
