'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const names=['mesh','search','report','macro','materials','warm'];

async function exercise(p,scenario,dir){
  if(scenario==='warm'){
    const t=performance.now();
    const value=await p.evaluate(async()=>{
      const old=idleSolver;
      $('run').click();
      const reused=!!old&&worker===old;
      while(worker)await new Promise(resolve=>setTimeout(resolve,10));
      return [reused,!!old&&idleSolver===old,result.plots.length,current.ox];
    });
    assert(value[0]&&value[1]&&value[2]===1&&value[3]>0);
    return {value,inputMs:Math.round(performance.now()-t)};
  }
  const t=performance.now();
  const value=await p.evaluate(async scenario=>{
    const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))));
    if(scenario==='mesh'){
      const m=structuredMesh({width:5,length:3,depth:2,oxide:.2,nx:20,ny:20,nz:19,
        amplitude:.1,refine:true,prisms:true});
      return [m.nodes.length,m.elements.length,m.minAngle,m.invalid,await hash(gmshText(m))];
    }
    if(scenario==='search'){
      const study=researchSheets.tradeoffLab;
      const params=Object.fromEntries(study.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
      const output=study.run({...params,size:120,gen:40,seed:123});
      return [output.n,output.rows.length,await hash(JSON.stringify(output))];
    }
    if(scenario==='report'){
      const rows=Array.from({length:41},(_,i)=>({t:i,L:Math.sqrt(i)}));
      const conditions={T:1050,t:40,route:$('editor').value};
      const entry={conditions,rows,stamp:'2000-01-01',notes:'Si < SiC & α '.repeat(180),hypothesis:'L'};
      const r={input:{title:'Lab',hypothesis:'{L}'},D:1e-14,L:Math.sqrt(40),conditions,rows,
        experiments:Array.from({length:120},(_,i)=>({...entry,stamp:entry.stamp+' '+i})),sources:['A','B']};
      return await bookFile(r).text();
    }
    if(scenario==='macro'){
      const text='#@param x:number\n'+('# comment\n'.repeat(90))+'OXIDIZE TEMP={{x}} TIME=1';
      const input=Array.from({length:480},(_,i)=>'MACRO FILE=test.mac X='+(900+i%60)).join('\n');
      const r=expandICE(input,{'test.mac':text},iceKey);
      return [r.calls.length,r.lines.length,r.lines.at(-1).text,await hash(r.text)];
    }
    const template=matTemplates.get('Si.diamond');
    const book=Array.from({length:200},(_,i)=>({...template,code:'Sample'+(i%100),rho:2.2+i/1000}));
    const cards=readMaterials(book);
    return [cards.length,cards.at(-1).rev,cards.at(-1).result.modifiedInputs,await hash(JSON.stringify(cards))];
  },scenario);
  const inputMs=Math.round(performance.now()-t);
  if(scenario==='report'){
    assert.equal(value.split('<details open>').length,121);
    assert(value.includes('Si &lt; SiC &amp;'));
    const file=path.join(dir,'report.html');
    const start=performance.now();
    await fs.writeFile(file,value);
    const stored=await fs.readFile(file,'utf8');
    const fileMs=performance.now()-start;
    assert(stored===value);
    return {value:require('node:crypto').createHash('sha256').update(stored).digest('hex'),inputMs,fileMs};
  }
  if(scenario==='mesh')assert(value[0]>9000&&value[1]>45000&&value[2]>0&&value[3]===0);
  if(scenario==='search')assert(value[0]>0&&value[1]===120);
  if(scenario==='macro')assert.deepEqual(value.slice(0,3),[480,43680,'OXIDIZE TEMP=959 TIME=1']);
  if(scenario==='materials')assert.deepEqual(value.slice(0,3),[200,200,['rho']]);
  return {value,inputMs};
}
module.exports={names,exercise};
