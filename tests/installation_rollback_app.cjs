'use strict';
const assert=require('node:assert/strict');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

(async()=>{
 const [exe,profile,version]=process.argv.slice(2);
 const app=await _electron.launch({executablePath:exe,args:['--vlsi-compact','--user-data-dir='+profile],timeout:60000});
 try{
  assert.equal(await app.evaluate(({app})=>app.getVersion()),version);
  const page=await app.firstWindow();
  await page.locator('#canvas svg').waitFor({timeout:30000});
 }finally{await app.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
