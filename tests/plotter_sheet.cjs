'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const {winPlotterPage}=require('../src/vectorPrint');
const run=require('../src/engine');
const make=require('../src/kernel');

function sheets(name,device='paper',source){
  const files=Object.fromEntries(['ex6.out','ex7.ref','ex8.rf1','ex8.rf2',name].filter(Boolean)
    .map(file=>[file,fs.readFileSync('Icecrem/'+file,'utf8')]));
  const kernel=make(),records=[];
  kernel.io.now=new Date(1998,0,21,9,46,59);
  const flag=device==='screen'?0x670c4:0x670c8;
  const result=run(source??files[name],files,undefined,()=>({...kernel,invoke(proc,args){
    if(proc==='PLOTER'&&kernel.I[flag/4]){
      const state=Buffer.from(kernel.I.buffer,0x67000,0x15600).toString('base64');
      kernel.invoke(proc,args);
      records.push({state,text:kernel.I[0x670c8/4]?kernel.io.text():undefined});
      return;
    }
    return kernel.invoke(proc,args);
  }}));
  const plots=result.plots.filter(plot=>plot.output?.[device]);
  assert.equal(plots.length,records.length);
  for(const [index,plot] of plots.entries()){
    assert.equal(plot.hpgl,records[index].text);
    if(device==='screen')records[index].screen=plot.gdi;
  }
  return records;
}
function verify(){
  const reference=require('./plotter_sheet.json');
  const api={strings:{}};
  vm.runInNewContext(fs.readFileSync('src/plates.js','utf8'),api);
  let count=0,strokes=0,labels=0;
  for(const [name,expected] of Object.entries(reference)){
    const records=sheets(name);
    assert.equal(records.length,expected.length);
    for(const [i,{text}] of records.entries()){
      const row=expected[i];
      assert.equal(Buffer.byteLength(text,'utf8'),row.bytes);
      assert.equal(createHash('sha256').update(text).digest('hex'),row.sha256);
      assert.equal(text.split('\r\n').length-1,row.records);
      for(const paper of [false,true]){
        const scene=api.readPenSheet(text,paper);
        const settings={size:'A4',margin:12,dir:paper?'landscape':'portrait'};
        for(const dpi of [96,300,600]){
          const job=winPlotterPage(scene,settings,dpi,1);
          assert.equal(job.shapes.length,row.strokes+row.labels);
          assert.equal(job.labels,row.labels);
          assert.equal(job.strokes,row.strokes);
          const axis=job.shapes.find(mark=>mark.text==='CONC. IN CM**(-3)');
          assert.equal(axis.degrees,paper?-180:-90);
          for(const [index,mark] of job.shapes.entries()){
            const raw=scene.marks[index];
            assert.equal(raw.pen,mark.pen);
            assert.equal(raw.text,mark.text);
            for(const key of mark.from?['from','point']:['point']){
              const [x,y]=mark[key];
              assert(x>=0&&x<=job.w*job.dot&&y>=0&&y<=job.h*job.dot);
              for(const k of [0,1]){
                const recovered=(mark[key][k]-job.origin[k])/job.mmPerUnit;
                assert(Math.abs(recovered-raw[key][k])<1e-8);
              }
            }
          }
        }
      }
      count++;strokes+=row.strokes;labels+=row.labels;
    }
  }
  console.log(count,'PLOTER sheets matched Watcom records,',strokes,'strokes and',labels,'labels checked at three DPIs and two orientations');
}
module.exports=sheets;
if(require.main===module){
  if(process.argv[2]==='--capture')console.log(JSON.stringify(sheets(process.argv[3])));
  else verify();
}
