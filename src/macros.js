'use strict';
// Extended ICE macros are data only. No JS expressions or filesystem access.
function expandICE(source,files,pathKey,root='main.ice',audit=false){
  const calls=[],lines=[],visits=new Map(),parsed=new Map();
  let cachedChars=0;
  let size=0,ended=false;
  function visit(text,file,args,parents,callsite){
    const n=parents.length;
    const fail=(line,code,what)=>{throw Error([parents[0]?.rootLine||line,code,[...parents.slice(1).map(f=>f.file),file].join(' → ')+' · '+line+' · '+what].join('|'))};
    if(n>16||calls.length>=500)fail(1,'LIMIT','MACRO');
    if(parents.some(f=>f.file===file))fail(1,'LIMIT','MACRO ↻');
    const vars=Object.create(null),remaining=new Set(Object.keys(args));
    const number=(visits.get(file)||0)+1;visits.set(file,number);
    const frame={file,number,callsite,from:lines.length,rootLine:parents[0]?.rootLine||callsite};
    const stack=[...parents,frame];
    if(audit)frame.bindings=[];
    if(n)calls.push({file,depth:n,number,frame});
    function substitute(str,line){
      return str.replace(/\{\{([a-z_]\w*)\}\}/ig,(_,name)=>{
        const key=name.toUpperCase();
        if(!Object.hasOwn(vars,key))fail(line,'KEY',name);
        return vars[key];
      });
    }
    let rows=parsed.get(file);
    if(!rows){
      rows=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
      if(n&&parsed.size<16&&cachedChars+text.length<=262144){
        parsed.set(file,rows);cachedChars+=text.length;
      }
    }
    for(let i=0;i<rows.length&&!ended;i++){
      const row=rows[i],line=i+1;
      const def=row.match(/^\s*#@(param|local)\s+([a-z_]\w*):(\w+)(?:\s*=\s*(?:"([^"]*)"|(\S+)))?\s*$/i);
      if(def){
        const key=def[2].toUpperCase(),type=def[3].toLowerCase();
        if(Object.hasOwn(vars,key))fail(line,'DUP',key);
        const parameter=def[1].toLowerCase()==='param', supplied=parameter&&remaining.delete(key);
        const value=supplied?args[key]:substitute(def[4]??def[5]??'',line);
        if(!value||/["\r\n]/.test(value))fail(line,'VALUE',key);
        const numeric=value.match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eEdD][-+]?\d+)?(.*)$/);
        const units={length:['','nm','um','µm','μm'],time:['','min','s','h'],energy:['','eV','keV'],temp:['','oC','°C','C'],dose:['','cm^-2','cm-2'],number:['']};
        const valid=type==='text'?true:type==='bool'?/^(true|false)$/i.test(value):type==='element'?/^(B|P|Sb|As|Ga|Al|BF2)$/i.test(value):numeric&&Object.hasOwn(units,type)&&units[type].includes(numeric[1]);
        if(!valid)fail(line,'VALUE',key+' ('+type+')');
        vars[key]=value;
        if(audit)frame.bindings.push({key,type,value,line,source:supplied?'call':parameter?'default':'local'});
        continue;
      }
      if(/^\s*#@(param|local)\b/i.test(row))fail(line,'SYNTAX',row);
      let expanded=/^\s*[#!*]/.test(row)?row:substitute(row,line);
      if(/^\s*MACRO(?:\s|$)/i.test(expanded)){
        for(let j=i+1;j<rows.length;j++){
          if(/^\s*(?:$|[!*]|#(?!@))/.test(rows[j]))continue;
          if(!/^\s*[a-z_]\w*\s*=/i.test(rows[j]))break;
          expanded+=' '+substitute(rows[j].trim(),j+1);i=j;
        }
      }
      if(/^\s*END\s*$/i.test(expanded))ended=true;
      if(/^\s*MACRO\s+\S/i.test(expanded)){
        const params=Object.create(null);
        let input=expanded.trim().slice(5).trim();
        while(input){
          const m=input.match(/^([a-z_]\w*)\s*=\s*(?:"([^"]*)"|([^\s"]+))(?:\s+|$)/i);
          if(!m)fail(line,'SYNTAX',input);
          const key=m[1].toUpperCase();
          if(Object.hasOwn(params,key))fail(line,'DUP',key);
          params[key]=m[2]??m[3];input=input.slice(m[0].length);
        }
        const id=pathKey(params.FILE||'');delete params.FILE;
        if(!id||!Object.hasOwn(files,id))fail(line,'FILE',id);
        visit(files[id],id,params,stack,line);continue;
      }
      size+=expanded.length;
      if(size>8e6||lines.length>=50000)fail(line,'LIMIT','MACRO');
      lines.push({text:expanded,file,line,number,stack,rootLine:stack[1]?.callsite||line});
    }
    if(remaining.size)fail(1,'KEY',[...remaining].join(', '));
    frame.end=lines.length;frame.vars=vars;
  }
  visit(source,root,Object.create(null),[],0);
  // Debugging needs source locations even when no expanded text is requested.
  let text;
  return {get text(){return text??=lines.map(row=>row.text).join('\n')},lines,calls};
}
if(typeof module!=='undefined')module.exports=expandICE;
