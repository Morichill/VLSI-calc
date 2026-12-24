'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {profileUnitsFormat,profileUnitsForImport,checkProfileUnits,profileConverter,readProfileUnitReport,profileUnitsCSV}=require('../src/profileUnits');
const um=profileUnitsForImport('1','1'),si=profileUnitsForImport('1000000','1e-6');

if(process.argv[2]){
 console.log(JSON.stringify(readProfileUnitReport(fs.readFileSync(process.argv[2],'utf8'))));
}else{
 const convert=profileConverter(si),reference=profileConverter(um);
 const row={x:1.8e-6,y:3e24,minus:3e22,plus:3e22};
 const canonical={x:1.8,y:3e18,minus:3e16,plus:3e16};
 assert.deepEqual(convert(row),canonical);
 assert.deepEqual(reference(canonical),canonical);
 assert.throws(()=>checkProfileUnits({x:{...si.x,sourceUnit:'m^2'},y:si.y}),{message:'units.x.sourceUnit'});
 assert.throws(()=>checkProfileUnits({x:{...si.x,sourceUnit:'m^-3'},y:si.y}),{message:'units.x.sourceUnit'});
 assert.throws(()=>checkProfileUnits({x:{...si.x,sourceUnit:undefined},y:si.y}),{message:'units.x.sourceUnit'});
 assert.throws(()=>checkProfileUnits({x:{...si.x,displayUnit:undefined},y:si.y}),{message:'units.x.displayUnit'});
 assert.throws(()=>checkProfileUnits({x:{...si.x,dimension:undefined},y:si.y}),{message:'units.x.dimension'});
 assert.throws(()=>convert({...row,x:Number.MAX_VALUE}),{message:'source.x'});
 assert.throws(()=>convert({...row,minus:-1}),{message:'source.minus'});
 const report={format:profileUnitsFormat,units:si,rows:[{source:row,display:canonical,limit:'<'}]};
 assert.deepEqual(readProfileUnitReport(JSON.stringify(report)),report);
 const [header,data]=profileUnitsCSV(report).trimEnd().split('\r\n').map(s=>s.split(','));
 const csv=Object.fromEntries(header.map((key,i)=>[key,data[i]]));
 assert.equal(csv.x_source_unit,'m');
 assert.equal(csv.x_display_unit,'um');
 assert.equal(csv.y_dimension,'number-density');
 assert.equal(csv.limit,'<');
 const altered={...report,rows:[{...report.rows[0],display:{...canonical,x:18}}]};
 assert.throws(()=>readProfileUnitReport(JSON.stringify(altered)),{message:'rows.0.display.x'});
 console.log('Profile unit dimensions, required fields, normalization, CSV and JSON verification passed');
}
