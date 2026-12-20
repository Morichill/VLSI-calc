// Inputs at the solver boundary. No access to the user's simulation.
function electricalCases(proc,kernel,simulate){
  const species=['B','P','As'];
  const profiles=species.flatMap(element=>[1e14,1e18].flatMap(conc=>[false,true].map(implant=>[element,conc,implant])));
  const cases=proc==='SENSIT'?['first','last','skip','normalize','abort','reset'].map(x=>['B',1e16,true,x]):
    proc==='ANPASS'?['equal','mismatch','active','edge','skip'].map(x=>['B',1e15,false,x]):
    proc==='CNIEFF'?[200,300,600,1200].flatMap(t=>[0,1,1e15,1e17,1e21].map(c=>[t,c])):
    proc==='UMOD'?['B','P','A'].flatMap(tag=>(tag==='B'?[1,3,4,6,7]:[1,2,4,5,6,7])
      .flatMap(model=>[1e12,1e17,1e21].map(c=>[tag,model,c]))):
    proc==='SESTRT'?[...profiles,['off'],['reset']]:profiles;
  function setup(row){
    const k=kernel(),{I,F}=k,stop={},args=[];
    k.io.now=new Date(1996,4,22,14,2,1);
    let scalar=false;
    if(proc==='CNIEFF'){
      args.push(0x90200,0x90204);
      F[args[0]/4]=row[1];F[args[1]/4]=row[0];scalar=true;
    }else if(proc==='UMOD'){
      args.push(row[0]==='B'?0x6d624:0x6d620,0x90200,0x6340c);
      I[args[0]/4]=row[1];F[args[1]/4]=row[2];I[0x814f0/4]=row[0].charCodeAt(0);scalar=true;
    }else if(row.length===1){
      I[0x670c4/4]=0;I[0x670c8/4]=+(row[0]==='reset');
      for(const a of [0x75414,0x75410,0x76ca4,0x76a10,0x755b4])I[a/4]=7;
    }else{
      const [element,conc,implant]=row;
      const recipe=['GRID DXSI=.02 XMAX=1','SUBSTR ELEM='+element+' CONC='+conc,
        implant?'IMPLANT ELEM='+(element==='B'?'P':'B')+' ENERGY=100 DOSE=1e14':'',
        implant?'OXIDIZE TEMP=1050 TIME=5':'','DEPOSIT OXTHI=.03','PLOT'].join('\n');
      try{
        simulate(recipe,{},()=>{},()=>({...k,invoke(name,values){
          if(name==='SESTRT' && I[0x670c4/4])throw stop;
          return k.invoke(name,values);
        }}));
        throw Error(proc);
      }catch(e){if(e!==stop)throw e}
      // electrical() restores the pre-plot image in finally, including flags.
      I[0x670c4/4]=1; I[0x670c8/4]=0; I[0x670cc/4]=1; I[0x75414/4]=1;
      if(proc==='SENSIT'){
        const stage=row[3];
        args.push(0x90000);
        I[0x75414/4]=2;k.invoke('SESTRT');
        I[0x755b0/4]=stage==='last'?2:1;
        I[0x90000/4]=+(stage==='skip');
        if(['normalize','abort','reset'].includes(stage)){
          I[0x75410/4]=7;I[0x76d50/4]=+(stage==='abort');
          I[0x670c8/4]=+(stage==='reset');
          for(let i=0;i<40;i++){
            F[0x75700/4+20*i]=F[0x75610/4+i]*1.05;
            F[0x75704/4+20*i]=F[0x75610/4+i]*0.95;
          }
        }
      }
      if(proc==='ANPASS'){
        const variant=row[3];
        args.push(0x90000,0x90004);
        I[0x6d438/4]=1; I[0x6d3e0/4]=variant==='active'?-1:1;
        F.set(variant==='edge'?[.001,.01,.99]:[.1,.2,.3],0x69b14/4);
        F.set(variant==='mismatch'?[1e14,1e16,1e15]:[1e15,1e15,1e15],0x6a168/4);
        I[0x6d408/4]=3; F[0x90000/4]=variant==='skip'?1e30:-1; I[0x90004/4]=0;
      }
      if(proc==='RESDEP')I[0x75410/4]=3;
      if(proc==='UTH')scalar=true;
      if(proc==='CHASUM'){
        args.push(0x90200,0x90204,0x90208,0x9020c);
        I[args[0]/4]=implant?2:1;
      }
    }
    function run(){
      const value=k.invoke(proc,args);
      if(scalar)F[0x90400/4]=value;
    }
    return {args,scalar,run,I};
  }
  return {cases,setup};
}
if(typeof module!=='undefined')module.exports=electricalCases;
