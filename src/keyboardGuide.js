'use strict';

const keyboardGuideFormat='VLSI.keyboard-guide/1';
const keyboardGuideReport='VLSI.keyboard-table/1';
const keyboardDefaultKeys=Object.freeze({
 run:'Ctrl+Enter',open:'Alt+KeyO',export:'Alt+KeyE',newTab:'Alt+KeyN',layout:'Alt+KeyL',project:'Alt+KeyJ',code:'Alt+KeyI'
});
const keyboardFixedKeys=Object.freeze({
 workspace:{palette:'Ctrl+KeyK',routePicker:'Ctrl+Shift+KeyF',saveProject:'Ctrl+KeyS',printing:'Ctrl+KeyP',help:'F1'},
 sheet:{calculate:'Ctrl+Enter'},
 dialog:{nextFocus:'Tab',previousFocus:'Shift+Tab',close:'Escape'}
});

function keyboardTable(raw,assigned=keyboardDefaultKeys){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,list,source,uniqueId,readReport}=schema;
 const input=readReport(raw,keyboardGuideFormat,keyboardGuideReport,48000);
 const keys={...keyboardFixedKeys,workspace:{...assigned,...keyboardFixedKeys.workspace}};
 const scopes=new Set();
 const groups=list(input.groups,1,3,'groups').map((group,i)=>{
  const field='groups['+i+']';
  check(group?.scope&&Object.hasOwn(keys,group.scope)&&!scopes.has(group.scope),field+'.scope');
  scopes.add(group.scope);
  const seen=new Set();
  const commands=list(group.commands,1,12,field+'.commands').map((cmd,j)=>{
   const path=field+'.commands['+j+']';
   uniqueId(cmd,seen,path);
   check(Object.hasOwn(keys[group.scope],cmd),path);
   return cmd;
  });
  return {scope:group.scope,commands};
 });
 check(groups.some(g=>g.scope==='dialog'),'groups.dialog');
 const permitted=['close','input','calculate','report','tool'];
 const roles=new Set();
 const focus=list(input.focus,1,5,'focus').map((role,i)=>{
  const field='focus['+i+']';
  uniqueId(role,roles,field);check(permitted.includes(role),field);
  return role;
 });
 check(focus[0]==='close','focus[0]');
 const settings=source(input.source);
 const rows=groups.flatMap(g=>g.commands.map(command=>({scope:g.scope,command,key:keys[g.scope][command]})));
 return {format:keyboardGuideReport,conditions:{format:keyboardGuideFormat,source:settings,groups,focus},rows};
}

if(typeof module!=='undefined')module.exports={keyboardTable,keyboardFixedKeys,keyboardDefaultKeys};
