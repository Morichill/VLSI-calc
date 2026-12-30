'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveSingleEvents}=require('../src/singleEvents');
const demo=require('../examples/exchange/single-events.json');
const solve=input=>solveSingleEvents(JSON.stringify(input));
const report=solve(demo);
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-12*Math.max(1,Math.abs(expected)),[actual,expected].toString());
assert.equal(report.status,'partial');
assert.equal(report.beamFlux,520);
assert.equal(report.coveredFlux,380);
assert.equal(report.excludedFlux,140);
close(report.coverageFraction,380/520);
close(report.projection.projectedCm2,1.2e-5);
close(report.projection.meanChordUm,4);
close(report.estimate.ratePerS,.001035);
close(report.estimate.stdPerS,.00009888265773127258);
assert(report.estimate.variance.crossSection>0&&report.estimate.variance.flux>0&&report.estimate.variance.product>0);
assert(report.estimate.stdPerS**2>report.rows.reduce((sum,row)=>sum+row.stdPerS**2,0));
for(const [i,rate] of [75e-6,720e-6,240e-6].entries())close(report.rows[i].ratePerS,rate);
assert.deepEqual(solve(report),report);

function changed(change){
 const d=structuredClone(demo);
 change(d);
 return solve(d);
}

const zero=changed(d=>{
 for(const b of d.spectrum.bands){b.fluxDensity=0;b.fluxStd=0}
});
assert.equal(zero.status,'ok');
assert.equal(zero.estimate.ratePerS,0);
assert.equal(zero.estimate.stdPerS,0);
assert.equal(zero.coverageFraction,null);
assert(zero.rows.every(row=>row.ratePerS===0&&row.stdPerS===0));
const scale=changed(d=>{
 for(const b of d.spectrum.bands){b.fluxDensity*=2;b.fluxStd*=2}
});
close(scale.estimate.ratePerS,2*report.estimate.ratePerS);
close(scale.estimate.stdPerS,2*report.estimate.stdPerS);
const outside=changed(d=>{d.crossSection.verifiedLET=[55,60]});
assert.equal(outside.status,'outside');
assert.equal(outside.estimate,null);
assert.equal(outside.excludedFlux,520);
const all=changed(d=>{d.crossSection.verifiedLET=[0,50]});
assert.equal(all.status,'ok');
assert.equal(all.excludedFlux,0);
assert(all.estimate.ratePerS>report.estimate.ratePerS);
const oblique=changed(d=>{d.geometry.anglesDeg=[0,0,0];d.geometry.beam=[.6,0,.8]});
close(oblique.projection.projectedCm2,1032e-8);
close(oblique.projection.meanChordUm,4800/1032);
close(oblique.estimate.ratePerS,report.estimate.ratePerS);
const rotated=changed(d=>{d.geometry.anglesDeg=[0,90,0];d.geometry.beam=[8,0,0]});
close(rotated.projection.projectedCm2,1.2e-5);
close(rotated.projection.meanChordUm,4);
const independent=changed(d=>{for(const p of d.crossSection.points)p.areaStdCm2=0});
assert.equal(independent.estimate.variance.crossSection,0);
assert.equal(independent.estimate.variance.product,0);
close(independent.estimate.stdPerS**2,independent.rows.reduce((sum,b)=>sum+b.stdPerS**2,0));
for(const [field,change] of [
 ['spectrum.source.revision',d=>delete d.spectrum.source.revision],
 ['geometry.sizeUm',d=>delete d.geometry.sizeUm],
 ['geometry.beam',d=>{d.geometry.beam=[0,0,0]}],
 ['geometry.anglesDeg',d=>delete d.geometry.anglesDeg],
 ['crossSection.source.id',d=>delete d.crossSection.source.id],
 ['crossSection.geometryId',d=>{d.crossSection.geometryId='other'}],
 ['crossSection.verifiedLET[1]',d=>{d.crossSection.verifiedLET[1]=80}],
 ['crossSection.points[1].areaCm2',d=>{d.crossSection.points[1].areaCm2=.01}],
 ['crossSection.points[1].areaStdCm2',d=>delete d.crossSection.points[1].areaStdCm2],
 ['spectrum.bands[1].lowLET',d=>{d.spectrum.bands[1].lowLET=9}],
 ['spectrum.bands[0].fluxDensity',d=>{d.spectrum.bands[0].fluxDensity=-.1}],
 ['spectrum.bands[0].fluxStd',d=>delete d.spectrum.bands[0].fluxStd]
]){
 assert.throws(()=>changed(change),{name:'RangeError',message:field});
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report));
console.log('SEE geometry, verified LET coverage, zero flux, covariance and data validation passed');
