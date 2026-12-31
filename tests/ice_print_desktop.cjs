'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

(async()=>{
 const [exe,profile,path]=process.argv.slice(2);
 const app=await _electron.launch({executablePath:exe,args:['--vlsi-compact','--user-data-dir='+profile],timeout:60000});
 try{
  const page=await app.firstWindow();
  await page.locator('#canvas svg').waitFor({timeout:30000});
  await app.evaluate(({dialog},target)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:target})},path);
  await page.selectOption('#lang','en');
  await page.click('#course');
  await page.click('#icePrintAuditLab');
  await page.click('#saveIcePrintPDF');
  await page.getByText('PDF saved',{exact:true}).waitFor();
  const raw=await fs.readFile(path);
  assert(raw.length>1024&&raw.subarray(0,5).toString()==='%PDF-');
  assert.equal((raw.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,4);
  await page.selectOption('#icePrintMode','modern');
  assert.equal(await page.locator('#icePrintSummary').getAttribute('data-pages'),'4');
  await page.click('#saveIcePrintPDF');
  await page.getByText('PDF saved',{exact:true}).waitFor();
  const modern=await fs.readFile(path);
  assert.notDeepEqual(modern,raw);
  const empty=await page.locator('#icePrintAudit_spec').inputValue();
  await page.fill('#icePrintAudit_spec',JSON.stringify({...JSON.parse(empty),range:null}));
  await page.click('#sheetRun');
  assert(await page.locator('#saveIcePrintPDF').isDisabled());
  assert.deepEqual(await fs.readFile(path),modern);
  console.log('Desktop printed four physical PDF pages; an empty queue preserved the export.');
 }finally{await app.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
