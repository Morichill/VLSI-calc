'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const sheets=require('./plotter_sheet.cjs');
const {winScreenPage}=require('../src/vectorPrint');
const run=require('../src/engine');
const kernel=require('../src/kernel');

const page={size:'A4',margin:12,dir:'portrait'};
function capture(name){
  if(name==='mono'){
    const source=fs.readFileSync('Icecrem/ex8.ice','utf8').split('PLOT')[0]
      .replace('B/W-P=TRUE','B/W-T=TRUE B/W-P=FALSE');
    return sheets('ex8.ice','screen',source+'PLOT SCREEN=TRUE W-LEFT=.1 W-RIGHT=1.5');
  }
  if(name==='carriers'){
    return sheets(null,'screen',fs.readFileSync('tests/plotter_carriers.ice','utf8'));
  }
  return sheets(name,'screen');
}
function trace(screen){
  const {sheet,primitives,viewport}=winScreenPage(screen,page,300,'screen');
  return {sheet,primitives,viewport};
}
// Invert the page transform independently of the captured display list.
// Check every anchor, selected pen and font against the verified DC 1 calls.
function checkDrawing(job){
  const {w,h,dot,viewport}=job;
  const [, ,width,height]=viewport[1];
  const unit=Math.min(w/2000,h/2600);
  const palette=job.sheet.filter(([op])=>op==='CREATEPEN').map(row=>row[3]);
  function checkPoint(point,x,y){
    const [u,v]=point.map(mm=>mm/dot);
    const [a,b]=job.mode==='screen'?[u*width/w,(h-v)*height/h]:
      [(u-w/2)/unit+950,(h/2-v)/unit+1250];
    assert(Math.abs(a-x)<1e-8&&Math.abs(b-y)<1e-8);
  }
  let previous,colour=0,rotation=0,index=0;
  for(const [op,dc,x,y] of job.primitives){
    if(dc!==1)continue;
    if(op==='SELECTOBJECT'){
      if(x===8||x===9)rotation=x-8;
      if(x>=1&&x<=7)colour=palette[x-1];
      continue;
    }
    if(op==='MOVETO'){previous=[x,y];continue}
    const mark=job.shapes[index++];
    checkPoint(mark.point,x,y);
    if(op==='TEXTOUT'){
      assert.equal(mark.rot,rotation);
      assert.equal(mark.color,0);
    }else{
      checkPoint(mark.from,...previous);
      assert.equal(mark.color,colour);
      previous=[x,y];
    }
  }
  assert.equal(index,job.shapes.length);
}
function verify(){
  const reference=require('./plotter_gdi.json');
  let pages=0,strokes=0,labels=0;
  for(const [name,rows] of Object.entries(reference)){
    const records=capture(name);
    assert.equal(records.length,rows.length);
    for(const [index,{screen}] of records.entries()){
      const expected=rows[index];
      const events=trace(screen);
      assert.equal(createHash('sha256').update(JSON.stringify(events)).digest('hex'),expected.sha256,name+' '+index);
      assert.equal(screen.ops.length,expected.commands);
      assert.equal(screen.xy.length,2*expected.commands);
      assert.equal(screen.labels.length,expected.labels);
      assert.equal(events.viewport[1][2],expected.width);
      assert.equal(events.viewport[1][3],expected.height);
      assert.deepEqual(events.primitives.slice(-2),[['SELECTOBJECT',1,7],['SELECTOBJECT',2,7]]);
      for(const dpi of [96,300,600])for(const mode of ['screen','fit']){
        const job=winScreenPage(screen,page,dpi,mode);
        assert.deepEqual(job.screen.unmappedPens,name==='carriers'?[8,9]:[]);
        assert.deepEqual(job.primitives,events.primitives);
        assert.equal(job.shapes.length,expected.strokes+expected.labels);
        checkDrawing(job);
        const text=job.shapes.filter(shape=>!shape.from);
        assert.deepEqual(text.map(shape=>shape.text),screen.labels);
        assert(text.some(shape=>shape.rot===1&&shape.text.includes('CONC. IN CM')));
        assert.equal(job.shapes[0].color,0);
        if(mode==='fit')assert.equal(job.sx,job.sy);
        else{
          assert.equal(job.sx,job.w/expected.width);
          assert.equal(job.sy,job.h/expected.height);
        }
      }
      pages++;strokes+=expected.strokes;labels+=expected.labels;
    }
  }
  const base='GRID DXSI=.01 XMAX=1\nSUBSTR ELEM=B CONC=1e15\n';
  const source=base+'PLOT SCREEN=FALSE PAPER=TRUE\nPLOT WHENLAST=TRUE\nPLOT SCREEN=TRUE NEW=TRUE';
  const [paper,hidden,last]=run(source,{},undefined,kernel).plots;
  assert(paper.hpgl&&!paper.gdi);
  assert(!hidden.hpgl&&!hidden.gdi);
  assert(last.gdi&&!last.hpgl);
  const render=options=>{
    const k=kernel();
    k.io.now=new Date(1998,0,21,9,46,59);
    return run(base+'PARAMS B/W-P=TRUE B/W-T=FALSE\nPLOT '+options,{},undefined,()=>k).plots[0];
  };
  const both=render('SCREEN=TRUE PAPER=TRUE');
  assert.equal(both.hpgl,render('SCREEN=FALSE PAPER=TRUE').hpgl);
  assert.deepEqual(both.gdi,render('SCREEN=TRUE PAPER=FALSE').gdi);
  // Exhaust the screen budget on just the first sheet. The paper device and
  // following PLOT must remain usable, without retaining a partial scene.
  const k=kernel();
  let first=true;
  const [large,next]=run(base+'PLOT PAPER=TRUE\nPLOT NEW=TRUE',{},undefined,()=>({...k,invoke(name,args){
    if(first&&name==='PLOTER'){
      first=false;
      for(let j=0;j<16000;j++)k.io.screen('M',0,0);
    }
    return k.invoke(name,args);
  }})).plots;
  assert.deepEqual(large.gdi,{overflow:true});
  assert.throws(()=>winScreenPage(large.gdi,page,300,'screen'),/penSize/);
  assert(large.hpgl&&next.gdi.labels.length&&!k.io.screen);
  console.log(pages,'PLOTER screen traces,',strokes,'strokes and',labels,'labels checked at three DPIs');
}
if(process.argv[2]==='--capture'){
  const rows=capture(process.argv[3]).map(({state,screen,text})=>({state,text,events:trace(screen)}));
  console.log(JSON.stringify(rows));
}else verify();
