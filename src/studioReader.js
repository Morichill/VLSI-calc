'use strict';

function parseStudioICE(source){
    const steps=[];
    let line=1;
    const fail=(code,info)=>{throw Error([line,code,info].join('|'))};
    source.replace(/^\uFEFF/,'').split(/\r?\n/).forEach((row,index)=>{
      line=index+1;
      let rest=row.trim();
      if(!rest||/^[#!*]/.test(rest))return;
      const cmd=rest.match(/^([A-Za-z][-A-Za-z0-9/]*)\b(?!\s*=)/);
      if(cmd){
        if(steps.length===1000)fail('LIMIT','STEPS 1000');
        steps.push({line,cmd:cmd[1].toUpperCase(),p:{}});
        rest=rest.slice(cmd[0].length).trim();
      }
      if(!steps.length)fail('SYNTAX',rest);
      if(steps.at(-1).cmd==='COMMENT')return;
      while(rest){
        const kv=rest.match(/^([\w/-]+)\s*=\s*(?:"([^"]*)"|([^\s"]+))(?:\s+|$)/);
        if(!kv)fail('SYNTAX',rest.slice(0,48));
        const key=kv[1].toUpperCase(), params=steps.at(-1).p;
        if(Object.hasOwn(params,key))fail('DUP',key);
        params[key]=kv[2]??kv[3];
        rest=rest.slice(kv[0].length);
      }
    });
    return steps;
}

if(typeof module!=='undefined')module.exports=parseStudioICE;
