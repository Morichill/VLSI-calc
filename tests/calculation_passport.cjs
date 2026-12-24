'use strict';
const assert=require('node:assert/strict');
const {makeCalculationPassport,passportCanonical,readCalculationPassport,passportDifferences}=require('../src/calculationPassport');

(async()=>{
 const build={version:'0.74.4',engineSHA256:'a'.repeat(64)};
 const input={source:'OXIDIZE TEMP=1050',files:{'B.ref':'B','A.ref':'A'},compact:true,strict:false,watch:null};
 const params={'1:TEMP':{value:1050,unit:'oC'},'1:TIME':{value:10,unit:'min'}};
 const a=await makeCalculationPassport(build,input,params);
 const reversed=await makeCalculationPassport(build,{...input,files:{'A.ref':'A','B.ref':'B'}},
  {'1:TIME':{unit:'min',value:10},'1:TEMP':{unit:'oC',value:1050}});
 assert.equal(a.id,reversed.id);
 const b=await makeCalculationPassport(build,{...input,source:'OXIDIZE TEMP=1000'},
  {...params,'1:TEMP':{value:1000,unit:'oC'}});
 assert.notEqual(a.id,b.id);
 assert.deepEqual(passportDifferences(a,b).map(row=>row[0]),['sourceSHA256','parameters.1:TEMP']);
 assert.deepEqual(await readCalculationPassport(passportCanonical(a)),JSON.parse(passportCanonical(a)));
 const {application,...missing}=a;
 await assert.rejects(readCalculationPassport(JSON.stringify(missing)),{message:'application'});
 await assert.rejects(readCalculationPassport(JSON.stringify({...a,sourceSHA256:'b'.repeat(64)})),{message:'id'});
 console.log('Passport schema, ordering, temperature sensitivity and digest verified');
})().catch(error=>{console.error(error);process.exitCode=1});
