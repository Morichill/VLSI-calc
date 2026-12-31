'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');
const {planIceLibrary}=require('../src/iceLibrary');
const {verifyIceAcceptance}=require('../src/iceAcceptance');
const {verifyIceCorpus}=require('../src/iceCorpus');
const fixture='../examples/training/';
const cases={
 library:[planIceLibrary,require(fixture+'ice-library.json'),'incoming'],
 acceptance:[verifyIceAcceptance,require(fixture+'ice-acceptance.json'),'original'],
 corpus:[verifyIceCorpus,require(fixture+'ice-corpus.json'),'entries']
};
const run=(fn,value)=>fn(JSON.stringify(value));
const digest=text=>createHash('sha256').update(text).digest('hex');
const evidence=(id,facts)=>{
 const content=JSON.stringify(facts);return {id,content,sha256:digest(content)};
};

async function main(){
 const reports={};
 for(const [name,[fn,example,field]] of Object.entries(cases)){
  const result=await run(fn,example);
  assert.deepEqual(await run(fn,result),result);
  await assert.rejects(run(fn,{...example,[field]:undefined}),new RegExp(field));
  reports[name]=result;
 }
 const library=reports.library;
 assert.equal(library.ready,false);
 assert.equal(library.conflicts[0].action,'review');
 assert.deepEqual(library.links,[{recipe:'recipes/profile.ice',reference:'profiles/check.ref',line:1,reason:'missing'}]);
 assert(!library.install.some(f=>f.path.toLowerCase()==='recipes/dry.ice'));
 const incoming=[...library.conditions.incoming,{path:'profiles/check.ref',kind:'profiles',content:'0.1 1e15'}];
 const choices={'recipes/dry.ice':{action:'keep-both',rename:'recipes/dry-v2.ice'}};
 const safe=await run(planIceLibrary,{...library.conditions,incoming,choices});
 assert.equal(safe.ready,true);
 assert.equal(safe.transfers[0].destination,'recipes/dry-v2.ice');
 assert.equal(safe.transfers[0].sourceSHA256,digest(incoming[0].content));
 assert.deepEqual(safe.undo.at(-1),{action:'remove',path:'recipes/dry-v2.ice',sha256:safe.transfers[0].sourceSHA256});
 const replacement=await run(planIceLibrary,{...library.conditions,incoming,
  choices:{'recipes/dry.ice':{action:'replace'}}});
 assert.equal(replacement.undo.at(-1).action,'restore');
 assert.equal(replacement.undo.at(-1).sha256,digest(library.conditions.installed[0].content));
 for(const path of ['../test.ice','C:/test.ice','//server/test.ice','recipes/COM1.txt','file.ice:stream','recipe.ice.']){
  await assert.rejects(run(planIceLibrary,{...library.conditions,incoming:[{...incoming[0],path}]}),/path/);
 }
 await assert.rejects(run(planIceLibrary,{...library.conditions,incoming:[{...incoming[0],content:'other'}]}),/sha256/);

 const accept=reports.acceptance;
 assert.deepEqual(accept.counts,{passed:3,failed:0,missing:1,invalid:0});
 assert.equal(accept.rows.find(row=>row.kind==='hardware').status,'missing');
 const base=accept.conditions;
 const printer=base.requirements.at(-1);
 const facts={format:'VLSI.ice-evidence/1',scenario:printer.scenario,platform:printer.platform,
  reference:printer.reference,kind:'hardware',checks:{margin:true}};
 const synthetic=evidence(printer.id,{...facts,method:'emulated',measurementId:'mock',instrument:'fixture'});
 const invalid=await run(verifyIceAcceptance,{...base,evidence:[...base.evidence,synthetic]});
 assert.equal(invalid.rows.at(-1).status,'invalid');
 assert.equal(invalid.accepted,false);
 const replaced=structuredClone(base.evidence);
 replaced[0].content+=' ';
 const tamper=await run(verifyIceAcceptance,{...base,evidence:replaced});
 assert.equal(tamper.rows[0].status,'invalid');
 assert.deepEqual(tamper.rows[0].deviations,['checksum']);

 const corpus=reports.corpus;
 assert.deepEqual(corpus.rows.map(r=>r.status),['included','included','missing-original']);
 const rows=structuredClone(corpus.conditions.entries);
 rows[0].content=rows[0].content.replace('.01um','.02um');
 const corrupted=await run(verifyIceCorpus,{...corpus.conditions,entries:rows});
 assert.equal(corrupted.rows[0].status,'checksum');
 assert.equal(corrupted.bundle.verified.length,1);
 rows[0].sha256=digest(rows[0].content);
 rows[0].expected=['PLOT'];
 const mismatched=await run(verifyIceCorpus,{...corpus.conditions,entries:rows});
 assert.equal(mismatched.rows[0].status,'reference-mismatch');
 rows[2].content='PRIVATE_BINARY';
 rows[2].sha256=digest(rows[2].content);
 const privateFile=await run(verifyIceCorpus,{...corpus.conditions,entries:rows});
 assert.equal(privateFile.rows[2].status,'permission-unconfirmed');
 assert(!JSON.stringify(privateFile).includes('PRIVATE_BINARY'));
 assert.deepEqual(await run(verifyIceCorpus,privateFile),privateFile);
 if(process.argv[2])await fs.writeFile(process.argv[2],JSON.stringify(reports));
 console.log('Library read-only migration, acceptance evidence and distributable corpus passed');
}
main().catch(error=>{console.error(error);process.exitCode=1});
