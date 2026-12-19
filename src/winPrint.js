'use strict';
// PrintWndLine_ and PrintPrint_. TextOut coordinates are device units.
// The original headline divides by rows-1 even though two rows are reserved.
function winPages(text,clipHeight,height,leading=0){
 const step=height+leading, rows=Math.floor(clipHeight/step);
 if(![height,leading,clipHeight].every(Number.isInteger)||height<1||leading<0||rows<3||clipHeight>32767)throw RangeError('Win386 page');
 const lines=text.split(/\r\n?|\n/);
 if(!lines.at(-1))lines.pop();
 const declared=1+Math.floor(lines.length/(rows-1)),pages=[];
 let clipped=0;
 for(let i=0;i<lines.length;i++){
  const j=i%(rows-2);
  if(!j)pages.push([[5,0,'== ICECREM for Windows == Printout of variables == Page '+(pages.length+1)+' of '+declared+' ==']]);
  const line=lines[i].split('\0',1)[0].replace(/ +$/,'');
  if(line.length>80)clipped++;
  pages.at(-1).push([5,step*(j+2),line.slice(0,80).replace(/ +$/,'')]);
 }
 return {pages,rows,step,declared,clipped};
}
// InitPrintWnd_ reserves 81 bytes per record. Only the bytes through the
// first NUL are meaningful. Zero the unused part instead of copying stack data.
function winBuffer(job){
 const count=job.pages.reduce((n,p)=>n+p.length-1,0);
 const bytes=new Uint8Array(81*count);
 let offset=0;
 for(const page of job.pages)for(let i=1;i<page.length;i++){
  const text=page[i][2];
  if(/[^\x01-\x7f]/.test(text))throw Error('ASCII');
  for(let j=0;j<text.length;j++)bytes[offset+j]=text.charCodeAt(j);
  offset+=81;
 }
 return bytes;
}
if(typeof module!=='undefined'){module.exports=winPages;module.exports.buffer=winBuffer}
