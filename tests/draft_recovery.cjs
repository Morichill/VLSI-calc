'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {draftHeadKey,draftLegacyKey,draftRecordPrefix,draftCopies,readDraftArchive,storeDraft,clearDraftCopies}=require('../src/draftRecovery');
const example=fs.readFileSync('examples/recovery/dry-oxidation.json','utf8');

if(process.argv[2]){
 const {records}=readDraftArchive(fs.readFileSync(process.argv[2],'utf8'));
 const {project}=records[Number(process.argv[3]??0)];
 const {source,files}=project.routes[project.active];
 const plot=require('../src/engine')(source,files,()=>{},require('../src/kernel')).plots.at(-1);
 console.log(JSON.stringify({macro:files['oxidation.mac'],oxideUm:plot.ox}));
}else{
 const {records:[first,second]}=readDraftArchive(example);
 const invalid=JSON.parse(example);
 delete invalid.records[1].generation;
 assert.throws(()=>readDraftArchive(JSON.stringify(invalid)),{message:'records.1.generation'});
 const data=new Map();
 let crash=false;
 const storage={
  get length(){return data.size},
  getItem:key=>data.get(key)??null,
  key:i=>Array.from(data.keys())[i]??null,
  setItem(key,value){
   if(crash&&key===draftHeadKey){
    // At failure time the new record is durable, but the committed head is unchanged.
    assert(data.has(draftRecordPrefix+'interrupted'));
    assert.equal(draftCopies(storage).copies[0].record.project.name,first.project.name);
    throw Error('interrupted');
   }
   data.set(key,value);
  },
  removeItem:key=>data.delete(key)
 };
 storage.setItem(draftLegacyKey,JSON.stringify(second.project));
 assert.equal(draftCopies(storage).copies[0].record.savedAt,null);
 const known=storeDraft(storage,first.project,'a',first.savedAt);
 assert.deepEqual(draftCopies(storage).copies.map(c=>c.record.project.name),[first.project.name,second.project.name]);
 crash=true;
 assert.throws(()=>storeDraft(storage,second.project,'interrupted',first.savedAt,known),{message:'interrupted'});
 assert(!data.has(draftRecordPrefix+'interrupted'));
 crash=false;
 const next=storeDraft(storage,second.project,'b',second.savedAt,known);
 assert.equal(next.record.generation,2);
 assert(!data.has(draftLegacyKey));
 data.set(next.ref,'broken');
 const recovered=draftCopies(storage);
 assert.equal(recovered.damaged,true);
 assert.deepEqual(recovered.copies.map(c=>c.record.project.name),[first.project.name]);
 data.set(draftRecordPrefix+'orphan',JSON.stringify(second));
 assert.equal(draftCopies(storage).copies.length,1);
 clearDraftCopies(storage);
 assert.equal(data.size,0);
 console.log('Draft schema, legacy migration, atomic activation, fallback and discard passed');
}
