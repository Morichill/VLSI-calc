'use strict';
const assert=require('node:assert/strict'),simulate=require('../src/engine'),make=require('../src/kernel');
const run=(code,files={})=>simulate(code,files,()=>{},make);
const close=(a,b,rel=1e-4)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),a+' ≠ '+b);
const grid='GRID DXSI=.01 XMAX=3\n',boron=grid+'SUBSTR ELEM=B CONC=1e15\n';
const baseline=run(boron).plots[0].electric;
close(baseline.muN[0],1362.1);close(baseline.muP[0],461.05);
close(baseline.sheet[0],257.86);close(baseline.vth[0],-.30899);
close(baseline.electrons[0]*baseline.holes[0],baseline.ni[0]**2);
for(const elem of ['B','P','As']){
  const r=run(grid+'SUBSTR ELEM='+elem+' RESIST=10Ohm.cm').plots[0];
  close(r.electric.rho[0],10,.002);
}
const models=run(grid+'DOCUMENT N-MODEL="Caughey and Thomas" P-MODEL=Wagner NSS=1e11cm^-2\nSUBSTR ELEM=B CONC=1e15').plots[0].electric;
assert.deepEqual(models.models,[1,3]);close(models.nss,1e11);assert.notEqual(models.muN[0],baseline.muN[0]);
const fit=run(grid+'SUBSTR ELEM=B CONC=1e15[S]\nDEPOSIT OXTHI=.05um[S]\nSENSITIV DO=TRUE\nOPTIMIZE OXTHI=.08um ACCUR=.005');
const [s,o]=fit.studies;
close(s.metrics[0].coeff[0],1);close(s.metrics.find(m=>m.name==='SiO₂').coeff[1],1);
assert.ok(o.best.error<.005&&o.history.length>4);
close(run(o.source).plots[0].ox,.08,.005);
const f=run(grid+'SUBSTR ELEM=B CONC=1e15[S]\nPARAMS REFFIL=m\nOPTIMIZE PROFILE=TRUE MXSTEP=20',{m:'a\nb\nc\n0\nB\n0.1 1e16\n1 1e16\n1e30 1e30'});
close(f.studies[0].best.x[0],1e16,.02);
assert.ok(run(boron+'DEPOSIT OXTHI=.05um[S]\nOPTIMIZE GATE=N-Poly VTH=-.19V').studies[0].best.error<.01);
assert.throws(()=>run(boron+'SENSITIV DO=TRUE'),/VARIED/);
const implant=boron+'IMPLANT ELEM=P DOSE=1e14 ENERGY=150\n';
const anneal='OXIDIZE TEMP=1000 TIME=10';
const cont=run(implant+anneal).plots[0];
const status=run(implant+'DATA MODE="Save: Internal status file" FILE=tmp.sta').saved[0].text;
const restored=run('DATA MODE="Load: Internal status file" FILE=tmp.sta\n'+anneal,{'tmp.sta':status}).plots[0];
assert.deepEqual(restored.curves,cont.curves);
const dev=run(boron+'DATA FILE=d MODE="Save: Philips device interface"').saved[0];
assert.match(dev.text,/Philips device/);
for(const power of [false,true]){
  const code='COMPOSITE & COMPOWER format" FILE=test.cmp COMPOWER='+power;
  const cmp=run(boron+'DEPOSIT OXTHI=.05\nDATA MODE="Save: '+code).saved[0];
  const back=run('DATA MODE="Load: '+code+' YPOS=0um',{'test.cmp':cmp.text}).plots[0];
  close(back.ox,.05);close(back.curves[0].y.at(-1),1e15);
}
const oxide=run(boron+'OXIDIZE MODE="Dry oxidation" TEMP=1050 OXTHI=.05um').plots[0];
close(oxide.ox,.05);
const custom=run(boron+'IMPLANT ELEM=P DOSE=1e13 SI-RANG=.2 SI-STDV=.04 OX-RANG=.1 OX-STDV=.03').plots[0];
assert.ok(Math.max(...custom.curves[1].y)>1e17);
const report=run('MACRO FILE=sub.txt\nDOCUMENT RESULTS=TRUE\nPRINT SUM=TRUE',{'sub.txt':boron});
assert.match(report.saved[0].text,/x_um\tSUM/);
assert.match(report.saved[1].text,/sum concentration/i);
assert.match(report.saved[2].text,/Vth/);
assert.match(report.macroMessage,/MACRO MODE OFF/);
assert.throws(()=>run('STAT-R FILE=broken',{'broken':'not a status file'}),/PROFILE/);
const grazing=make();
const gr=simulate('GRID DXSI=.0025 XMAX=1\nSUBSTR ELEM=P CONC=1e15\nDEPOSIT OXTHI=.1\nIMPLANT ELEM=B ENERGY=80 DOSE=2.5e15',{},()=>{},()=>grazing).plots[0];
close(grazing.F[0x69a98/4],.2683);close(grazing.F[0x69a9c/4],.0734);
close(gr.x[gr.curves[1].y.indexOf(Math.max(...gr.curves[1].y))],.2891111);
const sheets=run(boron+'PARAMS TEXT1="ICECREM" TOTAL=TRUE\nPLOT PAPER=TRUE\nPLOT NEW=TRUE PAPER=TRUE').plots;
for(const sheet of sheets){
  assert.match(sheet.hpgl,/LBICECREM/);assert.match(sheet.hpgl,/PD 7522, 9784;/);
  assert.match(sheet.hpgl,/BORON/);assert.match(sheet.hpgl,/SP0;/);
}
const header=text=>text.split(/\r?\n/).slice(0,20);
const sample=require('node:fs').readFileSync('Icecrem/hpgl.dat','ascii');
const plotted=run(boron+'PLOT PAPER=TRUE').plots[0];
assert.deepEqual(header(plotted.hpgl),header(sample));
const stampPlot=legacyDate=>simulate('GRID DXSI=.01 XMAX=2\nSUBSTR ELEM=Ga CONC=1e17\nIMPLANT ELEM=As ENERGY=150keV DOSE=1e15cm^-2\nPARAMS NDEC=4 REPMAX=1e22 TOTAL=TRUE\nPLOT PAPER=TRUE',{},()=>{},()=>{
  const k=make();k.io.now=new Date(2010,8,8,10,34,8);k.io.legacyDate=legacyDate;return k;
}).plots[0].hpgl.split(/\r?\n/);
const paper=stampPlot(true),reference=sample.split(/\r?\n/);
// The original process deck is unknown. Compare the frame, pen changes and legends, not the data curves.
assert.deepEqual(paper.slice(0,369),reference.slice(0,369));
const legends=lines=>lines.flatMap((v,j)=>/^ LB(TOTAL|GALLIUM|ARSENIC)/.test(v)?lines.slice(j-4,j+2):[]);
assert.equal(legends(reference).length,18);
assert.deepEqual(legends(paper),legends(reference));
assert.match(stampPlot(false)[265],/8-SEP-10/);
assert.equal(run(boron+'PLOT WHENLAST=TRUE\nDEPOSIT OXTHI=.1').plots[0].output.screen,false);
assert.equal(run(boron+'PLOT WHENLAST=TRUE\nCOMMENT ok\nEND').plots[0].output.screen,true);
assert.throws(()=>run('MACRO FILE=x.mac',{'x.mac':'MACRO FILE=x.mac'}),/LIMIT/);
assert.throws(()=>run(boron+'PARAMS NUCUR=9'),/NUCUR/);
assert.throws(()=>run(boron+'PARAMS NDEC=21'),/NDEC/);
const windows=run(boron+'PLOT W-LEFT=.05 W-RIGHT=.15\nPLOT\nPLOT FULL-L=TRUE FULL-R=TRUE').plots;
assert.deepEqual(windows[0].window,windows[1].window);
assert.equal(windows[2].window[0],0);assert.ok(windows[2].window[1]>3);
assert.throws(()=>run(boron+'PLOT W-RIGHT=9nm'),/VALUE/);
assert.equal(run(boron+'PLOT W-RIGHT=10nm').plots[0].window[1],Math.fround(.01));
// The original OXITRI can read residual stack data from a previous plot.
{
const epiFlow='GRID DXSI=.01 XMAX=3;SUBSTR ELEM=B CONC=1e15;PLOT;OXIDIZE MODE="Wet oxidation" TEMP=1000 TIME=10;PLOT;DEPOSIT OXTHI=.4;PLOT;ETCH OXTHI=0;PLOT;ETCH SIDIS=.05;PLOT;EPITAXY ELEM=P TEMP=1050 TIME=2 GROWTHR=.2 DOTPRES=1e-6;PLOT'.split(';');
const plotted=run(epiFlow.join('\n')).plots;
const direct=run(epiFlow.filter(x=>x!=='PLOT').join('\n')).plots.at(-1);
assert.deepEqual(plotted.at(-1).curves,direct.curves);
assert.equal(direct.curves[0].y[0],2.940412759780884*Math.fround(.44));
assert.equal(plotted[0].interfaceShift,0);
assert.equal(plotted[1].interfaceShift,plotted[3].interfaceShift);
close(plotted[4].interfaceShift-plotted[3].interfaceShift,.05);
close(direct.interfaceShift-plotted[4].interfaceShift,-.4);
}
{
  const k=make(),samples=require('../src/umod.json');
  simulate(boron,{},()=>{},()=>k);
  assert.equal(samples.length,170);
  for(const [tag,model,power,expected] of samples){
    const addr=tag==='B'?0x6d624:0x6d620;
    k.I[addr>>2]=model;k.I[0x814f0>>2]=tag.charCodeAt(0);k.F[0x90200>>2]=10**power;
    assert.equal(Math.fround(k.invoke('UMOD',[addr,0x90200,0x6340c])),expected);
  }
}
{
  const k=make(), ranges=require('../src/ranges.json');
  for(const [j,ion] of ['B','P','Sb','As','Ga','Al','BF2'].entries()){
    for(const [energy,...values] of ranges[ion]){
      k.I[0x698dc>>2]=j+1;k.F[0x69a70>>2]=energy;
      k.invoke('IMPPAR',[0x69a70,0x698dc,...Array.from({length:12},(_,i)=>0x69a78+4*i)]);
      assert.deepEqual(Array.from(k.F.slice(0x69a78>>2,0x69aa8>>2)),values);
    }
  }
}
{
  const k=make(),rows=require('../src/thermalRef.json');
  assert.equal(rows.length,123);
  const cni=require('../src/cniRef.json');
  assert.equal(cni.length,300);
  rows.push(...cni);
  for(const [name,input,expected] of rows){
    const args=input.map((x,i)=>{const addr=0x90200+4*i;k.F[addr>>2]=x;return addr});
    assert.equal(Math.fround(k.invoke(name,args)),expected);
  }
}
{
  const rows=require('../src/oxidationRef.json');
  assert.equal(rows.length,24);
  for(const {orientation,gas,T_C,mode,nm,steps,ratio} of rows){
    const model=mode===1?'Deal-Grove oxidation model':'Power-law oxidation';
    const r=run(grid+'SUBSTR ELEM=B CONC=1e15 ORNT='+orientation+'\nXMODEL MODE="'+gas+
      ' oxidation" MODEL="'+model+'"\nOXIDIZE MODE="'+gas+' oxidation" TEMP='+T_C+' TIME=10');
    close(r.plots[0].ox*1000,nm,1e-7);
    close(steps.at(-1)[0],10,1e-6);
    close(ratio,.44);
  }
}
for(const ref of require('../src/epiRef.json')){
  const k=make();
  simulate(grid+'SUBSTR ELEM=B CONC=1e15\nEPITAXY ELEM=P TEMP=1050 TIME='+ref.time+' GROWTHR=.2 DOTPRES=1e-6\nPLOT',{},()=>{},()=>k);
  const no=k.I[0x749a0>>2];
  assert.equal(ref.profile.length,k.I[0x749a4>>2]-no);
  ref.profile.forEach(([,v],i)=>assert.equal(k.F[((0x6f820+1600)>>2)+no+i],v));
}
// DEPOS sets a total thickness. Partial removal exposes the previous film.
for(const element of ['B','P','Sb','As','Ga','Al']){
  const film=run(boron+'DEPOSIT OXTHI=.08 ELEM1='+element+' CONC1=3e18\nPLOT\n'+
    'DEPOSIT OXTHI=.16 ELEM1=P CONC1=4e17\nPLOT\nETCH OXTHI=.06\nPLOT\nETCH OXTHI=0\nPLOT\nETCH SIDIS=.05\nPLOT').plots;
  assert.equal(film.length,5);
  [.08,.16,.06,.001/.44,.001/.44].forEach((x,i)=>close(film[i].ox,x,2e-6));
  for(const i of [0,2])close(film[i].curves.find(c=>c.symbol===element).y[0],3e18);
  close(film[1].curves.find(c=>c.symbol==='P').y[0],4e17);
  close(film[4].interfaceShift-film[3].interfaceShift,.05);
}


// Dynamic 1PE / 0PF Watcom formats and a complete save/load round trip.
{
 const src='TITLE TITLE="test"\n'+boron+'PARAMS TEXT1="header"\n';
 const exp=run(src+'DATA FILE=test.out MODE="Save: Experimental data format"\nPLOT');
 const txt=exp.saved[0].text;
 assert.match(txt,/^ICECREM V\. 4\.3/);
 assert.match(txt,/\r\ntest +\r\nheader +\r\n 2\.273E-03\r\n BORON/);
 assert.match(txt,/ 1\.E30, +1\.E30\r\n BORON +ACTIVE/);
 assert.deepEqual(exp.plots[0].curves,run(src+'PLOT').plots[0].curves);
 const again=run('DATA FILE=test.out MODE="Load: Experimental profiles"\nPLOT',{'test.out':txt});
 close(again.plots[0].curves[0].y.at(-1),1e15);
}
console.log('Advanced tests passed');
