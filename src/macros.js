'use strict';
// Extended ICE macros are data only. No JS expressions or filesystem access.
const iceMacroUnits={
  length:['','nm','um','µm','μm'],time:['','min','s','h'],energy:['','eV','keV'],
  temp:['','oC','°C','C'],dose:['','cm^-2','cm-2'],number:['']
};
function iceMacroValue(type,value){
  if(type==='text')return true;
  if(type==='bool')return /^(true|false)$/i.test(value);
  if(type==='element')return /^(B|P|Sb|As|Ga|Al|BF2)$/i.test(value);
  const numeric=value.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eEdD][-+]?\d+)?)(.*)$/);
  return numeric&&Number.isFinite(Number(numeric[1].replace(/[dD]/,'e')))&&
    Object.hasOwn(iceMacroUnits,type)&&iceMacroUnits[type].includes(numeric[2]);
}

// Each invocation owns its names. The project dependency scan uses the same
// declarations and substitutions, including overrides and derived file names.
function iceMacroScope(args,budget,fail,bindings,argumentLines){
  const vars=Object.create(null),remaining=new Set(Object.keys(args));
  function substitute(str,line){
    if(!str.includes('{{'))return str;
    let length=str.length;
    return str.replace(/\{\{([a-z_]\w*)\}\}/ig,(token,name)=>{
      const key=name.toUpperCase();
      if(!Object.hasOwn(vars,key)){fail(line,'KEY',name);return token}
      const value=vars[key];
      length+=value.length-token.length;
      if(length>8e6){fail(line,'LIMIT','MACRO');return ''}
      return value;
    });
  }
  function declare(row,line){
    const def=row.match(/^\s*#@(param|local)\s+([a-z_]\w*):(\w+)(?:\s*=\s*(?:"([^"]*)"|(\S+)))?\s*$/i);
    if(!def)return fail(line,'SYNTAX',row);
    const key=def[2].toUpperCase(),type=def[3].toLowerCase();
    if(Object.hasOwn(vars,key))return fail(line,'DUP',key);
    const parameter=def[1].toLowerCase()==='param',supplied=parameter&&remaining.delete(key);
    const value=supplied?args[key]:substitute(def[4]??def[5]??'',line);
    if(!value||/["\r\n]/.test(value))return fail(line,'VALUE',key);
    if(!iceMacroValue(type,value))return fail(line,'VALUE',key+' ('+type+')');
    // Definitions do not enter the output stream. Bound their retained text
    // separately so chained #@local substitutions cannot bypass the output cap.
    budget.bound=(budget.bound||0)+value.length;
    if(budget.bound>8e6)return fail(line,'LIMIT','MACRO');
    vars[key]=value;
    if(bindings){
      const source=supplied?'call':parameter?'default':'local';
      const binding={key,type,value,line,source};
      if(supplied)binding.argumentLine=argumentLines[key];
      bindings.push(binding);
    }
  }
  return {vars,remaining,substitute,declare};
}

// Argument locations refer to their physical row in the caller, even after
// comments and continued FILE / parameter records.
function iceMacroArguments(rows,start,header,substitute,fail){
  const params=Object.create(null),locations=Object.create(null);
  const field=/([a-z_]\w*)\s*=\s*(?:"([^"]*)"|([^\s"]+))(?:\s+|$)/iy;
  function read(input,line){
    field.lastIndex=0;
    while(field.lastIndex<input.length){
      const offset=field.lastIndex,m=field.exec(input);
      if(!m)fail(line,'SYNTAX',input.slice(offset,offset+128));
      const key=m[1].toUpperCase();
      if(Object.hasOwn(params,key))fail(line,'DUP',key);
      params[key]=m[2]??m[3];locations[key]=line;
    }
  }
  read(header.trim().slice(5).trim(),start+1);
  let end=start;
  for(let i=start+1;i<rows.length;i++){
    if(/^\s*(?:$|[!*]|#(?!@))/.test(rows[i]))continue;
    if(!/^\s*[a-z_]\w*\s*=/i.test(rows[i]))break;
    read(substitute(rows[i].trim(),i+1),i+1);
    end=i;
  }
  return {params,locations,end};
}

function expandICE(source,files,pathKey,root=undefined,audit=false){
  const calls=[],lines=[],visits=new Map(),parsed=new Map();
  const budget={bound:0};
  let cachedChars=0;
  let size=0,ended=false;
  function visit(text,file,args,parents,callsite,argumentLines){
    const n=parents.length;
    const rootLine=parents[1]?.callsite||callsite;
    const fail=(line,code,what)=>{
      const path=[...parents.slice(1).map(f=>f.file),file].join(' → ');
      throw Error([rootLine||line,code,path+' · '+line+' · '+what].join('|'));
    };
    if(n>16||calls.length>=500)fail(1,'LIMIT','MACRO');
    // The solver and CLI do not pass an editor filename. In that case the
    // default "main.ice" label must not shadow a real attached main.ice.
    if(parents.some((f,i)=>(i>0||root!==undefined)&&f.file===file))fail(1,'LIMIT','MACRO ↻');
    const number=(visits.get(file)||0)+1;
    if(n)visits.set(file,number);
    const frame={file,number,callsite,from:lines.length,rootLine};
    const stack=[...parents,frame];
    if(audit)frame.bindings=[];
    if(n)calls.push({file,depth:n,number,frame});
    const {vars,remaining,substitute,declare}=iceMacroScope(args,budget,fail,frame.bindings,argumentLines);
    let rows=parsed.get(file);
    if(!rows){
      rows=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
      if(n&&parsed.size<16&&cachedChars+text.length<=262144){
        parsed.set(file,rows);cachedChars+=text.length;
      }
    }
    for(let i=0;i<rows.length&&!ended;i++){
      const row=rows[i],line=i+1;
      if(/^\s*#@(param|local)\b/i.test(row)){declare(row,line);continue}
      const expanded=/^\s*[#!*]/.test(row)?row:substitute(row,line);
      if(/^\s*MACRO(?:\s|$)/i.test(expanded)){
        const {params,locations,end}=iceMacroArguments(rows,i,expanded,substitute,fail);
        if(Object.keys(params).length){
          const id=pathKey(params.FILE||'');delete params.FILE;
          if(!id||!Object.hasOwn(files,id))fail(locations.FILE||line,'FILE',id);
          const unused=visit(files[id],id,params,stack,line,locations);
          if(unused.size){
            const keys=[...unused];
            fail(locations[keys[0]],'KEY',id+' · '+keys.join(', '));
          }
          i=end;
          continue;
        }
      }
      if(/^\s*END\s*$/i.test(expanded))ended=true;
      size+=expanded.length;
      if(size>8e6||lines.length>=50000)fail(line,'LIMIT','MACRO');
      lines.push({text:expanded,file,line,number,stack,rootLine:rootLine||line});
    }
    frame.end=lines.length;frame.vars=vars;
    return remaining;
  }
  visit(source,root??'main.ice',Object.create(null),[],0);
  // Debugging needs source locations even when no expanded text is requested.
  let text;
  return {get text(){return text??=lines.map(row=>row.text).join('\n')},lines,calls};
}
if(typeof module!=='undefined')module.exports=Object.assign(expandICE,{scope:iceMacroScope});
