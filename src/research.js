'use strict';
strings.research='Эксперимент|Experiment|实验';
const researchSheets=Object.create(null);
function researchLab(sheet){researchSheets[sheet.name+'Lab']={...sheet,research:true}}
function researchMenu(target){labMenu(target,researchSheets)}
$('research').onclick=()=>labSheet(researchSheets.measureImportLab);
function rsTable(rows,limit=20){
 if(!rows.length)return '';
 const cell=v=>esc(String(v==null?'—':typeof v==='number'?labNumber(v):v));
 return '<div style="overflow:auto;max-height:260px"><table style="white-space:nowrap;text-align:right;border-spacing:12px 3px"><thead><tr><th>'+Object.keys(rows[0]).map(cell).join('</th><th>')+'</th></tr></thead><tbody>'+
 rows.slice(0,limit).map(row=>'<tr><td>'+Object.values(row).map(cell).join('</td><td>')+'</td></tr>').join('')+'</tbody></table></div>';
}
const rsSeed=['seed','Зерно|Seed|种子',123,1,4294967295];
function rsRandom(seed,skip=0){
 labCheck(Number.isInteger(seed));
 const multiplier=1664525,increment=1013904223;
 // Compose powers of the affine transition modulo 2^32 to seek without replaying draws.
 for(let scale=multiplier,offset=increment;skip;skip=Math.floor(skip/2)){
  if(skip%2)seed=(Math.imul(seed,scale)+offset)>>>0;
  offset=(Math.imul(offset,scale)+offset)>>>0;
  scale=Math.imul(scale,scale)>>>0;
 }
 return ()=>((seed=(Math.imul(seed,multiplier)+increment)>>>0)+.5)/4294967296;
}
function rsShuffle(a,rng){
 for(let i=a.length-1;i>0;i--){const j=Math.floor((i+1)*rng());[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
const rsNormal=rng=>Math.sqrt(-2*Math.log(rng()))*Math.cos(2*Math.PI*rng());
function rsQuantile(a,p){
 const f=p*(a.length-1),i=Math.floor(f);
 return a[i]+(f-i)*(a[Math.ceil(f)]-a[i]);
}
function rsButton(id,label,action){
 const b=document.createElement('button');b.id=id;b.textContent=labText(label);b.onclick=action;
 $('sheetRun').parentNode.append(b);return b;
}
