'use strict';
// Export a flat ICE file. Never forward Studio-only directives to ReadProcessFile_.
function winExport(trace,encoding='ascii'){
 const read=typeof module!=='undefined'?require('./winReader'):winRead;
 const {combos}=typeof module!=='undefined'?require('./winTable'):winTable;
 const names={B:'Boron',P:'Phosphorus',SB:'Antimony',AS:'Arsenic',AL:'Aluminium',GA:'Gallium',ALUMINUM:'Aluminium'};
 // Start a key only at a token boundary. Retrying every suffix of a long
 // malformed word would stall the UI before the reader could diagnose it.
 const rows=trace.lines.map(({text})=>/^\s*[#!*]/.test(text)?text.replace(/^\s*[#!*]/,'*'):
   text.replace(/"[^"]*"|(?:^|[ \t])[\w/-]+(?=[ \t]*=|[ \t]+")/g,s=>s.startsWith('"')?s:s.toUpperCase()));
 function fail(line,key,code){
  const origin=trace.lines[line-1];
  const error=Error(origin.file+' · '+origin.line+' · '+key);
  if(code)error.code=code;
  throw error;
 }
 function convert({value,type,unit,line,number:parsedNumber}){
  // Native IsReal_ accepts forms such as 1e+um[S]. Leave their meaning to
  // the Watcom reader rather than reinterpreting a trailing e as a unit.
  if(type==='F'||value===' '||type==='R'&&parsedNumber!==undefined)return value;
  let v=value.replace(/^"(.*)"$/,'$1');
  if(type==='B'){
   const name=unit.endsWith('ELEM')||unit==='ELEMENT'?names[v.toUpperCase()]||v:v;
   v=Object.keys(combos[unit]).find(x=>x.toLowerCase()===name.toLowerCase())??v;
   if(/\s/.test(v))v='"'+v+'"';
  }else if(type==='L')v=v.toUpperCase();
  else if(type==='R'&&!v.startsWith('[void]')){
   const match=v.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:[eEdD][-+]?\d+)?)([^\s\[]*)(\[S\])?$/i);
   if(!match)fail(line,value);
   const [,number,u,flag]=match;
   const suffix=u.replace(/[µμ]/g,'u').replace('°','o').toLowerCase();
   const factor=!u||suffix===unit.toLowerCase()?1:
     {'um:nm':.001,'min:s':1/60,'min:h':60,'oc:c':1,'kev:ev':.001,'cm^-3:cm-3':1,'cm^-2:cm-2':1}[unit.toLowerCase()+':'+suffix];
   if(!factor)fail(line,value);
   const num=number.replace(/[dD]/,'e');
   v=(factor===1?num:String(Number(num)*factor))+(u&&unit!=='-'?unit:'')+(flag?'[S]':'');
  }
  return v;
 }
 function rewrite(){
  const {fields}=read(rows.join('\n'),{continueValueErrors:true});
  let changedSelector=false;
  // Rewrite from right to left so that the original column offsets remain valid.
  fields.sort((a,b)=>b.line-a.line||b.offset-a.offset);
  for(const field of fields){
   const v=convert(field),{value,key,line,offset}=field;
   if(v===value)continue;
   if(field.number===undefined&&(key==='MODE'||key==='MODEL'))changedSelector=true;
   const row=rows[line-1];
   rows[line-1]=row.slice(0,offset)+v+row.slice(offset+value.length);
  }
  return changedSelector;
 }
 // A corrected selector can expose one option group (e.g. XMODEL.A0).
 if(rewrite())rewrite();
 const out=rows.join('\r\n')+'\r\n';
 const error=read(out).errors[0];
 if(error)fail(error.line,error.code+' · '+(error.token.length>128?error.token.slice(0,128)+'…':error.token));
 // Keep the ASCII API strict. Check bytes after unit conversion and before
 // reformatting, while the originating file and physical line are known.
 rows.forEach((row,i)=>{
  if(!/[^\t\x20-\x7e]/.test(row))return;
  if(encoding==='ascii'||/[\x00-\x08\x0a-\x1f\x7f]/.test(row))fail(i+1,'ASCII');
  const encode=typeof module==='undefined'?iceEncode:require('./iceWorkshop').iceEncode;
  try{encode(row,encoding)}
  catch(error){fail(i+1,encoding.toUpperCase()+' · '+error.message,'ENCODING')}
 });
 return out;
}
if(typeof module!=='undefined')module.exports=winExport;
