'use strict';

function printPdfHtml(payload){
 const {width,height,margin,step,font,inset,pages}=payload??{};
 const ranges=[[width,140,450],[height,140,450],[margin,0,30],[step,.4,500],[font,.4,30],[inset,0,2]];
 if(ranges.some(([value,min,max])=>!Number.isFinite(value)||value<min||value>max)||
    !Array.isArray(pages)||!pages.length||pages.length>200||
    pages.some(page=>typeof page!=='string'||page.length>48000)||
    pages.reduce((length,page)=>length+page.length,0)>2e6)throw new RangeError('print.pdf.payload');
 const escape=text=>text.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 return '<!doctype html><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" '+
  'content="default-src \'none\'; style-src \'unsafe-inline\'"><style>'+
  '@page {size:'+width+'mm '+height+'mm;margin:'+margin+'mm}body{margin:0}'+
  'pre{margin:0;padding-left:'+inset+'mm;line-height:'+step+'mm;font:'+font+'pt/'+step+'mm Consolas,"DejaVu Sans Mono",monospace;white-space:pre;overflow:hidden}'+
  'pre:not(:last-of-type){break-after:page}</style>'+pages.map(page=>'<pre>'+escape(page)+'</pre>').join('');
}
module.exports={printPdfHtml};
