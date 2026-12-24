'use strict';
// Watcom sprintf("%g") uses six significant digits and three exponent digits.
function winGeneral(x){
 if(!x)return '0';
 const [mant,power]=x.toExponential(5).split('e'),e=+power;
 if(e>=-4&&e<6)return String(Number(x.toPrecision(6)));
 return String(Number(mant))+'e'+(e<0?'-':'+')+String(Math.abs(e)).padStart(3,'0');
}
function winWrite(text){
 const read=typeof module!=='undefined'?require('./winReader'):winRead;
 const parsed=read(text);
 if(parsed.errors.length)throw Error(parsed.errors[0].line+' · '+parsed.errors[0].token);
 const index=new Map(parsed.fields.map(f=>[f.commandIndex+' '+f.key,f]));
 const lines=[];
 for(const [i,[command,...args]] of parsed.records.entries()){
  let row=command[0].toUpperCase().padEnd(9);
  for(const [key,value] of args){
   const f=index.get(i+' '+key);
   let v=value;
   if(f.type==='I')v=winGeneral(f.number);
   if(f.type==='R')v=(f.empty?'[void]':winGeneral(f.number))+(f.unit==='-'?'':f.unit)+(f.varied?'[S]':'');
   if(f.type==='B'||f.type==='F'){
    v=v.replace(/^"(.*)"$/,'$1');
    if(!v||/\s/.test(v))v='"'+v+'"';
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
