// Build inputs with the normal parser, then repeat the isolated output call.
function outputCases(proc,kernel,simulate){
  const recipes={
    PLOTER:['PLOT','PLOT W-LEFT=.05 W-RIGHT=.15','PLOT PAPER=TRUE',
      'PARAMS TOTAL=TRUE NDEC=4 REPMAX=1e22\nPLOT PAPER=TRUE',
      'PLOT PAPER=TRUE OVERWRT=FALSE PLOTFIL=demo.plt'],
    EXPFMT:['','DEPOSIT OXTHI=.05','IMPLANT ELEM=P ENERGY=80 DOSE=1e14',
      'IMPLANT ELEM=As ENERGY=150 DOSE=1e15\nOXIDIZE TEMP=1000 TIME=.1'],
    PRIOUT:['PRINT','PRINT NONE=TRUE','PRINT ALL=TRUE','PRINT B-ACT=TRUE SUM=TRUE',
      'IMPLANT ELEM=As ENERGY=150 DOSE=1e15\nPRINT ALL=TRUE']
  };
  const cases=recipes[proc];
  function setup(index){
    const k=kernel(),stop={};
    k.io.now=new Date(1996,4,22,14,2,1);
    const recipe=['TITLE TITLE="Test 1996"','GRID DXSI=.01 XMAX=.3','SUBSTR ELEM=B CONC=1e15',
      cases[index],proc==='PLOTER'?'PLOT PAPER=TRUE':'',proc==='EXPFMT'?'DATA MODE="Save: experimental data format" FILE=demo.dat':''].join('\n');
    let state,args;
    try{
      simulate(recipe,{},()=>{},()=>({...k,invoke(name,values){
        if(name===proc){
          // This fixture isolates the sequential file device. Screen and
          // combined output are checked separately against the GDI calls.
          if(proc==='PLOTER')k.I[0x670c4/4]=0;
          state=k.I.slice(0x67000/4,0x98000/4);args=values;
          throw stop;
        }
        return k.invoke(name,values);
      }}));
      throw Error(proc+' not called');
    }catch(e){if(e!==stop)throw e}
    const run=(trace=true)=>{
      k.I.set(state,0x67000/4);
      k.I.fill(0,0xee000/4,0xf0000/4);
      k.io.start(undefined,proc==='PLOTER');
      k.io.trace=trace?[]:null;
      k.invoke(proc,args);
      if(trace)return {events:k.io.trace.filter(([op])=>op!=='format'),text:k.io.text()};
    };
    return {state,args,run,I:k.I};
  }
  return {cases,setup};
}
if(typeof module!=='undefined')module.exports=outputCases;
