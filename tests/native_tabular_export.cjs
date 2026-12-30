'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

(async()=>{
 const [exe,runDirectory]=process.argv.slice(2);
 const dir=path.resolve(runDirectory);
 await fs.mkdir(dir,{recursive:true});
 const target=path.join(dir,'profile.csv');
 await fs.writeFile(target,'existing export');
 const app=await _electron.launch({executablePath:path.resolve(exe),
  args:['--vlsi-compact','--user-data-dir='+path.join(dir,'settings')],timeout:60000});
 try{
  await app.evaluate(({dialog},file)=>{
   dialog.showSaveDialog=async()=>({canceled:false,filePath:file});
  },target);
  const page=await app.firstWindow();
  page.setDefaultTimeout(25000);
  await page.locator('#canvas svg').waitFor();
  await page.click('#course');
  await page.click('#tabularExportLab');
  await page.click('#tabularExportSave');
  await page.waitForFunction(()=>document.querySelector('#tabularExportStatus')?.dataset.state==='saved');
  const saved=await fs.readFile(target,'utf8');
  const [header,...rows]=saved.split('\r\n');
  assert.equal(header,'depth_um,concentration_cm-3');
  assert.equal(rows.length,1024);
  assert.equal(rows[0],'0,1000000000000000');

  const controls=await page.locator('#tabularExport_spec').inputValue();
  const longer=JSON.parse(controls);longer.measurement.points=90000;
  await page.fill('#tabularExport_spec',JSON.stringify(longer));
  await page.click('#sheetRun');
  await page.click('#tabularExportSave');
  await page.waitForFunction(()=>{
   const state=document.querySelector('#tabularExportStatus')?.dataset;
   return state?.state==='saving'&&Number(state.rows)>0;
  });
  await page.click('#tabularExportCancel');
  await page.waitForFunction(()=>document.querySelector('#tabularExportStatus')?.dataset.state==='cancelled');
  assert.equal(await fs.readFile(target,'utf8'),saved);
  assert(!(await fs.readdir(dir)).some(name=>name.startsWith('.vlsi-export-')));
  console.log('Native tabular writer committed atomically and preserved its previous CSV on cancellation');
 }finally{await app.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
