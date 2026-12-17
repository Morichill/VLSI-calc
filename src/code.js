'use strict';
Object.assign(strings,{
 formatCode:'Форматировать|Format|格式化',revision:'Сравнить правки|Compare revisions|比较修改',
 complete:'Подсказки · Ctrl + пробел|Suggestions · Ctrl + Space|提示 · Ctrl + 空格',revisionNo:'Редакция|Revision|版本',
});
const extraKeys={MACRO:{FILE:'*'},'STAT-R':{FILE:'*'},'STAT-W':{FILE:'*'},'STAT-R/W':{FILE:'*',MODE:'DATABOX'},PRINT:{FILE:'*'}};
const commands=Object.keys({...iceCatalog,...extraKeys});
const fieldSpec=cmd=>Object.assign(Object.create(null),...((Object.hasOwn(iceCatalog,cmd)&&iceCatalog[cmd])||[]),extraKeys[cmd]);
const unitChoices={um:['um','nm'],keV:['keV','eV'],min:['min','s','h'],oC:['oC','°C'],'cm^-3':['cm^-3','cm-3'],'cm^-2':['cm^-2','cm-2']};
function iceFields(raw){
  const fields=[];
  for(const m of raw.matchAll(/^[ \t]*[#!*].*$|"[^"\n]*"|([\w/-]+)([ \t]*=[ \t]*)("[^"\n]*"|[^\s"]+)/gm)){
    if(!m[1])continue;
    const start=m.index+m[1].length+m[2].length,quoted=m[3].startsWith('"');
    fields.push({key:m[1].toUpperCase(),index:m.index,start,end:start+m[3].length,quoted,value:quoted?m[3].slice(1,-1):m[3]});
  }
  return fields;
}
function updateFields(raw,values){
  for(const f of iceFields(raw).reverse()){
    if(!Object.hasOwn(values,f.key)||f.value===values[f.key])continue;
    const v=String(values[f.key]);
    raw=raw.slice(0,f.start)+(f.quoted||/\s/.test(v)?'"'+v+'"':v)+raw.slice(f.end);
  }
  return raw;
}
function findIssues(){
  const found=[];let cmd='',spec,seen;
  for(const [i,line] of sourceLines().entries()){
    if(/^\s*[#!*]/.test(line)||!line.trim())continue;
    const c=line.match(/^\s*([a-z][\w/-]*)\b(?!\s*=)/i);
    const add=(start,token,error)=>found.push({line:i,start,length:token.length,token,error});
    if(c){
      cmd=c[1].toUpperCase();spec=fieldSpec(cmd);seen=new Set();
      if(!commands.includes(cmd))add(line.indexOf(c[1]),c[1],'COMMAND');
    }
    if(!spec||cmd==='COMMENT')continue;
    for(const f of iceFields(line)){
      if(seen.has(f.key))add(f.index,f.key,'DUP');
      else if(cmd!=='MACRO'&&!Object.hasOwn(spec,f.key))add(f.index,f.key,'KEY');
      seen.add(f.key);
    }
  }
  return found;
}
function jumpToken(line,start,length){
  const ed=$('editor'),lines=sourceLines(),idx=Math.min(lines.length-1,Math.max(0,line));
  const pos=lines.slice(0,idx).reduce((n,x)=>n+x.length+1,0)+start;
  ed.focus();ed.setSelectionRange(pos,pos+length);
  ed.scrollTop=Math.max(0,idx*24-48);ed.scrollLeft=Math.max(0,start*8-100);
  updateCaret();
}
function updateCaret(){
  if(visual||edited)return;
  const ed=$('editor'),cursor=ed.selectionStart,text=ed.value.slice(0,cursor);
  const line=text.split('\n').length-1,part=text.slice(text.lastIndexOf('\n')+1);
  const b=blocks().findLast(b=>b.line<=line);
  if(b&&focused!==b.line){
    edit(b);
    $('flow').querySelector('.selected')?.scrollIntoView({block:'nearest'});
  }
  const cmd=b?.cmd,spec=fieldSpec(cmd);
  const m=part.match(/([\w/-]+)\s*=\s*([^\s"]*)$/);
  const entry=m?.[1]?.toUpperCase()||part.match(/[\w/-]+$/)?.[0]?.toUpperCase()||cmd;
  const kind=spec[entry];
  $('codeHelp').textContent=entry?[entry,tr(entry)!==entry?tr(entry):'',kind&&kind!=='*'&&kind!=='-'?kind:''].filter(Boolean).join(' · '):tr('complete');
  const picks=[];
  const push=(s,n=0,label=s)=>picks.push({s,n,label});
  if(!/^\s*[#!*]/.test(part)&&!(part.split('"').length%2===0)){
    if(m){
      const num=m[2].match(/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eEdD][-+]?\d+)?/);
      const values=kind==='y/n'?['TRUE','FALSE']:kind==='ORIENT'?['100','111']:kind?.endsWith('ELEM')||kind==='ELEMENT'?['B','P','As','Sb','Ga','Al',...(cmd==='IMPLANT'?['BF2']:[])]:kind==='*'&&['FILE','REFFIL'].includes(entry)?Object.keys(files):null;
      if(values)for(const v of values)if(v.toLowerCase().startsWith(m[2].toLowerCase()))push(/\s/.test(v)?'"'+v+'"':v,m[2].length);
      if(num&&kind&&!['-','*','y/n'].includes(kind)){
        for(const unit of unitChoices[kind]||[kind])push(unit,m[2].length-num[0].length);
      }
    }else{
      const tail=part.match(/[\w/-]*$/)[0].toUpperCase(),first=/^\s*[\w/-]*$/.test(part);
      if(first)for(const k of commands)if(k.startsWith(tail))push(k+' ',tail.length,k);
      if(cmd&&!(!part.trimStart()&&part.length===0))for(const k in spec){
        if(!Object.hasOwn(b.p,k)&&k.startsWith(tail))push(k+'=',tail.length,k);
      }
    }
  }
  $('hints').innerHTML=picks.map(({label},j)=>'<button data-hint="'+j+'">'+esc(label)+'</button>').join('')||'<span>'+tr('complete')+'</span>';
  for(const el of $('hints').querySelectorAll('button')){
    el.onmousedown=e=>e.preventDefault();
    el.onclick=()=>{
      const {s,n}=picks[+el.dataset.hint];ed.setRangeText(s,cursor-n,ed.selectionEnd,'end');ed.focus();mark();flow();updateCaret();
    };
  }
}
function syncCode(){
  $('iceView').hidden=visual;
  if(visual)return;
  const issues=findIssues(),lines=sourceLines();
  const html=lines.map((line,i)=>{
    if(/^\s*[#!*]|^\s*COMMENT\b/i.test(line))return '<span class="note">'+esc(line)+'</span>';
    let output='',last=0;
    for(const m of line.matchAll(/"[^"]*"|[^\s=]+/g)){
      const token=m[0],cls=issues.some(e=>e.line===i&&e.start===m.index)?'bad':/^\s*=/.test(line.slice(m.index+token.length))?'key':commands.includes(token.toUpperCase())?'cmd':'value';
      output+=esc(line.slice(last,m.index))+'<span class="'+cls+'">'+esc(token)+'</span>';last=m.index+token.length;
    }
    return output+esc(line.slice(last));
  }).join('\n');
  $('highlight').innerHTML=html+'\n';
  $('issues').innerHTML=issues.map((v,j)=>'<button data-issue="'+j+'">'+(v.line+1)+' · '+tr(v.error)+' · '+esc(v.token)+'</button>').join('');
  for(const el of $('issues').children)el.onclick=()=>{const v=issues[+el.dataset.issue];jumpToken(v.line,v.start,v.length)};
  $('editor').onscroll();updateCaret();
}
$('editor').onscroll=()=>{for(const k of ['scrollTop','scrollLeft'])$('highlight')[k]=$('editor')[k]};
$('editor').onkeyup=$('editor').onclick=updateCaret;
$('editor').onkeydown=e=>{
  if(e.ctrlKey&&e.code==='Space'){e.preventDefault();updateCaret();$('hints').querySelector('button')?.focus()}
};
$('formatCode').onclick=()=>{
  commitFields();
  const lines=sourceLines().map(s=>{
    if(!s.trim()||/^\s*(?:[#!*]|COMMENT\b)/i.test(s))return s;
    const fields=iceFields(s),cmd=s.match(/^\s*([\w/-]+)\b(?!\s*=)/)?.[1];
    if(!fields.length)return s;
    let row=cmd?cmd.toUpperCase().padEnd(10):' '.repeat(10),check=cmd?.length||0;
    const rows=[];
    for(const f of fields){
      if(s.slice(check,f.index).trim()&&!(fields[0]===f&&s.slice(0,f.index).trim()===cmd))return s;
      const value=f.key+'='+s.slice(f.start,f.end);
      if(row.length>10&&row.length+value.length>82){rows.push(row.trimEnd());row=' '.repeat(10)}
      row+=value+' ';check=f.end;
    }
    if(s.slice(check).trim())return s;
    return [...rows,row.trimEnd()].join('\n');
  });
  rewriteLines(lines,focused);
};
$('revision').onclick=()=>{
  commitFields();
  dialog(tr('revision'),'<select id="revFrom">'+historyList.map((_,i)=>opt(i,tr('revisionNo')+' '+(i+1))).join('')+'</select><div id="routeDiff"></div>');
  $('revFrom').value=Math.max(0,pointer-1);$('revFrom').onchange=()=>$('routeDiff').innerHTML=compareText(historyList[+$('revFrom').value],$('editor').value);$('revFrom').onchange();
};
selectPreset('ex8');
setupLayout();setupAccess();
