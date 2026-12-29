'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {readExternalArchive}=require('../desktop/externalContract.cjs');
module.exports=async (page,app,dir)=>{
 const input=page.locator('#externalCalc_spec');
 const raw=await input.inputValue();
 const job=JSON.parse(raw);
 assert.equal(await page.locator('#externalResult').count(),0);
 await page.click('#sheetRun');
 await page.waitForSelector('#externalResult');
 assert.match(await page.innerText('#externalResult'),/0\.002/);
 assert.equal(await page.locator('#externalJournal tbody tr').count(),4);
 const archivePath=path.resolve(dir,'external-calc-archive.json');
 await app.evaluate(({session},target)=>{
  globalThis.externalExport=new Promise(resolve=>{
   session.defaultSession.once('will-download',(_,item)=>{
    item.setSavePath(target);
    item.once('done',(__,state)=>resolve(state));
   });
  });
 },archivePath);
 await page.click('#sheetJSON');
 const state=await app.evaluate(async()=>{
  let timer;
  try{return await Promise.race([globalThis.externalExport,new Promise(resolve=>{
   timer=setTimeout(()=>resolve('timeout'),30000);
  })])}finally{clearTimeout(timer);delete globalThis.externalExport}
 });
 assert.equal(state,'completed');
 const reference=spawnSync(process.env.PYTHON||'python',['tests/external_calc_exchange.py',archivePath],{encoding:'utf8'});
 assert.equal(reference.status,0,reference.stderr||reference.error?.message);
 const buffer=await fs.readFile(archivePath);
 const report=readExternalArchive(buffer.toString());
 assert.deepEqual(report.job,job);
 assert.deepEqual(report.output.values,[{name:'current',unit:'A',value:.002},{name:'power',unit:'W',value:.004}]);

 const changed=structuredClone(job);
 changed.solver.version='2.0.0';
 await input.fill(JSON.stringify(changed));
 assert.equal(await page.locator('#externalResult').count(),0);
 await page.click('#sheetRun');
 await page.waitForSelector('#externalFailure');
 assert.equal(await page.locator('#externalResult').count(),0);
 assert(await page.isDisabled('#sheetJSON'));
 await page.click('#meshAssemblyLab');
 await page.click('#externalCalcLab');
 await page.locator('#sheetFile').setInputFiles({name:'archive.json',mimeType:'application/json',buffer});
 await page.waitForFunction(()=>document.querySelector('#externalCalc_spec').value.includes('VLSI.external-archive/1'));
 await page.click('#sheetRun');
 await page.waitForSelector('#externalResult');
 assert.match(await page.innerText('#externalResult'),/0\.004/);
 changed.solver.version=job.solver.version;
 changed.inputs[0].value=3;
 await input.fill(JSON.stringify(changed));
 await page.click('#sheetRun');
 await page.waitForSelector('#externalResult');
 assert.match(await page.innerText('#externalResult'),/0\.003/);
};
