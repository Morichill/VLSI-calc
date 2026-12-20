// Shared by the offline compatibility worker and the Win386 capture tools.
// Each vector gets an isolated kernel, so the active project is untouched.
function thermalCases(proc,kernel,simulate,mode){
 if(proc==='OXID1'){
   const cases=[
     ['inert',''],['dry','TIME=0.00001'],['hot','TEMP=1400 PRES=99'],
     ['wet','TIME=20 PRES=2'],['chlorine','HCL=3'],['sources','ELEM1=B CONC1=1e15 ELEM2=P CONC2=1e17'],
     ['limit','',false,'P CONC=1e17'],['above','',false,'P CONC=1.01e17'],
     ['linear','',true],['plane111','PRES=0.5',true],['thickness','OXTHI=0.5',true],
     ['cap','OXTHI=2.9',true],['low','TEMP=500',true],['powerTarget','OXTHI=0.1'],
     ['inverse','',true],['inversePower',''],['inverseCold','TEMP=800'],
     ['inverseHCl','HCL=2'],['invalid','',true],['invalidPower',''],['sensitivity','',true],
     ['disabledLow','',true],['disabledHigh','',true],['implant',''],['general','']
   ];
   function setup([name,params,deal,substr='B CONC=1e15']){
     const mode=name==='inert'?'Inert ambient':name==='wet'?'Wet oxidation':'Dry oxidation';
     const recipe=['GRID DXSI=.01 XMAX=3','SUBSTR ORNT='+(name==='plane111'?111:100)+' ELEM='+substr,
       deal?'XMODEL MODE="Dry oxidation" MODEL="Deal-Grove oxidation model"':'',
       'OXIDIZE MODE="'+mode+'" '+(params.includes('TEMP')?'':'TEMP=1000 ')+
         (/TIME|OXTHI/.test(params)?'':'TIME=10 ')+params].join('\n');
     const k=kernel(),{I,F}=k,stop={};
     k.io.now=new Date(1996,4,22,14,2,1);
     try{
       simulate(recipe,{},()=>{},()=>({...k,invoke(proc,args){
         if(proc==='OXIDI')throw stop;
         return k.invoke(proc,args);
       }}));
       throw Error(name);
     }catch(e){if(e!==stop)throw e}
     if(/^(inverse|invalid|sensitivity)/.test(name)){
       I[0x69838/4]=3; F[0x69a7c/4]=name.startsWith('invalid')?.005:.05;
       F[0x74978/4]=.01;
       if(name==='sensitivity')I[0x75410/4]=1;
     }
     if(name==='implant')I[0x698f4/4]=4;
     if(name==='general')I[0x698f4/4]=3;
     if(name.startsWith('disabled'))F[0x6db54/4+44+(name==='disabledLow'?0:4)]=0;
     return {b:new Uint8Array(I.buffer,0x67000,0x31000),run:()=>k.invoke('OXID1',[0x90000])};
   }
   return {cases,setup};
 }
 if(proc==='OXID2'){
   const cases={
     short:'TEMP=850 TIME=.00001',dry:'MODE="Dry oxidation" TEMP=1000 TIME=.1',
     wet:'MODE="Wet oxidation" TEMP=1000 TIME=.1 PRES=2',
     ramp:'TEMP=900 TIME=.1 TRTE=100',cool:'TEMP=1000 TIME=.1 TRTE=-100',
     source:'TEMP=1000 TIME=.01 ELEM1=P CONC1=1e18',
     film:'MODE="Dry oxidation" TEMP=1100 OXTHI=.003',
     deal:'MODE="Dry oxidation" TEMP=1100 TIME=.5',
     chlorine:'MODE="Dry oxidation" TEMP=1000 TIME=.1 HCL=2'
   };
   function setup(name){
     const k=kernel(),stop={};
     const recipe=['GRID DXSI=.02 XMAX=.6','SUBSTR ELEM=B CONC=1e15',
       name==='deal'?'XMODEL MODE="Dry oxidation" MODEL="Deal-Grove oxidation model"':'',
       'OXIDIZE '+cases[name]].join('\n');
     k.io.now=new Date(1996,4,22,14,2,1);
     const args=[0x90000,0x90004];
     try{
       simulate(recipe,{},()=>{},()=>({...k,invoke(proc,values){
         if(proc==='OXIDI')throw stop;
         return k.invoke(proc,values);
       }}));
       throw Error(name);
     }catch(e){if(e!==stop)throw e}
     k.invoke('OXID1',args);
     if(k.I[args[0]/4]!==0)throw Error(name);
     k.I.fill(0,0xee000/4,0xf0000/4);
     const steps=[];
     if(mode!=='bench')k.io.timeStep=(...row)=>steps.push(row);
     return {b:new Uint8Array(k.I.buffer,0x63840,0x347c0),steps,run:()=>k.invoke('OXID2',args)};
   }
   return {cases,setup};
 }
 if(proc==='OXITRI'){
   const cases=[[1,1,0],[2,0,0],[2,1,1],[3,0,1],[39,1,0],[100,0,0],[399,0,1],[400,1,1],[400,0,0]];
   function setup([n,implicit,source]){
     const k=kernel(),{I,F}=k;
     const args=[0x90000,0x90004,0x6f820,0x7a920,0x770e0,0x77720,0x90008,0x9000c,0x6dee0,0x90010,0x783a0];
     I[args[0]/4]=n;F[args[1]/4]=1.234e14;
     I[args[6]/4]=implicit;I[args[7]/4]=source;F[args[9]/4]=.0123;
     for(let j=0;j<n;j++){
       F[args[2]/4+j]=1e15*(1+j%7);
       F[args[3]/4+j]=.03*(j%4+1);
       F[args[4]/4+j]=.02*(j%8+1);
       F[args[5]/4+j]=.37+j*.001;
       F[args[8]/4+j]=(j%2?-1:1)*3e15;
     }
     return {b:new Uint8Array(I.buffer,0x67000,0x31000),run:()=>k.invoke('OXITRI',args)};
   }
   return {cases,setup};
 }
 if(proc==='EPI'){
   const cases={
     thin:'ELEM=P TIME=.01 GROWTHR=.02',boron:'ELEM=B TIME=.1 GROWTHR=.2',
     phosphorus:'ELEM=P TIME=.1 GROWTHR=.2 DOTPRES=1e-6',
     arsenic:'ELEM=As TIME=.1 GROWTHR=.2 DOTPRES=1e-6',
     below:'ELEM=P TIME=.09999 GROWTHR=.2',above:'ELEM=P TIME=.10001 GROWTHR=.2'
   };
   function setup(name){
     const k=kernel(),stop={};
     const recipe=['GRID DXSI=.02 XMAX=.6','SUBSTR ELEM=B CONC=1e15',
       'EPITAXY TEMP=1050 '+cases[name]].join('\n');
     k.io.now=new Date(1996,4,22,14,2,1);
     const args=[0x90000,0x90004];
     try{
       simulate(recipe,{},()=>{},()=>({...k,invoke(proc,values){
         if(proc==='EPI')throw stop;
         return k.invoke(proc,values);
       }}));
       throw Error(name);
     }catch(e){if(e!==stop)throw e}

     if(k.I[args[0]/4]!==0)throw Error(name);
     k.I.fill(0,0xee000/4,0xf0000/4);
     const steps=[];
     if(mode!=='bench')k.io.timeStep=(...row)=>steps.push(row);
     return {b:new Uint8Array(k.I.buffer,0x63840,0x347c0),steps,run:()=>k.invoke('EPI',args)};
   }
   return {cases,setup};
 }
 throw Error(proc);
}
if(typeof module!=='undefined')module.exports=thermalCases;
