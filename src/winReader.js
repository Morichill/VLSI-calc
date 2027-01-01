'use strict';
// Watcom IsReal_ (0xB914) accepts incomplete mantissas. Conversion is a
// separate strtod_ step. Keep lexical acceptance distinct from physical bounds.
// BEGIN Watcom decimal
function winDecimal(s){
 const m=/^[ \t-\r]*([+-]?)([0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eEdD]([+-]?[0-9]+))?/.exec(s);
 if(!m)return [0,0];
 const end=m[0].length,point=m[2].indexOf('.');
 const digits=m[2].replace('.','').replace(/^0+/,'');
 if(!digits)return [0,end];
 let exponent=Number(m[3]||0)-(point<0?0:m[2].length-point-1)+Math.max(0,digits.length-17);
 const head=digits.slice(0,17),kept=head.replace(/0+$/,'');
 exponent+=head.length-kept.length;
 if(exponent< -325)return [0,end];
 // The original integer conversion rounds halfway cases upwards.
 let x=Number(kept);
 if(kept.length>=16){
  const n=BigInt(kept);
  if(BigInt(x)<n&&2n*(n-BigInt(x))===1n<<BigInt(n.toString(2).length-53))x+=2*Number(n-BigInt(x));
 }
 if(exponent>308)x=Infinity;
 else{
  let k=Math.abs(exponent),scale=1;
  if(k>308){x/=1e216;k-=216}
  for(const power of [216,108,54,27,14,8,4,1]){
   while(k>=power){scale*=Number('1e'+power);k-=power}
  }
  x=exponent<0?x/scale:x*scale;
 }
 return [m[1]==='-'?-x:x,end];
}
// END Watcom decimal
function winReal(s){
 let point=false,exp=false,occupied=false,power=0;
 for(const c of s){
  if(c>='0'&&c<='9'){
   occupied=true;
   if(exp&&!point&&(power=power*10+Number(c))>30)return false;
  }else if(c==='.'&&!point){point=occupied=true}
  else if((c==='E'||c==='e')&&!exp){exp=true;occupied=point=false}
  else if((c==='+'||c==='-')&&!occupied)occupied=true;
  else return false;
 }
 return true;
}
function winRead(source,{legacyEOF=false,lexical,continueValueErrors=false}={}){
 const {rows,combos}=typeof module!=='undefined'?require('./winTable'):winTable;
 const records=[],errors=[],fields=[],packed=[],commentRows=[],truncatedKeys=[],commandArguments=[];
 let strings=0,diagnosticLines=0;
 const stop=Symbol('diagnostic limit');
 const issue=(code,row,line,col,end,token,argumentColumn)=>{
  // The quote error requires two report lines. Win386 tests the exact
  // last occupied slot for that diagnostic, so a pair from slot 8 skips 9.
  const width=code==='QUOTE'?2:1;
  if(diagnosticLines===(width===2?9:10)){
   // Only the Studio export prepass needs later fields for unit/enum conversion.
   // Keep the diagnostic budget and stop on structural errors as in Win386.
   if(continueValueErrors&&['REAL','INT','BOOL','BOX','INACTIVE'].includes(code))return;
   throw stop;
  }
  diagnosticLines+=width;
  errors.push({code,row,line,col,end,token,...(argumentColumn?{argumentColumn}:{})});
 };
 let record=null,line=1,row=0,comment=false,eofTrail=null,eofIgnored=null;
 function flush(){
  if(!record)return;
  const pending=record;
  record=null;
  const commandIndex=records.length;
  records.push(pending);
  const first=pending[0];
  if(first.argument)commandArguments.push({row:first.row,...first.argument});
  checkCommand(pending,commandIndex);
 }
 try{
 for(const [,s,separator] of source.replace(/^\uFEFF/,'').matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/g)){
  row++;
  // CR resets the scan column. Only LF advances the legacy line counter or ends a comment.
  if(comment||s.startsWith('*')){
   if(comment)commentRows.push(row);
   comment=separator==='\r';
   if(separator.endsWith('\n'))line++;
   continue;
  }
  const atEOF=legacyEOF&&!separator;
  let j=0,column=1,seen=false;
  const take=()=>{column+=s[j++]==='\t'?8-(column-1)%8:1};
  const space=()=>{while(s[j]===' '||s[j]==='\t')take()};
  while(j<s.length||atEOF){
   space();
   if(j===s.length){
    if(atEOF&&seen)eofTrail=[row,line,0,0,''];
    break;
   }
   const col=column,a=j;
   // The original always consumes a first token byte, even when it is '='.
   take();
   while(j<s.length&&!/[ \t=]/.test(s[j]))take();
   const key=s.slice(a,j),end=column-1;
   space();
   const delimiter=j,equals=s[j]==='=';
   // The original also accepts an immediately following quoted argument without '='.
   const implicit=s[j]==='"';
   const pair=equals||implicit;
   let value='',start=0,last=0,offset=0;
   if(pair){
    if(equals){take();space()}
    start=column;offset=j;
    if(j===s.length){
     if(atEOF)record=null;
     lexical?.(row,line,a,a+key.length,col,end,'key');
     issue('ASSIGN',row,line,col,end,key);break;
    }
    if(s[j]==='"'){
     take();while(j<s.length&&s[j]!=='"')take();
     // Win386 reports the line and adds the opening column in a continuation.
     if(j===s.length){
      if(atEOF)record=null;
      lexical?.(row,line,a,a+key.length,col,end,'key');
      lexical?.(row,line,offset,j,start,column-1,'unterminated-quote');
      issue('QUOTE',row,line,0,0,key,start);break;
     }
     take();
    }else{
     while(j<s.length&&!/[ \t]/.test(s[j]))take();
    }
    value=s.slice(offset,j);last=column-1;
   }
   // Win386 reports overlong tokens before deciding whether EOF
   // terminates the current token. The closing quote is a terminator.
   const ignored=atEOF&&j===s.length&&(!pair||s[offset]!=='"');
   lexical?.(row,line,a,a+key.length,col,end,ignored&&!pair?'discarded-key':'key');
   if(pair)lexical?.(row,line,offset,j,start,last,ignored?'discarded-value':'value');
   if(key.length>8)issue('LONG_KEY',row,line,col,end,key);
   if(value.length>98){issue('LONG_ARG',row,line,start,last,value);value=' '}
   if(ignored){
    eofIgnored={row,offset:a,width:j-a,value:''};
    if(seen)eofTrail=[row,line,col,end,key];
    break;
   }
   if(!pair||!record){
    flush();
    if(seen)issue('TRAIL',row,line,col,end,key);
    record=[];
   }
   // The original checks byte spans before reading the NUL-terminated fields.
   const name=key.split('\0',1)[0];
   if(name!==key)truncatedKeys.push({row,offset:a,width:key.length,value:name});
   record.push({key:key.length>8?' ':name,value:value.split('\0',1)[0],
    row,line,col,end,start,last,offset,width:value.length,implicit,
    argument:pair&&record.length===0?{offset:delimiter,width:j-delimiter,value:''}:null});
   seen=true;
  }
  if(separator.endsWith('\n'))line++;
 }
 // ReadProcessFile_ checks a command when it sees the next command token,
 // after lexical errors but before reporting trailing tokens on that line.
 flush();
 if(eofTrail)issue('TRAIL',...eofTrail);
 }catch(error){if(error!==stop)throw error}
 function checkCommand(list,commandIndex){
  const [first,...args]=list,cmd=first.key.replace(/[a-z]/g,c=>c.toUpperCase());
  const bad=(v,code)=>issue(code,v.row,v.line,v.col,v.end,v.key);
  if(first.key===' ')return; // A command already diagnosed as overlong arrives blank.
  if(!Object.hasOwn(rows,cmd)){bad(first,'CMD');return}
  const groups=rows[cmd],recognized=new Set(),assigned=new Set();
  let option=0;
  const entry=[Object.keys(rows).indexOf(cmd)+1,[]];packed.push(entry);
  for(const [gi,group] of groups.entries()){
   if(gi>0&&gi!==(cmd==='DATA'?option-6:option))continue;
   for(const item of args){
    const {key,value,row,line,start,last,offset,width,implicit}=item;
    if(!Object.hasOwn(group,key))continue;
    recognized.add(key);
    if(assigned.has(key)){bad(item,'DUP');continue}
    const [type,unit,id,slot]=group[key];
    const field={cmd,key,row,line,start,last,type,unit,id,slot,commandIndex,offset,width,value,implicit};
    fields.push(field);
    let v=value;
    if(type==='R'){
     field.varied=v.endsWith('[S]');
     if(field.varied)v=v.slice(0,-3);
     if(unit!=='-'&&v.endsWith(unit))v=v.slice(0,-unit.length);
     if(v==='[void]'){
      if(!field.varied)issue('VOID',row,line,start,last,value);
      field.empty=true;field.number=0;
     }else if(!winReal(v))issue('REAL',row,line,start,last,value);
     else field.number=Math.fround(winDecimal(v)[0]);
    }else if(type==='F'){field.number=strings++}
    else if(type==='I'){
     if(!/^[+-]?\d*$/.test(v))issue('INT',row,line,start,last,value);
     else field.number=Math.trunc(Math.fround(winDecimal(v)[0]));
    }else if(type==='L'){
     if(!['TRUE','FALSE'].includes(v))issue('BOOL',row,line,start,last,value);
     else field.number=+(v==='TRUE');
    }else if(type==='B'){
     // A quoted combo can terminate at NUL before the closing quote.
     if(v.startsWith('"'))v=v.slice(1).replace(/"$/,'');
     if(!Object.hasOwn(combos[unit],v))issue('BOX',row,line,start,last,value);
     else{
      field.number=combos[unit][v];
      if(!gi&&key===(cmd==='XMODEL'?'MODEL':'MODE'))option=field.number;
     }
    }
    if(field.number!==undefined&&(!field.empty||field.varied))assigned.add(key);
    entry[1].push([id,field.number,field.empty?2:field.varied?1:0]);
   }
  }
  for(const v of args)if(!recognized.has(v.key))bad(v,groups.some(g=>Object.hasOwn(g,v.key))?'INACTIVE':'KEY');
 }
 return {records:records.map(group=>group.map(({key,value,line,col})=>[key,value,line,col])),errors,fields,packed,commentRows,truncatedKeys,commandArguments,eofIgnored};
}
// Normalize Watcom-only literals for the expression parser without changing
// source lines, file names, or study markers in the editable document.
function winCompile(source,parsed){
 const rows=source.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
 const edits=[...parsed.truncatedKeys,...parsed.commandArguments];
 if(parsed.eofIgnored)edits.push(parsed.eofIgnored);
 for(const row of parsed.commentRows)rows[row-1]='*'+rows[row-1];
 for(const {row,offset,width,value,unit,varied,number,type,empty,implicit} of parsed.fields){
  let normalized=value;
  if((type==='R'||type==='I')&&!empty){
   const suffix=(unit!=='-'&&value.endsWith(unit+(varied?'[S]':''))?unit:'')+(varied?'[S]':'');
   const raw=value.slice(0,value.length-suffix.length);
   if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(raw))normalized=number+suffix;
  }
  if(width!==value.length){
   if(value.startsWith('"'))normalized=value+'"';
   if(!normalized)normalized='""';
  }
  // Legacy bare strings can contain whitespace that the solver uses as a separator.
  if(type==='F'&&!normalized.includes('"')&&/\s/u.test(normalized))normalized='"'+normalized+'"';
  if(implicit)normalized='='+normalized;
  if(normalized!==value||width!==value.length)edits.push({row,offset,width,value:normalized});
 }
 for(const {row,offset,width,value} of edits.sort((a,b)=>b.offset-a.offset)){
  const text=rows[row-1];
  rows[row-1]=text.slice(0,offset)+value+text.slice(offset+width);
 }
 return rows.join('\n');
}
if(typeof module!=='undefined')module.exports=winRead;
