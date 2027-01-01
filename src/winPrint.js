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
  const end=raw.indexOf('\0');
  const prefix=end<0?raw:raw.slice(0,end);
  // PrintWndLine_ keeps spaces before an explicit NUL inside its 80-byte field.
  const explicitEnd=!wrap&&end>=0&&Array.from(prefix).length<80;
  const line=explicitEnd?prefix:prefix.replace(/ +$/,'');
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
function winBuffer(job){
 const encode=typeof module==='undefined'?iceEncode:require('./iceWorkshop').iceEncode;
 const count=job.pages.reduce((n,p)=>n+p.length-1,0);
 const bytes=new Uint8Array(81*count);
 let offset=0;
 for(const page of job.pages)for(let i=1;i<page.length;i++){
  const text=page[i][2].replaceAll('μ','µ');
  try{bytes.set(encode(text,'cp1251'),offset)}
  catch{throw Error('CP1251')}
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

function winQueueSample(n=17){
 return Array.from({length:n},(_,i)=>'PLOT '+String(i+1).padStart(2,'0')+'   Si   1.000E+15').join('\r\n');
}
// A print range retains the source page numbers. Only the headers change.
// Share data rows across copies, keeping the original 81-byte records intact.
function winQueue(job,first,last,copies,actual){
 if(![first,last,copies].every(Number.isInteger)||first<1||last>job.pages.length||
    last<first||copies<1||copies>99)throw RangeError('Win386 range');
 const queue=[];
 for(let copy=1;copy<=copies;copy++){
  for(let number=first;number<=last;number++){
   const [header,...rows]=job.pages[number-1];
   let title=header[2];
   if(actual)title=title.replace(/ of \d+ ==$/,' of '+job.pages.length+' ==');
   if(copies>1)title='['+copy+'/'+copies+'] '+title;
   queue.push({number,copy,rows:rows.length,page:[[header[0],header[1],title],...rows]});
  }
 }
 return queue;
}
function winPageText({page}){
 return page.map(([,y,text])=>text+(y===0?'\n':'')).join('\n');
}
if(typeof module!=='undefined')Object.assign(module.exports,{queue:winQueue,queueSample:winQueueSample,pageText:winPageText});

// PrintPrint_ enters with an implicit first page. Preserve that handshake in
// diagnostics only: browser printing must not emit a blank sheet.
function winJobTrace(pages,status='ok'){
 const calls=['_COVER_MAKEPROCINSTANCE','_COVER_MAKEPROCINSTANCE','GetPrintDC_'];
 if(status!=='no-dc'){
  calls.push('_COVER_CREATEDIALOG',['ENABLEWINDOW',0],'SETABORTPROC','GETWINDOWTEXT','STARTDOC');
  let aborted=status==='abort-start';
  if(status==='error')calls.push(['MESSAGEBOX','printman error','Icecrem',48]);
  else if(!aborted){
   calls.push('STARTPAGE','GETCLIPBOX','GETTEXTMETRICS','GLOBALLOCK');
   if(status==='lock'){
    calls.push('GETFOCUS',['MESSAGEBOX','Not enough memory','Open Print ...',0]);
    return calls;
   }
   for(const page of pages){
    calls.push('ENDPAGE','STARTPAGE');
    for(const [x,y,text] of page){
     calls.push(['TEXTOUT',x,y,text]);
     if(status==='abort'&&y>0)aborted=true;
    }
   }
   calls.push('GLOBALUNLOCK','ENDPAGE');
  }
  calls.push(['ENABLEWINDOW',1]);
  if(aborted)calls.push('ABORTDOC');
  else calls.push('ENDDOC','DESTROYWINDOW');
  calls.push('DELETEDC');
 }
 calls.push('_COVER_FREEPROCINSTANCE','_COVER_FREEPROCINSTANCE');
 return calls;
}
if(typeof module!=='undefined')module.exports.trace=winJobTrace;

function winPrintDevice(profile,encoding,createDC){
 const {iceEncode:encode,iceCodePages:pages}=typeof module==='undefined'?{iceEncode,iceCodePages}:require('./iceWorkshop');
 const bytes=encode(profile,encoding).subarray(0,79);
 let offset=0;
 const decoder=new TextDecoder(pages[encoding]);
 const token=stop=>{
  const from=offset;
  while(offset<bytes.length&&bytes[offset]&& !stop(bytes[offset]))offset++;
  return decoder.decode(bytes.subarray(from,offset));
 };
 const isSpace=byte=>byte<=32;
 const comma=44;
 const printer=token(byte=>byte===comma);
 if(bytes[offset]===comma)offset++;
 while(bytes[offset]&&isSpace(bytes[offset]))offset++;
 const driver=token(byte=>byte===comma||isSpace(byte));
 if(bytes[offset])offset++;
 while(bytes[offset]&&(isSpace(bytes[offset])||bytes[offset]===comma))offset++;
 const port=token(isSpace);
 const calls=[['GETPROFILESTRING','windows','device','',80],['CREATEDC',driver,printer,port,null]];
 if(!createDC)calls.push(['MESSAGEBOX','No Device Context','ICECREM for WINDOWS',48]);
 return {printer,driver,port,createDC,calls};
}
if(typeof module!=='undefined')module.exports.device=winPrintDevice;
