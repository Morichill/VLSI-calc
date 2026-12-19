'use strict';
// Export a flat ICE file. Never forward Studio-only directives to ReadProcessFile_.
function winExport(trace){
 const read=typeof module!=='undefined'?require('./winReader'):winRead;
 const {combos}=typeof module!=='undefined'?require('./winTable'):winTable;
 const names={B:'Boron',P:'Phosphorus',SB:'Antimony',AS:'Arsenic',AL:'Aluminium',GA:'Gallium',ALUMINUM:'Aluminium'};
 const rows=trace.lines.map(({text})=>/^\s*[#!*]/.test(text)?text.replace(/^\s*[#!*]/,'*'):
   text.replace(/"[^"]*"|[\w/-]+(?=\s*=)/g,s=>s.startsWith('"')?s:s.toUpperCase()));
 function fail(line,key){
  const origin=trace.lines[line-1];
  throw Error(origin.file+' · '+origin.line+' · '+key);
 }
 // Rewrite from right to left so that the original column offsets remain valid.
 const fields=read(rows.join('\n')).fields.sort((a,b)=>b.line-a.line||b.offset-a.offset);
 for(const {value,type,unit,line,offset} of fields){
  if(type==='F')continue;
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
  const row=rows[line-1];
  rows[line-1]=row.slice(0,offset)+v+row.slice(offset+value.length);
 }
 const out=rows.join('\r\n')+'\r\n';
 const error=read(out).errors[0];
 if(error)fail(error.line,error.code+' · '+error.token);
 rows.forEach((row,i)=>{if(/[^\t\x20-\x7e]/.test(row))fail(i+1,'ASCII')});
 return out;
}
if(typeof module!=='undefined')module.exports=winExport;
