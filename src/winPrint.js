'use strict';
// PrintWndLine_ and PrintPrint_. TextOut coordinates are device units.
// The original headline divides by rows-1 even though two rows are reserved.
function winMatrixSample(){
 return ['1234567890'.repeat(8)+'81 END',
  '  3   0.001   1.000E+15      4   0.001   1.000E+15      5   0.001   1.000E+15',
  'SiC  0.125 µm'].join('\r\n');
}
function winPages(text,clipHeight,height,leading=0,wrap=false){
 const step=height+leading, rows=Math.floor(clipHeight/step);
 if(![height,leading,clipHeight].every(Number.isInteger)||height<1||leading<0||rows<3||clipHeight>32767)throw RangeError('Win386 page');
 const input=text.split(/\r\n?|\n/);
 if(!input.at(-1))input.pop();
 const lines=[];
 let clipped=0;
 for(const raw of input){
  const line=raw.split('\0',1)[0].replace(/ +$/,'');
  if(line.length<=80){lines.push(line);continue}
  const chars=Array.from(line);
  if(!wrap&&chars.length>80)clipped++;
  for(let i=0;i<chars.length;i+=80){
   lines.push(chars.slice(i,i+80).join('').replace(/ +$/,''));
   if(!wrap)break;
  }
 }
 const declared=1+Math.floor(lines.length/(rows-1)),pages=[];
 for(let i=0;i<lines.length;i++){
  const j=i%(rows-2);
  if(!j)pages.push([[5,0,'== ICECREM for Windows == Printout of variables == Page '+(pages.length+1)+' of '+declared+' ==']]);
  pages.at(-1).push([5,step*(j+2),lines[i]]);
 }
 return {pages,rows,step,declared,clipped};
}
// InitPrintWnd_ reserves 81 bytes per record. Only the bytes through the
// first NUL are meaningful. Zero the unused part instead of copying stack data.
// One-byte Windows-1251 encoding for the Russian Win386 print queue.
// Reject unsupported glyphs instead of substituting question marks.
function winByte(ch){
 const code=ch.charCodeAt(0);
 if(code>0&&code<128)return code;
 if(code>=0x410&&code<=0x44f)return code-0x410+192;
 if(ch==='µ'||ch==='μ')return 181;
 if(ch==='Ё')return 168;
 if(ch==='ё')return 184;
 throw Error('CP1251');
}
function winBuffer(job){
 const count=job.pages.reduce((n,p)=>n+p.length-1,0);
 const bytes=new Uint8Array(81*count);
 let offset=0;
 for(const page of job.pages)for(let i=1;i<page.length;i++){
  const text=page[i][2];
  for(let j=0;j<text.length;j++)bytes[offset+j]=winByte(text[j]);
  offset+=81;
 }
 return bytes;
}
if(typeof module!=='undefined'){module.exports=winPages;module.exports.buffer=winBuffer}

// Layout in physical units. TextOut uses 5 device dots as its left inset.
function winLayout(settings,rows,dpi){
 const [w,h]=({A4:[210,297],A3:[297,420],Letter:[215.9,279.4],Tractor:[241.3,279.4]})[settings.size];
 const [width,height]=settings.dir==='portrait'?[w,h]:[h,w];
 const margin=settings.margin,mm=25.4/dpi;
 const contentWidth=width-2*margin,contentHeight=height-2*margin;
 const stepDots=Math.floor((contentHeight-1)/mm/rows);
 const step=stepDots*mm,inset=5*mm;
 const font=Math.min(settings.font,step*72/25.4/1.15,(contentWidth-inset)*72/25.4/52);
 return {width,height,margin,contentWidth,contentHeight,dpi,rows,stepDots,step,inset,font};
}

if(typeof module!=='undefined')Object.assign(module.exports,{layout:winLayout,sample:winMatrixSample});
