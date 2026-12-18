// Use Playwright's Electron driver with a temporary user data directory.
'use strict';
const { _electron }=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
  const [exe,dir]=process.argv.slice(2);
  const project=path.join(dir,'Проверка.vlsi');
  const recipe='GRID DXSI=.01 XMAX=2\nSUBSTR ELEM=B CONC=1e15 ORNT=111\nOXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=10\nPLOT';
  fs.writeFileSync(project,JSON.stringify({format:'VLSI-Studio',version:1,name:'Проверка',active:0,routes:[{name:'example.ice',source:recipe,files:{}}]}));
  const app=await _electron.launch({executablePath:exe,args:['--user-data-dir='+path.join(dir,'profile'),project],timeout:30000});
  try{
    const page=await app.firstWindow();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.waitForFunction(()=>typeof projectName!=='undefined'&&projectName==='Проверка'&&typeof current!=='undefined'&&Math.abs(current?.ox-.025771133)<1e-7,null,{timeout:20000});
    assert.equal(await page.evaluate(()=>typeof require),'undefined');
    assert(await app.evaluate(({app})=>app.isPackaged));
    await page.click('#materials');
    await page.selectOption('#matList','AlGaN.wz');
    await page.click('#matCommit');
    assert(Math.abs(await page.evaluate(()=>docs[active].materials[0].result.model.bound_C_m2)-.013)<1e-8);
    await page.click('#close');
    await page.click('#chemLab');
    await page.click('#thermoLab');
    assert(await page.isEnabled('#thSave'));
    assert((await page.innerText('#thResult')).includes('75448'));
    await page.click('#close');
    await page.click('#implants');
    await page.click('#rangesLab');
    assert(await page.isEnabled('#sheetJSON'));
    assert((await page.innerText('#sheetResult')).includes('0.2683'));
    await page.click('#pulsesLab');
    assert(await page.isEnabled('#sheetCSV'));
    await page.click('#close');
    await page.click('#profiles');
    await page.click('#diffusionLab');
    assert(await page.isEnabled('#bcExport'));
    await page.click('#close');
    await page.selectOption('#lang','zh');
    await page.selectOption('#lang','en');
    await page.selectOption('#lang','ru');
    assert.deepEqual(errors,[]);
    console.log('Packaged UI, project launch, x86 profile, sandbox and three languages passed');
  }finally{await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
