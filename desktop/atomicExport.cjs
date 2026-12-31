'use strict';

const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const chunkLimit=1024*1024;
const fileLimit=256*1024*1024;

async function openAtomicExport(destination,limit=fileLimit){
 if(!Number.isSafeInteger(limit)||limit<1||limit>fileLimit)throw new RangeError('export.size');
 const temporary=path.join(path.dirname(destination),'.vlsi-export-'+randomUUID()+'.tmp');
 let handle=await fs.open(temporary,'wx',0o600);
 let state='open',bytes=0,pending=null,clearing;
 const clear=()=>clearing??=(async()=>{
  try{if(handle)await handle.close()}
  finally{
   handle=null;
   await fs.unlink(temporary).catch(error=>{if(error.code!=='ENOENT')throw error});
  }
 })();
 async function perform(action){
  if(state!=='open'||pending)throw new RangeError('export.busy');
  const current=pending=action();
  try{return await current}
  finally{if(pending===current)pending=null}
 }
 return {
  async append(chunk){
   if(!(chunk instanceof Uint8Array)||!chunk.byteLength||chunk.byteLength>chunkLimit)throw new RangeError('export.chunk');
   return perform(async()=>{
    if(bytes+chunk.byteLength>limit)throw new RangeError('export.size');
    await handle.writeFile(chunk);
    if(state==='aborted')throw new RangeError('export.cancelled');
    bytes+=chunk.byteLength;
    return bytes;
   });
  },
  async finish(){
   return perform(async()=>{
    state='finishing';
    try{
     await handle.sync();await handle.close();handle=null;
     if(state==='aborted')throw new RangeError('export.cancelled');
     state='renaming';
     await fs.rename(temporary,destination);
     state='committed';
     return bytes;
    }catch(error){state='failed';await clear();throw error}
   });
  },
  async abort(){
   if(state==='renaming'){await pending?.catch(()=>{});return false}
   if(state==='committed')return false;
   state='aborted';
   if(pending)await pending.catch(()=>{});
   await clear();
   return true;
  }
 };
}

module.exports={openAtomicExport,chunkLimit,fileLimit};
