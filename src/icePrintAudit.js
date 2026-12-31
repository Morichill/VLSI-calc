'use strict';

const icePrintInputLimit=480000;
const icePrintReportLimit=8000000;

function compareIcePrint(raw){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check,number}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const api=typeof module==='undefined'?{pages:winPages,layout:winLayout,queue:winQueue,trace:winJobTrace}:(()=>{
  const module=require('./winPrint');return {pages:module,layout:module.layout,queue:module.queue,trace:module.trace};
 })();
 const p=read(raw,'print',icePrintReportLimit);
 check(new TextEncoder().encode(JSON.stringify(p)).length<=icePrintInputLimit,'size');
 check(p.source==='ICECREM 4.3 PrintPrint_','source');
 check(typeof p.text==='string'&&p.text.length<=24000,'text');
 const {size,dir}=p.settings??{};
 check(p.settings,'settings');
 check(['A4','A3','Letter','Tractor'].includes(size),'settings.size');
 check(['portrait','landscape'].includes(dir),'settings.dir');
 const margin=number(p.settings.margin,0,30,'settings.margin'),font=number(p.settings.font,6,30,'settings.font');
 const {dpi,rows,copies}=p;
 for(const [name,v,low,high] of [['dpi',dpi,96,1200],['rows',rows,3,200],['copies',copies,1,99]])
  check(Number.isInteger(v)&&v>=low&&v<=high,name);
 check(typeof p.wrap==='boolean','wrap');
 check(p.range===null||p.range&&Number.isInteger(p.range.first)&&Number.isInteger(p.range.last),'range');
 const settings={size,dir,margin,font}, layout=api.layout(settings,rows,dpi);
 const original=api.pages(p.text,layout.stepDots*rows,layout.stepDots,0,p.wrap);
 const modern=api.pages(p.text,layout.stepDots*rows,layout.stepDots,0,true);
 const range=p.range===null?null:{first:p.range.first,last:p.range.last};
 if(range){
  check(range.first>=1&&range.last>=range.first&&range.last<=original.pages.length,'range');
  check((range.last-range.first+1)*copies<=200,'range.pages');
 }
 const legacySheets=range?api.queue(original,range.first,range.last,copies,false):[];
 const modernSheets=range?api.queue(modern,range.first,range.last,copies,true):[];
 const sheetText=({page})=>page.map(([,y,text])=>text+(y===0?'\n':'')).join('\n');
 const legacyText=legacySheets.map(sheetText),modernText=modernSheets.map(sheetText);
 const units=sheets=>sheets.reduce((total,page)=>total+page.length,0);
 check(units(legacyText)+units(modernText)<=1000000,'range.output');
 const summarize=job=>({pages:job.pages.length,rows:job.pages.reduce((sum,page)=>sum+page.length-1,0),
  clipped:job.clipped,declared:job.declared});
 const conditions={format:p.format,source:p.source,text:p.text,settings,dpi,rows,copies,range,wrap:p.wrap};
 return report('print',conditions,{layout,legacy:summarize(original),modern:summarize(modern),
  legacySheets:legacyText,modernSheets:modernText,
  order:legacySheets.map(({number,copy,rows})=>({number,copy,rows})),
  trace:legacySheets.length?api.trace(legacySheets.map(sheet=>sheet.page)):[]});
}

if(typeof module!=='undefined')module.exports={compareIcePrint};
