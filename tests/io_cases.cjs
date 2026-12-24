'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const names=['sims','gds','draft','language','csv'];
async function exercise(p,scenario,dir){
  if(scenario==='sims'||scenario==='gds'){
    const sims=scenario==='sims';
    await p.click(sims?'#research':'#lithography');
    if(sims)await p.click('#simsSrpLab');
    const name=sims?'trace.csv':'array.gds';
    const start=performance.now();
    const b64=await require('node:fs/promises').readFile(path.join(dir,name),'base64');
    const readMs=performance.now()-start;
    const t=performance.now();
    await p.evaluate(({name,b64,isSims})=>{
      const transfer=new DataTransfer(),input=$(isSims?'sheetFile':'maskFile');
      transfer.items.add(new File([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],name));
      input.files=transfer.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    },{name,b64,isSims:sims});
    await p.waitForFunction(isSims=>isSims?$('simsSrp_data').value.startsWith('0,')&&!$('sheetJSON').disabled:
      maskState.file?.name==='array.gds'&&!$('maskError').textContent&&!$('maskTop').disabled,sims);
    const inputMs=Math.round(performance.now()-t);
    const value=await p.evaluate(isSims=>{
      if(!isSims)return [maskState.layers.get('7/3').length,maskState.box,maskState.cells.length,maskArea(maskState.layers.get('7/3'))];
      const save=download;
      try{
        let rows;
        download=(_,content)=>{rows=JSON.parse(content).rows};
        $('sheetJSON').click();
        return [rows.length,rows[0],rows[100],rows.at(-1),rows.reduce((n,r)=>n+r.SIMS+(r.chemical||0),0)];
      }finally{download=save}
    },sims);
    if(sims){
      assert.equal(value[0],1600);
      assert.equal(value[2].x,100);
      assert.equal(value[1].SIMS,1e18);
    }else assert.deepEqual(value,[1024,[0,0,63,62.5],2,512]);
    await p.click('#close');
    return {value,inputMs,readMs};
  }
  if(scenario==='draft'){
    await p.evaluate(()=>{
      const state=projectState();
      state.routes[0].files={'trace.dat':'0123456789'.repeat(150000)};
      localStorage.setItem(draftLegacyKey,JSON.stringify(state));
      recovery=true;renderTabs();
    });
    const t=performance.now();
    await p.click('#recover');
    await p.click('#draftRestore');
    await p.waitForFunction(()=>!worker&&!!current&&$('recover').hidden);
    const value=await p.evaluate(()=>[files['trace.dat'].length,files['trace.dat'].slice(-10),projectName,docs.length]);
    assert.deepEqual(value,[1500000,'0123456789','bench',1]);
    return {value,inputMs:Math.round(performance.now()-t)};
  }
  if(scenario==='language'){
    const value=[];
    for(const index of [1,2,0]){
      await p.selectOption('#lang',{index});
      value.push(await p.evaluate(()=>[document.documentElement.lang,$('run').textContent,document.querySelectorAll('#flow .op').length,$('flow').textContent]));
    }
    assert.deepEqual(value.map(v=>v[0]),['en','zh-Hans','ru']);
    assert.equal(new Set(value.map(v=>v[1])).size,3);
    assert(value.every(v=>v[2]>=80));
    return {value};
  }
  const value=await p.evaluate(async()=>{
    const plots=Array(200).fill(result.plots[0]);
    const blob=profileCSV(plots);
    const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    return [plots.length*plots[0].x.length*plots[0].curves.length,blob.size,...new Uint8Array(hash)];
  });
  assert(value[0]>=40000&&value[1]>1000000);
  return {value};
}
module.exports={names,exercise};
