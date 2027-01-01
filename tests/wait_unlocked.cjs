'use strict';
// Wait using the same API as Studio so that a secure desktop is never mistaken for a usable window.
const assert = require('node:assert/strict');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');
const {launchNative} = require('./native_desktop.cjs');
const playwright = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');

async function main() {
 const [exe, profile, cutoff] = process.argv.slice(2);
 const deadline = Date.parse(cutoff);
 assert(deadline>Date.now(),'Unlock deadline already passed');
 const app = await launchNative(path.resolve(exe),path.resolve(profile),playwright);
 try {
  await app.evaluate(({powerMonitor,powerSaveBlocker})=>{
   powerSaveBlocker.start('prevent-app-suspension');
   globalThis.sessionLocked=powerMonitor.getSystemIdleState(1)==='locked';
   powerMonitor.on('lock-screen',()=>{globalThis.sessionLocked=true});
   powerMonitor.on('unlock-screen',()=>{globalThis.sessionLocked=false});
  });
  let clear = 0;
  while (Date.now()<deadline) {
   const locked=await app.evaluate(({powerMonitor})=>
    globalThis.sessionLocked||powerMonitor.getSystemIdleState(1)==='locked');
   clear=locked?0:clear+1;
   if(clear===3){
    console.log('Windows input session ready',new Date().toISOString());
    return;
   }
   await delay(1000);
  }
  console.log('Windows session stayed locked until the retry deadline');
  process.exitCode=2;
 } finally {
  await app.close();
 }
}

main().catch(error=>{console.error(error);process.exitCode=1});
