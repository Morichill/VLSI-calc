'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout: delay}=require('node:timers/promises');

async function launchNative(exe,profile,playwright,flags=['--vlsi-compact']){
 const child=spawn(exe,[...flags,'--user-data-dir='+profile,
  '--inspect=127.0.0.1:0','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0'],
  {stdio:['ignore','ignore','pipe'],windowsHide:true});
 let log='',socket,browser;
 child.stderr.setEncoding('utf8');
 child.stderr.on('data',chunk=>{log=(log+chunk).slice(-16000)});
 const exited=once(child,'exit');
 try{
  const until=performance.now()+30000;
  let main,renderer;
  while(!main||!renderer){
   assert(child.exitCode===null&&performance.now()<until,`Native desktop launch failed: ${log}`);
   main=log.match(/Debugger listening on (ws:\/\/127\.0\.0\.1:[^\s]+)/)?.[1];
   renderer=log.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:[^\s]+)/)?.[1];
   if(!main||!renderer)await delay(100);
  }
  socket=new WebSocket(main);
  await new Promise((resolve,reject)=>{
   socket.addEventListener('open',resolve,{once:true});
   socket.addEventListener('error',()=>reject(Error('Main-process inspector connection failed')),{once:true});
  });
  let serial=0;
  const pending=new Map();
  socket.addEventListener('message',({data})=>{
   const reply=JSON.parse(data);
   const finish=pending.get(reply.id);
   if(finish){pending.delete(reply.id);finish(reply)}
  });
  const evaluate=async (fn,arg)=>{
   assert.equal(socket.readyState,WebSocket.OPEN,'Main-process inspector disconnected');
   const id=++serial;
   const response=new Promise(resolve=>{
    pending.set(id,resolve);
    socket.send(JSON.stringify({id,method:'Runtime.evaluate',params:{
     expression:`(${fn})(process.mainModule.require('electron'),${JSON.stringify(arg)})`,
     returnByValue:true,awaitPromise:true
    }}));
   });
   let timer;
   try{
    const reply=await Promise.race([response,new Promise((_,reject)=>{
     timer=setTimeout(()=>reject(Error('Main-process inspector timed out')),35000);
    })]);
    if(reply.error)throw Error(reply.error.message);
    const {result,exceptionDetails}=reply.result;
    if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text);
    return result.value;
   }finally{clearTimeout(timer);pending.delete(id)}
  };
  browser=await playwright.chromium.connectOverCDP(renderer,{noDefaults:true});
  return {
   evaluate,
   process:()=>child,
   async firstWindow(){
    const context=browser.contexts()[0];
    return context.pages()[0]||await context.waitForEvent('page',{timeout:30000});
   },
   async close(){
    if(socket.readyState===WebSocket.OPEN)await Promise.race([
     evaluate(({app})=>{setImmediate(()=>app.quit())}).catch(()=>{}),delay(2000)
    ]);
    socket.close();
    await browser.close().catch(()=>{});
    await Promise.race([exited,delay(2000)]);
    if(child.exitCode===null&&child.signalCode===null)child.kill();
   }
  };
 }catch(error){
  socket?.close();await browser?.close().catch(()=>{});
  if(child.exitCode===null&&child.signalCode===null)child.kill();
  throw error;
 }
}

module.exports={launchNative};
