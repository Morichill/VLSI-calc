'use strict';
function winGeneral(x){
 const magnitude=typeof module==='undefined'?watcomMagnitude:require('./watcomFloat');
 const body=Number.isFinite(x)?magnitude(Math.abs(x),'g',-1,false):'inf';
 return x<0?'-'+body:body;
}
function winWrite(text){
 const read=typeof module!=='undefined'?require('./winReader'):winRead;
 const parsed=read(text);
 if(parsed.errors.length)throw Error(parsed.errors[0].line+' · '+parsed.errors[0].token);
 const lines=[];
 let next=0;
 for(const [i,[command]] of parsed.records.entries()){
  let row=command[0].toUpperCase().padEnd(9);
  // ProcessFileWrite_ traverses the packed parameters: the base group precedes the active option.
  while(parsed.fields[next]?.commandIndex===i){
   const f=parsed.fields[next++];
   const {key,value}=f;
   let v=value;
   if(f.type==='I')v=winGeneral(f.number);
   if(f.type==='R')v=(f.empty?'[void]':winGeneral(f.number))+(f.unit==='-'?'':f.unit)+(f.varied?'[S]':'');
   if(f.type==='B'||f.type==='F'){
    // The reader has already truncated the field at the first NUL.
    if(v.startsWith('"'))v=v.slice(1).replace(/"$/,'');
    if(!v||/[ \t]/.test(v))v='"'+v+'"';
   }
   const field=key+'='+v+' ';
   if(row.length+field.length>72){lines.push(row);row=' '.repeat(9)}
   row+=field;
  }
  lines.push(row);
 }
 return lines.map(s=>s+'\r\n').join('');
}
if(typeof module!=='undefined')module.exports=winWrite;
