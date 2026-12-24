'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {readProjectTemplate,materializeProjectTemplate,updateProjectTemplate,templateValues}=require('../src/projectTemplate');
const source=readProjectTemplate(require('../examples/templates/dry-oxidation.json'));
const next=readProjectTemplate(require('../examples/templates/dry-oxidation-r2.json'));

function verifyReference(doc){
 const route=materializeProjectTemplate(doc,doc.sample.values);
 const plot=require('../src/engine')(route.source,route.files,()=>{},require('../src/kernel')).plots.at(-1);
 assert(Math.abs(plot.ox-doc.sample.oxideUm)<=doc.sample.toleranceUm);
 return plot.ox;
}

if(process.argv[2]){
 const exported=readProjectTemplate(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
 const route=materializeProjectTemplate(exported);
 console.log(JSON.stringify({reference:verifyReference(exported),model:exported.model,
  unit:exported.fields[0].unit,temperature:templateValues(exported).values.temperature,macro:route.files['oxidation.mac']}));
}else{
 assert.throws(()=>materializeProjectTemplate(source),{message:'values.temperature'});
 assert.throws(()=>readProjectTemplate({...source,source:undefined}),{message:'source'});
 assert.throws(()=>readProjectTemplate({...source,model:'ICECREM/5.0'}),{message:'model'});
 assert.throws(()=>readProjectTemplate({...source,files:{'../oxidation.mac':'x'}}),{message:'files.../oxidation.mac'});
 assert.throws(()=>readProjectTemplate({...source,files:{...source.files,'run.exe':'x'}}),{message:'files.run.exe'});
 assert.throws(()=>materializeProjectTemplate({...source,source:source.source.replace('oxidation.mac','missing.mac')},
  source.sample.values),{message:'files.missing.mac'});
 assert.throws(()=>materializeProjectTemplate(source,{temperature:1101}),{message:'values.temperature'});
 const overrides={...source,values:{temperature:1000}};
 const revised=updateProjectTemplate(overrides,next);
 assert.equal(revised.revision,2);
 assert.deepEqual(revised.values,{temperature:1000});
 assert.match(materializeProjectTemplate(revised).files['oxidation.mac'],/TEMP=1000 TIME=12/);
 assert.throws(()=>updateProjectTemplate(overrides,source),{message:'revision'});
 const otherUnits={...next,fields:next.fields.map(f=>({...f,unit:'K'}))};
 assert.throws(()=>updateProjectTemplate(overrides,otherUnits),{message:'values.temperature'});
 assert(verifyReference(next)>verifyReference(source));
 console.log('Project templates: validation, model and revision checks, numerical references and preserved overrides passed');
}
