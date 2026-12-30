'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const {checkOfflineCourse}=require('../src/offlineCourse');
const spec=JSON.parse(fs.readFileSync('examples/training/offline-course.json','utf8'));
const check=x=>checkOfflineCourse(JSON.stringify(x));

(async()=>{
 const good=await check(spec);
 assert.equal(good.ready,3);
 assert.deepEqual(good.rows.map(r=>r.id),['route','variants','grading']);
 assert.deepEqual(await check(good.archive),good);
 for(const [i,entry] of good.archive.works.entries()){
  assert.equal(entry.text,spec.works[i].text);
  assert.equal(entry.sha256,createHash('sha256').update(entry.text).digest('hex'));
 }
 const missing=structuredClone(spec);
 delete missing.works[0].text;
 await assert.rejects(check(missing),/works\[0\]\.text/);
 const badURL=structuredClone(spec);
 badURL.links[0].url='javascript:alert(1)';
 await assert.rejects(check(badURL),/links\[0\]\.url/);
 const tampered=structuredClone(good.archive);
 tampered.works[1].text+=' ';
 const blocked=await check(tampered);
 assert.equal(blocked.ready,2);
 assert.equal(blocked.rows[1].error,'checksum');
 const invalid=structuredClone(spec);
 invalid.works[1].text='{}';
 assert.equal((await check(invalid)).rows[1].error,'format');
 const signal=AbortSignal.abort();
 await assert.rejects(checkOfflineCourse(JSON.stringify(spec),signal),{name:'AbortError'});
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(good.archive));
 console.log('Offline course manifest, digests, corruption and cancellation passed');
})().catch(error=>{console.error(error);process.exitCode=1});
