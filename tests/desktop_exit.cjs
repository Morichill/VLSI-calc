'use strict';
// BrowserWindow.close and app.quit exercise the production close handlers.
// Intercept only the operating system file chooser, not the editor's prompt.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

async function main(){
 const [exe,folder,...flags]=process.argv.slice(2);
 const dir=path.resolve(folder),target=path.join(dir,'Работа 硅.vlsi');
 await fs.mkdir(path.dirname(dir),{recursive:true});
 await fs.mkdir(dir);
 await fs.writeFile(target,'original',{flag:'wx'});
 async function session(id,check){
  const app=await _electron.launch({executablePath:path.resolve(exe),
   args:['--user-data-dir='+path.join(dir,'profile-'+id)],timeout:90000});
  const page=await app.firstWindow(),errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  // Keep the native beforeunload veto in place while the Studio sheet is open.
  page.on('dialog',dialog=>{
   if(dialog.type()!=='beforeunload')errors.push('Unexpected dialog: '+dialog.type());
   dialog.dismiss().catch(()=>{});
  });
  page.setDefaultTimeout(40000);
  try{
   await page.waitForFunction(()=>typeof current!=='undefined'&&current&&!worker);
   await page.evaluate(()=>{automatic=false});
   const win=await app.browserWindow(page);
   const request=async()=>{
    await win.evaluate(w=>{w.close()});
    await page.waitForSelector('#exitProject[open]');
   };
   const choose=file=>app.evaluate(({dialog},dest)=>{
    dialog.showSaveDialog=async()=>dest?{canceled:false,filePath:dest}:{canceled:true};
   },file);
   await check({app,page,win,request,choose});
   if(!page.isClosed())await page.waitForEvent('close',{timeout:20000});
   assert.deepEqual(errors,[]);
  }finally{
   if(!page.isClosed())await app.evaluate(({BrowserWindow})=>{
    for(const window of BrowserWindow.getAllWindows())window.destroy();
   }).catch(()=>{});
   // The main process may be waiting for Playwright's Node debugger to detach.
   await app.close();
  }
 }
 await session('clean',async({win,page})=>{
  await page.evaluate(()=>{mark();projectDialog();$('classroomProfiles').click()});
  await page.click('#classroomProfileAdd');
  const student=page.locator('[data-classroom-id="student-session"]');
  await student.click();
  assert(await page.innerText('#classroomProfileError'));
  assert.equal(await page.evaluate(()=>localStorage.getItem(classroomActiveKey)),null);
  await page.evaluate(()=>{automatic=true});
  await student.click();
  await page.waitForFunction(()=>typeof classroomProfile!=='undefined'&&classroomProfile?.id==='student-session');
  await page.waitForFunction(()=>typeof current!=='undefined'&&current&&!worker);
  assert.equal(await page.locator('#exitProject').count(),0);
  await win.evaluate(w=>{setImmediate(()=>w.close())});
 });
 await session('save',async({app,page,request,choose})=>{
  await page.evaluate(()=>{
   files['sample.dat']='硅 · Ёж'.repeat(15000);
   mark();
   addRoutes([{name:'second.ice',source:examples['new.ice'],files:{}}]);
   projectDialog();
  });
  assert.equal(await page.evaluate(()=>changed),false);
  await page.fill('#projectName','Работа 硅');
  await request();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'exitWrite');
  await request();
  assert.equal(await page.locator('#exitProject').count(),1);
  if(flags.includes('--shots'))await page.locator('#exitProject').screenshot({path:path.join(dir,'exit.png')});
  await page.keyboard.press('Escape');
  await page.waitForSelector('#exitProject',{state:'detached'});
  assert.equal(await page.inputValue('#projectName'),'Работа 硅');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'projectName');
  await request();
  await app.evaluate(({dialog})=>{
   dialog.showSaveDialog=()=>new Promise(resolve=>{globalThis.cancelExitSave=()=>resolve({canceled:true})});
  });
  await page.keyboard.press('Control+s');
  await page.waitForSelector('#exitSaveCancel:visible');
  await request();
  assert.equal(await page.locator('#exitProject').count(),1);
  await page.keyboard.press('Escape');
  assert(await page.isVisible('#exitProject'));
  await app.evaluate(()=>globalThis.cancelExitSave());
  await page.waitForSelector('#exitSaveStatus[data-state=cancelled]');
  assert.equal(await page.evaluate(()=>docs[0].changed),true);
  await choose(path.join(dir,'missing','project.vlsi'));
  await page.click('#exitWrite');
  await page.waitForSelector('#exitSaveStatus[data-state=failed]');
  assert.equal(await fs.readFile(target,'utf8'),'original');
  assert.equal(await page.evaluate(()=>docs[0].changed),true);
  await choose(target);
  await page.click('#exitWrite');
 });
 const saved=JSON.parse(await fs.readFile(target,'utf8'));
 assert.equal(saved.name,'Работа 硅');
 assert.equal(saved.active,1);
 assert.equal(saved.routes[0].files['sample.dat'],'硅 · Ёж'.repeat(15000));
 assert(saved.routes.every(route=>route.changed===false));
 assert.equal(saved.routes[1].name,'second.ice');
 await session('recording',async({app,page,choose})=>{
  await page.selectOption('#lang','en');
  await page.evaluate(()=>{
   projectDialog();
   $('projectName').value='Previous';
   $('dialog').close();
   projectName='Current';
   recStart(false);
   recording.push('GRID DXSI=.01 XMAX=1');
   recLog('ADD',1,1,20);
  });
  assert.equal(await page.evaluate(()=>changed),false);
  await app.evaluate(({app})=>{setImmediate(()=>app.quit())});
  await page.waitForSelector('#exitProject[open]');
  assert.match(await page.innerText('#exitDetails'),/Current/);
  assert.equal(await page.innerText('#exitWrite'),'Save and exit');
  await choose(path.join(dir,'unfinished.vlsi'));
  await page.click('#exitWrite');
 });
 const unfinished=JSON.parse(await fs.readFile(path.join(dir,'unfinished.vlsi'),'utf8'));
 assert.equal(unfinished.name,'Current');
 assert.equal(unfinished.routes[0].session.partial,'GRID DXSI=.01 XMAX=1');
 await session('discard',async({app,page,request,choose})=>{
  await page.selectOption('#lang','zh');
  await app.evaluate(({session})=>{
   session.defaultSession.on('will-download',event=>event.preventDefault());
  });
  await checkRouteData(page);
  await choose(target);
  await request();
  assert.equal(await page.innerText('#exitDiscard'),'不保存并退出');
  await page.click('#exitKeep');
  await page.waitForSelector('#exitProject',{state:'detached'});
  assert.equal(await page.evaluate(()=>pendingProjectChanges()),true);
  await request();
  await page.click('#exitDiscard');
 });
 assert.deepEqual(JSON.parse(await fs.readFile(target,'utf8')),saved);
 assert.deepEqual((await fs.readdir(dir)).filter(n=>n.startsWith('.vlsi-export-')),[]);
 console.log('Desktop exit passed clean close, inactive tab, nested sheet, cancellation, retry, unfinished macro and explicit discard');
}
async function checkRouteData(page){
 await page.evaluate(()=>{
  addRoutes([{name:'second.ice',source:examples['new.ice'],files:{}}]);
  recStart(false);
  recording.push('PLOT');
  recStop();
  projectDialog();
  $('closeTab').click();
 });
 assert(await page.isVisible('#closeSave'));
 await page.click('#closeCancel');
 await page.evaluate(async()=>{
  markProjectSaved();
  await attachFiles([new File(['test'],'new.ref')]);
 });
 await page.evaluate(()=>$('save').click());
 assert.equal(await page.evaluate(()=>changed),false);
 assert.equal(await page.evaluate(()=>routeChanged(active)),true);
}
main().catch(error=>{console.error(error);process.exitCode=1});
