'use strict';
const studioReader=typeof module==='undefined'?parseStudioICE:require('./studioReader');
const inputPath=typeof module!=='undefined'?require('./paths').iceKey:iceKey;
// Addresses below refer to the flat Win386 load image, in bytes.
function processFlow(source,files,progress=()=>{},kernelFactory=iceKernel,record=null,watch=null,memo=null,frameLimit=50000,parameters=null){
  files=Object.assign(Object.create(null),files);
  const {invoke,F,I,io}=kernelFactory();
  const ip=(a,v)=>v===undefined?I[a>>2]:(I[a>>2]=v);
  const fp=(a,v)=>v===undefined?F[a>>2]:(F[a>>2]=v);
  const status=0x90000, elem=0x698dc, arg=0x69a70, flag=0x6982c;
  const symbols=['','B','P','Sb','As','Ga','Al','BF2'];
  const names=['','boron','phosphorus','antimony','arsenic','gallium','aluminium','bf2'];
  let interfaceShift=0,temperature=null,beam=null;
  const frames=[];
  // Trial runs and series only consume the last numerical profile.
  const summary=!!memo||frameLimit===0;
  if(summary)frameLimit=0;
  let clock=0,experiment=0,gas='',stepCount=0;
  function frame(kind,extra={}){
    const oxide=fp(0x74978)/fp(0x68a74);
    frames.push({time:clock,oxide,front:interfaceShift,temperature,gas,line,experiment,kind,...extra});
  }
  const plots=[], saved=[], cache=new Map();
  let plotStyle={},report={},line=1, p={}, title='', reference='', decades=4, metadata=[], mode='TOTAL', grid=null;
  if(io)io.runtimeStop=message=>fail('MODEL',message);
  function fail(code,info=''){throw Error([line,code,info].join('|'))}
  function element(s,context=''){
    const key=String(s).toLowerCase().replace('aluminum','aluminium');
    const id=names.findIndex((n,i)=>n===key||symbols[i].toLowerCase()===key);
    if(id<1)fail('ELEMENT',s+context);
    return id;
  }
  function check(keys){
    for(const k in p)if(!keys.split(' ').includes(k))fail('KEY',k);
  }
  function num(k,unit='',min=-1e29,max=1e29,def){
    if(!(k in p)&&def!==undefined)return measured(def);
    const m=String(p[k]).match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:[eEdD][+-]?\d+)?)(.*)$/);
    if(!m)fail('VALUE',k);
    let x=Number(m[1].replace(/[dD]/,'e'));
    const u=m[2].replace(/[µμ]/g,'u').replace('°','o').toLowerCase();
    if(u&&u!==unit.toLowerCase()){
      const factor={'um:nm':.001,'min:s':1/60,'min:h':60,'oc:c':1,'kev:ev':.001,'cm^-3:cm-3':1,'cm^-2:cm-2':1}[unit.toLowerCase()+':'+u];
      if(!factor)fail('UNIT',k+' '+unit);
      x*=factor;
    }
    if(!(x>=min&&x<=max))fail('VALUE',k);
    return measured(x);
    function measured(value){
      if(parameters)parameters[line+':'+k]={value,unit:unit||'1'};
      return value;
    }
  }
  // DLMESS(0), 0x2f679 and 0x2f896. The limits apply across all reference
  // curves, regardless of available padding in the numerical buffers.
  const maxReferenceCurves=10,maxReferencePoints=400;
  function profile(file,asReference=false){
    const key=inputPath(String(file));
    const cached=cache.get(key);
    if(cached){
      if(asReference&&cached.referenceError)fail(...cached.referenceError);
      return cached;
    }
    if(!Object.hasOwn(files,key))fail('FILE',key);
    const rows=files[key].split(/\r\n?|\n/);
    const invalid=index=>fail('PROFILE',key+' #'+(index+1));
    function record(index,pair=false){
      try{return io.profileRecord(rows[index],pair)}
      catch{invalid(index)}
    }
    const oxide=record(3),curves=[];
    if(!Number.isFinite(oxide)||oxide<0)invalid(3);
    // DLMESS compares each REAL*4 coordinate separately with [0x5bfdd].
    const end=Math.fround(9.9e29);
    let curve,referenceError,records=4,points=0;
    function overflow(code){
      // DATA and HTII accept larger files. Save the first offending record
      // in case this same attachment is later selected as REFFIL.
      referenceError??=[code,key+' #'+records];
      if(asReference)fail(...referenceError);
    }
    for(let j=4;j<rows.length;j++){
      const row=rows[j].trim();
      if(!row)continue;
      records++;
      if(/^[a-z]/i.test(row)){
        if(curves.length===maxReferenceCurves)overflow('REFCURVES');
        if(curve&&!curve.x.length)invalid(j);
        // UCASE / CHABND remove ACTIVE before resolving a unique element prefix.
        // Keep accepting the explicit "total" label used by Studio projects.
        const label=row.toLowerCase(),active=label.includes('active');
        const name=label.replace('active',' ').trim().replace(/\s+total$/,'');
        const matches=names.slice(1,7).filter(n=>n.startsWith(name));
        const id=element(matches.length===1?matches[0]:name,' · '+key+' #'+(j+1));
        if(id>6)invalid(j);
        curve={id,active,x:[],y:[]};
        curves.push(curve);continue;
      }
      const [x,y]=record(j,true);
      if(!Number.isFinite(x)||!Number.isFinite(y))invalid(j);
      if(x>=end||y>=end||(x>=1e29&&y>=1e29)){
        if(!curve?.x.length)invalid(j);
        curve=null;continue;
      }
      if(!curve||!(x>=0&&x<=1e6&&y>=0&&y<=1e25)||x<curve.x.at(-1))invalid(j);
      if(++points>maxReferencePoints&&!referenceError)overflow('REFPOINTS');
      curve.x.push(x);curve.y.push(y);
    }
    if(!curves.length)invalid(4);
    if(curve&&!curve.x.length)invalid(rows.length-Number(rows.at(-1)===''));
    const result={oxide,curves,notes:rows.slice(0,3),referenceError};
    cache.set(key,result);
    return result;
  }
  function bool(key,def=false){
    if(!(key in p))return def;
    if(!/^(true|false)$/i.test(p[key]))fail('VALUE',key);
    return /^true$/i.test(p[key]);
  }
  function transfer(mode){
    check('FILE MODE NV1 DRV1 YMAX NL1 DRL1 NV2 NL2 COMPOWER YPOS IGNVRSN NOOXDOT');
    if(!p.FILE)fail('FILE');
    const key=inputPath(p.FILE);
    const input=mode.startsWith('load:');
    if(input&&!Object.hasOwn(files,key))fail('FILE',key);
    if(mode==='save: experimental data format'){
      if(!ip(0x749a8))fail('EMPTY');
      // The Watcom exporter uses two fixed CHAR*64 records and dynamic
      // GFMT descriptors. Preserve these COMMON strings across a save.
      const bytes=new Uint8Array(I.buffer,0x689f0,128),prev=bytes.slice();
      try{
        bytes.fill(32);
        [metadata[0]||'',title].forEach((v,j)=>{
          for(let i=0;i<Math.min(v.length,64);i++){
            const code=v.charCodeAt(i);
            bytes[64*j+i]=code>=32&&code<=126?code:63;
          }
        });
        io.start();call('EXPFMT');
        const text=io.text().split('\r\n').map((v,i)=>i>=3&&/^\s*[-+.\d]/.test(v)?v.trimEnd():v).join('\r\n');
        files[key]=text;saved.push({name:p.FILE,text});
      }finally{bytes.set(prev)}
      cache.delete(key);
      return;
    }
    if(mode==='load: experimental profiles'){load(p.FILE);grid={dx:mesh().dx,max:fp(0x74994)};return}
    if(mode==='load: profiles for high-temperature ii')return loadHighTemperature(p.FILE);
    const routine={
      'save: internal status file':'DSSTAT','load: internal status file':'DLSTAT',
      'save: philips device interface':'DEVINT',
      'save: composite & compower format':'CMPWRT','load: composite & compower format':'CMPRD'
    }[mode];
    if(!routine)fail('VALUE','MODE');
    if(!input&&!ip(0x749a8))fail('EMPTY');
    if(routine==='CMPWRT'){
      const values=['NV1','DRV1','YMAX','NL1','DRL1','NV2','NL2'].map((k,j)=>{
        const v=num(k,j===2?'um':'',[5,.8,1e-8,5,.8,2,2][j],[65,1.2,1e5,65,1.2,32,32][j],[33,1.1,1,33,1.1,32,32][j]);
        if(([0,3,5,6].includes(j)&&!Number.isInteger(v))||([0,3].includes(j)&&!(v%2)))fail('VALUE',k);
        return v;
      });
      if(values[0]+values[5]>65||values[3]+values[6]>65)fail('VALUE','NV / NL');
      F.set(values,arg/4);ip(0x670e0,+bool('COMPOWER'));
    }
    if(routine==='CMPRD'){
      if(ip(0x749a8))fail('VALUE','GRID');
      fp(arg+28,num('YPOS','um',0,1e6,0));
      ip(0x670e4,+bool('IGNVRSN'));ip(0x670e8,+bool('NOOXDOT'));
      ip(0x670ec,+bool('COMPOWER',/^\s*COMPOWER/.test(files[key])));
    }
    const backup=input?null:I.slice(0x67000/4,0x90010/4);
    try{
      // Win386 reads physical sequential records. Keep list-directed STA
      // output within 80 columns while retaining the stored real precision.
      io.start(input?files[key]:undefined,false,routine==='DSSTAT'?80:0);
      call(routine);
      if(input){
        const {dx}=mesh();
        if(ip(0x749a8)<1||ip(0x749a8)>6)fail('PROFILE',key);
        for(let j=0;j<ip(0x749a8);j++)if(ip(0x749ac+4*j)<1||ip(0x749ac+4*j)>6)fail('PROFILE',key);
        grid={dx,max:fp(0x74994)};
      }else{
        const text=io.text();files[key]=text;cache.delete(key);
        saved.push({name:p.FILE,text});
      }
    }catch(e){if(e.message.includes('|'))throw e;fail('PROFILE',key+' · '+routine)}
    finally{if(backup)I.set(backup,0x67000/4)}
  }
  function clearModel(addresses){
    if(bool('CLEAR'))for(const a of addresses)I[a>>2]=defaults[a>>2];
  }
  // PLOTER stores earlier curves in common blocks. Preserve those between
  // sheets but keep its temporary Poisson and plotting arrays out of the solver.
  let plotMemory=null,profileAlreadyReset=false;
  function plotInput(r){
    const args=Array.from({length:8},(_,j)=>0x90400+4*j);
    I.fill(0,0x90400/4,0x90420/4);I.fill(0,0x697ec/4,0x6982c/4);
    // INPPLO first populates the form, then checks the edits and commits.
    for(const j of [2,3,4])ip(args[j],1);
    invoke('INPPLO',args);
    ip(args[2],0);ip(args[1],1);
    for(const [k,a,n] of [['SCREEN',0x670c4,0],['PAPER',0x670c8,1],['FULL-L',0x670cc,2],
      ['FULL-R',0x670d8,5],['NEW',0x670d0,3],['WHENLAST',0x670d4,4],['OVERWRT',0x670e0,7]]){
      if(k in p){ip(a,+bool(k));ip(0x697ec+n*4,2)}
    }
    if(p.PLOTFIL){
      if(!('PAPER' in p))ip(0x670c8,1);
      const bytes=new Uint8Array(I.buffer,0x69928,64);
      bytes.fill(32);
      for(let j=0;j<Math.min(64,p.PLOTFIL.length);j++)bytes[j]=p.PLOTFIL.charCodeAt(j);
      ip(0x698c8,2);
    }
    for(const [k,j] of [['W-LEFT',0],['W-RIGHT',1]]){
      if(k in p&&!bool(j?'FULL-R':'FULL-L')){
        fp(arg+j*4,num(k,'um'));ip(flag+j*4,3);
      }
    }
    invoke('INPPLO',args);
    if(ip(args[6])||ip(0x76db0))fail('VALUE','W-LEFT / W-RIGHT ≥ 10 nm');
    r.window=[fp(0x6a7b8),fp(0x6a7bc)];
    r.output={screen:!!ip(0x670c4),paper:!!ip(0x670c8),fresh:!!ip(0x670d0),last:bool('WHENLAST'),overwrite:!!ip(0x670e0)};
    if(r.output.paper)r.plotFile=p.PLOTFIL||'hpgl.dat';
  }
  let paperScratch,electricScratch;
  function plotProfile(r,keep){
    const saved=paperScratch??=new Int32Array(0x90000/4),bytes=new Uint8Array(I.buffer);
    const screen=r.output.screen&&!summary;
    saved.set(I.subarray(0,saved.length));
    const ranges=[[0x6a7c0,0x6d3e0],[0x6d434,0x6d438],[0x6d43c,0x6d5c0],[0x7e3d0,0x7e3d4]];
    try{
      if(plotMemory&&!r.output.fresh)ranges.forEach(([a],i)=>I.set(plotMemory[i],a/4));
      else ip(0x6d434,0);
      const style=r.plotStyle;
      ip(0x670c4,+screen);ip(0x670c8,+r.output.paper);ip(0x670d0,+r.output.fresh);
      ip(0x670d4,+r.output.last);ip(0x670e0,+r.output.overwrite);
      fp(0x6a7b8,r.window[0]);fp(0x6a7bc,r.window[1]);
      fp(0x6dbf4,style.XLEN??14);fp(0x6dbf8,style.YLEN??16);fp(0x6dbfc,style.REPMAX??0);
      ip(0x6d628,decades);ip(0x6d62c,style.NUCUR??8);
      ip(0x6d5e4,+!!style['B/W-T']);ip(0x6d5e8,+!!style['B/W-P']);
      ip(0x6d668,+(style.IDIV!==false));ip(0x6d66c,+!!style.ACTIVE);
      ip(0x6d670,+!!style.TOTAL);ip(0x6d674,+!!style.CARRIER);
      ip(0x6d67c,+!!style.COMMENT);
      bytes.copyWithin(0x69680,0x69530,0x69630);
      // The Windows host substitutes the release in the first 64-byte field.
      bytes.set([52,46,51,32,32],0x69680+'ICECREM for WINDOWS, Version '.length);
      metadata.forEach((s,j)=>{
        if(!s)return;
        for(let i=0;i<64;i++)bytes[0x69680+64*j+i]=s[i]?(/[ -~]/.test(s[i])?s.charCodeAt(i):63):32;
      });
      let n=0,peak=0;
      ip(0x6d430,+!!r.refs.length);ip(0x6d438,r.refs.length);
      r.refs.forEach((c,j)=>{
        ip(0x6d3e0+4*j,c.active?-c.id:c.id);
        F.set(c.x,0x69b14/4+n);F.set(c.y,0x6a168/4+n);
        n+=c.x.length;ip(0x6d408+4*j,n);peak=Math.max(peak,...c.y);
      });
      fp(0x69b10,peak);
      io.start(undefined,true);
      // Keep screen paths compact across the worker boundary. Each opcode
      // owns two REAL*4 values. T/V labels retain Fortran space padding.
      const xy=[],labels=[];
      let ops='';
      if(screen)io.screen=(op,x,y=0,ptr,length)=>{
        if(ops.length===16000){
          r.gdi={overflow:true};
          delete io.screen;
          return;
        }
        ops+=op;
        xy.push(x,y);
        if(ptr!==undefined){
          const text=String.fromCharCode(...bytes.subarray(ptr,ptr+Math.min(length,120)));
          labels.push(text.split('\0',1)[0]);
        }
      };
      invoke('PLOTER',[]);
      if(keep){
        plotMemory??=ranges.map(([a,b])=>new Int32Array((b-a)/4));
        ranges.forEach(([a,b],i)=>plotMemory[i].set(I.subarray(a/4,b/4)));
      }
      if(ops&&!r.gdi)r.gdi={ops,xy:Float32Array.from(xy),labels};
      if(r.output.paper)r.hpgl=io.text();
    }finally{delete io.screen;I.set(saved)}
  }
  function printProfile(r){
    const keys=['B','P','SB','AS','GA','AL'];
    const opts=[...keys,...keys.map(k=>k+'-ACT'),'SUM','SUM-ACT'];
    check('ALL NONE FILE '+opts.join(' '));
    if(bool('ALL')&&bool('NONE'))fail('VALUE','ALL / NONE');
    const mask=['ALL','NONE',...opts], base=0x670c4/4;
    I.fill(0,base,base+16);I.fill(0,0x697ec/4,0x6982c/4);
    // Watcom INPPRI takes four register arguments and four addresses on the stack.
    const args=Array.from({length:8},(_,j)=>0x90400+4*j);
    I.fill(0,0x90400/4,0x90420/4);
    if(!mask.some(k=>k in p)){ip(args[2],1);invoke('INPPRI',args);ip(args[2],0)}
    mask.forEach((k,j)=>{if(k in p){I[base+j]=+bool(k);ip(0x697ec+4*j,2)}});
    invoke('INPPRI',args);
    const selection=opts.filter((k,j)=>I[base+2+j]);
    const cols=selection.filter(k=>k.startsWith('SUM')||r.curves.some(c=>c.symbol.toUpperCase()===k.split('-')[0]));
    io.start();invoke('PRIOUT',[]);
    const listing=io.text();
    const rows=[['x_um',...cols].join('\t')];
    r.x.forEach((x,i)=>rows.push([x,...cols.map(k=>r.curves.reduce((v,c)=>{
      const y=k.endsWith('-ACT')?c.active[i]:c.y[i];
      return v+(k.startsWith('SUM')?c.sign*y:c.symbol.toUpperCase()===k.split('-')[0]?y:0);
    },0))].join('\t')));
    if(!selection.length)return;
    saved.push({name:'print-'+line+'.tsv',text:rows.join('\r\n'),kind:'table',line});
    saved.push({name:p.FILE||'print-'+line+'.txt',text:listing,kind:'print',line});
  }

  const resets=[];
  function call(name){
    if(name==='RESTTL')resets.push({line,n:ip(0x749a4),elements:ip(0x749a8),oxide:fp(0x74978)});
    ip(status,0);ip(status+4,0);
    try{invoke(name,[status,status+4])}catch(e){
      if(e.message==='MODEL'&&(name==='DLSTAT'||name==='CMPRD'))fail('PROFILE',name);
      if(e.message==='MODEL'||e.message==='LIMIT')fail(e.message,e.reason?name+'|'+e.reason:name);
      throw e;
    }
    if(name==='RESTTL')Object.assign(resets.at(-1),{newN:ip(0x749a4),newElements:ip(0x749a8),newOxide:fp(0x74978)});
    if(ip(status))fail(name==='DLSTAT'||name==='CMPRD'?'PROFILE':'MODEL',name);
  }
  function mesh(){
    const ox=fp(0x74978)/fp(0x68a74), no=ip(0x749a0), n=ip(0x749a4);
    const dx=(fp(0x74994)-fp(0x74978))/(n-no-.5);
    if(!(n<=400&&no>=1&&n>no+1&&dx>0&&ox>=0))fail('GRID');
    return {ox,no,n,dx,x:Array.from({length:n},(_,i)=>i<no?ox*(i+.5)/(no+.5):ox+(i-no)*dx)};
  }
  function setGrid(){
    fp(arg,grid.dx);fp(arg+4,grid.max);
    if(grid.max<=fp(0x74978)+2*grid.dx)fail('GRID');
    call('GRID');mesh();
  }
  // DLMESS 302bb..3056e. Its grid is monotone, so each input interval is
  // visited at most once. Retain the REAL*4 stores before interpolation.
  function sampleProfile(curve,grid){
    const {x,y}=curve,{n,no,ox,dx}=grid;
    const last=x.length-1,values=new Float32Array(n);
    const step=Math.fround(dx),origin=Math.fround(ox-(no+1)*step);
    const oxideStep=Math.fround(ox/(no+.5));
    const log=j=>Math.fround(Math.log(Math.max(1,y[j])));
    let right=1;
    function sample(d){
      if(d<=x[0]||!last)return Math.exp(log(0));
      if(d>=x[last]){
        if(log(last)>=log(last-1))return Math.exp(log(last));
        if(x[last]===x[last-1])return 0;
        right=last;
      }else{
        while(x[right]<d)right++;
      }
      const upper=log(right);
      const slope=(log(right-1)-upper)/(x[right-1]-x[right]);
      return Math.exp(slope*(d-x[right])+upper);
    }
    for(let i=0;i<n;i++){
      const d=Math.fround(i<no?(i+.5)*oxideStep:origin+(i+1)*step);
      values[i]=sample(d);
    }
    return values;
  }
  function loadHighTemperature(file){
    // DLMESS mode 2 uses only the first curve on the current grid. Its oxide
    // thickness is retained independently for the HTII compatibility check.
    const {curves:[curve],oxide}=profile(file);
    const grid=mesh(),values=sampleProfile(curve,grid);
    const ratio=fp(0x68a74),sign=ip(0x6978c+curve.id*4);
    for(let i=0;i<grid.n;i++)fp(0x6dee0+4*i,sign*values[i]/(i<grid.no?ratio:1));
    fp(0x6e520,fp(0x74994));fp(0x6e524,Math.max(fp(0x68a7c),Math.fround(oxide*ratio)));fp(0x6e528,1/ratio);
    ip(0x6e530,curve.id);ip(0x6e534,grid.no);ip(0x6e538,grid.n);ip(0x6e540,1);
  }
  function load(file){
    const {curves,oxide}=profile(file);
    // DLMESS mode 1 retains the first total and first active curve for
    // each element, in declaration order. Reference plots keep all curves.
    const groups=new Map();
    let last=0;
    for(const c of curves){
      if(!groups.has(c.id))groups.set(c.id,{});
      const group=groups.get(c.id),key=c.active?'active':'total';
      if(group[key])continue;
      group[key]=c;
      last=Math.max(last,c.x.at(-1));
    }
    if(!profileAlreadyReset)call('RESTTL');
    // DLMESS 2fe27..30099. Preserve the preceding grid's spacing as far
    // as possible, expanding it to fit all the input points.
    const ratio=fp(0x68a74), consumed=Math.max(fp(0x68a7c),Math.fround(oxide*ratio));
    const dx=Math.fround((fp(0x74994)-consumed)/(ip(0x749a4)-ip(0x749a0)-.5));
    const depth=Math.max(fp(0x74994),Math.fround(last-oxide+consumed));
    const length=Math.fround(depth-consumed);
    if(!(dx>0))fail('GRID');
    const clampOx=v=>Math.min(100,Math.max(10,Math.trunc(v-.5)));
    const nodes=Math.min(400,Math.trunc(clampOx(consumed/ratio/dx)+length/dx+.5));
    ip(0x749a0,clampOx(nodes*(consumed/ratio)/(length+consumed/ratio)));
    ip(0x749a4,nodes);fp(0x74994,depth);fp(0x74978,consumed);
    fp(0x6dc00,Math.max(fp(0x6dc00),depth));
    const target=mesh();
    let slot=0;
    ip(0x749a8,groups.size);
    for(const [id,group] of groups){
      const active=group.active&&sampleProfile(group.active,target);
      const total=group.total?sampleProfile(group.total,target):active;
      const sign=ip(0x6978c+id*4);
      ip(0x749ac+4*slot,id);
      ip(0x6d5c0+slot*4,active?1:0);
      fp(0x74320+slot*4,1/ratio);
      for(let i=0;i<target.n;i++){
        const offset=slot*1600+4*i;
        fp(0x6f820+offset,sign*total[i]/(i<target.no?ratio:1));
        fp(0x71da0+offset,i<target.no||!active?0:sign*Math.min(total[i],active[i]));
      }
      slot++;
    }
  }
  function electrical(no,n,curves){
    if(!curves.some(c=>c.active.some((v,i)=>i>=no&&v>0)))return null;
    // SESTRT reuses the transport solver's work arrays. A plot must be non-destructive.
    const start=0x670c4/4,end=0x90010/4;
    const backup=memo?(memo.scratch??=new Int32Array(end-start)):(electricScratch??=new Int32Array(end-start));
    backup.set(I.subarray(start,end));
    try{
      ip(0x670c4,1);ip(0x670c8,0);ip(0x670cc,1);ip(0x75414,1);ip(0x90100,0);
      const doses=[],junctionTrace=[];
      if(!summary)io.junctionStep=(node,no,dx,lo,hi,fraction,tolerance)=>{
        junctionTrace.push({node,no,dx,lo,hi,fraction,tolerance});
      };
      if(!summary)io.dose=(slot,total,oxide,active)=>doses.push({slot,symbol:curves[slot-1].symbol,total,oxide,active});
      try{invoke('SESTRT',[])}finally{io.dose=null;io.junctionStep=null}
      const j=ip(0x75418),s=ip(0x7546c);
      const values=Array.from(F.subarray(0x75610/4,0x75610/4+28+j+s));
      const flags=ip(0x90100);
      const e={flags,values,doses,junctionTrace,junctions:values.slice(28,28+j),sheet:values.slice(28+j),vth:values.slice(25,28),
        models:[ip(0x6d620),ip(0x6d624)],nss:fp(0x6db78)};
      if(flags&1)e.vth.fill(null);
      if(flags&2){e.sheet=[];return e}
      if(!summary)for(const key of ['phi','ni','muN','muP','electrons','holes','rho','sigma','charge'])e[key]=[];
      for(let i=no;i<n;i++){
        const phi=F[0x77720/4+i],ni=F[0x783a0/4+i],muN=F[0x789e0/4+i],muP=F[0x79020/4+i];
        const ratio=F[0x79660/4+i],electrons=ni*ratio,holes=ni/ratio;
        const sigma=1.602176634e-19*(electrons*muN+holes*muP),rho=1/sigma,charge=F[0x770e0/4+i];
        if(!Number.isFinite(phi)||!Number.isFinite(ni)||!Number.isFinite(muN)||!Number.isFinite(muP)||
           !Number.isFinite(electrons)||!Number.isFinite(holes)||!Number.isFinite(sigma)||
           !Number.isFinite(rho)||!Number.isFinite(charge)){e.flags|=2;e.sheet=[];return e}
        if(summary)continue;
        e.phi.push(phi);e.ni.push(ni);e.muN.push(muN);e.muP.push(muP);
        e.electrons.push(electrons);e.holes.push(holes);e.sigma.push(sigma);e.rho.push(rho);e.charge.push(charge);
      }
      return e;
    }finally{I.set(backup,start)}
  }
  function documentModels(){
    check('N-MODEL P-MODEL NSS RESET RESULTS COMMAND PRO-PAR');
    if(/^true$/i.test(p.RESET)){
      ip(0x6d620,7);ip(0x6d624,7);fp(0x6db78,initialNSS);
    }
    const names=['','Caughey and Thomas','Baccarani and Ostoja','Wagner','Antoniadis et al.','Plunkett et al.','Galloni and Sardo','Masetti et al.'];
    for(const [k,addr,ids] of [['N-MODEL',0x6d620,[1,2,4,5,6,7]],['P-MODEL',0x6d624,[1,3,4,6,7]]]){
      if(!(k in p))continue;
      const id=names.findIndex(x=>x.toLowerCase()===p[k].toLowerCase());
      if(!ids.includes(id))fail('VALUE',k);
      ip(addr,id);
    }
    if(p.NSS)fp(0x6db78,num('NSS','cm^-2',-2e15,2e15));
  }
  function concentration(id){
    if(!p.RESIST)return num('CONC','cm^-3',1,5e22);
    if(p.CONC)fail('VALUE','CONC / RESIST');
    p.RESIST=p.RESIST.replace(/(?:ohm[.*-]?cm|Ω·cm)$/i,'');
    const rho=num('RESIST','',.001,1e4), holes=[1,5,6].includes(id);
    ip(0x814f0,holes?66:id===4?65:80);
    let lo=5,hi=22,res;
    for(let i=0;i<42;i++){
      const mid=(lo+hi)/2;
      fp(0x90200,10**mid);
      const mu=invoke('UMOD',[holes?0x6d624:0x6d620,0x90200,0x6340c]);
      res=1/(1.602176634e-19*mu*fp(0x90200));
      if(res>rho)lo=mid;else hi=mid;
    }
    if(!(Math.abs(res/rho-1)<1e-4))fail('VALUE','RESIST');
    return fp(0x90200);
  }
  function captureRecord(){
    if(!record||record.index!==plots.length)return;
    const prev=p;
    try{
      if(record.mode==='save: experimental data format'){
        p={FILE:record.name};transfer(record.mode);return;
      }
      if(record.mask){p={...record.mask,FILE:record.name};printProfile(snapshot());return}
      p={FILE:record.name,COMPOWER:String(!!record.power)};
      transfer(record.mode);
    }finally{p=prev}
  }
  function snapshot(){
    const {x,no,ox,dx,n}=mesh(), curves=[];
    for(let j=0;j<ip(0x749a8);j++){
      const id=ip(0x749ac+4*j), sign=ip(0x6978c+4*id);
      const read=base=>Array.from(F.subarray(base/4+j*400,base/4+j*400+n),y=>y*sign);
      const y=read(0x6f820), active=read(0x71da0);
      for(let i=0;i<no;i++)y[i]*=fp(0x68a74);
      const boundary=y[no]*fp(0x74320+j*4)*fp(0x68a74);
      if(!y.every(Number.isFinite)||!active.every(Number.isFinite))fail('MODEL',symbols[id]);
      curves.push({symbol:symbols[id],sign,y,active,boundary});
    }
    if(!curves.length)fail('EMPTY');
    const ref=reference&&plotStyle.REFER!==false?profile(reference,true):null;
    return {interfaceShift,temperature,beam,clock,experiment,frameCount:frames.length,waferThickness:fp(0x6dc00),plotStyle:{...plotStyle},electric:electrical(no,n,curves),line,title,metadata,mode,x,no,ox,dx,curves,decades,reference,
      refs:ref?ref.curves.map(c=>({...c,symbol:symbols[c.id]})):[],notes:ref?.notes||[]};
  }
  function coefficients(addr,keys,units,indices=null){
    const values=units.split(' ');
    keys.split(' ').forEach((k,j)=>{
      if(k in p)fp(addr+4*(indices?indices[j]:j),num(k,values[j]==='-'?'':values[j],values[j]==='eV'?-100:0));
    });
  }
  function oxidationModel(){
    const gas=['dry oxidation','wet oxidation','general oxidation model'].indexOf((p.MODE||'dry oxidation').toLowerCase())+1;
    const group=ip(0x6d630)*3+gas;
    const spec={
      'deal-grove oxidation model':[1,0x6db54+44*group,'LRTELT LREALT PRTELT PREALT LRTEHT LREAHT PRTEHT PREAHT SICON DELTAH FPOW','um/min eV um^2/min eV um/min eV um^2/min eV cm^-3 eV -'],
      'power-law oxidation':[2,0x6dccc+52*group,'A0 A0EA B0 TB0 B1 MPRES AHCL BHCL MHCL AC-N AC-P BC-N BC-P','um eV - oC oC^-1 - - - - - - - -'],
      'point defect generation':[0,0x6dcac+24*group,'K1 K1EA K2 K2EA K3 K3EA','min/um eV min/um eV - eV']
    }[p.MODEL?.toLowerCase()];
    if(!gas||!Array.isArray(spec))fail('MODEL',p.MODEL);
    const [kind,base,keys,units]=spec;
    check('MODE MODEL CLEAR '+keys);
    clearModel(keys.split(' ').map((_,j)=>base+4*j));
    if(kind)ip(0x6d624+4*group,kind);
    keys.split(' ').forEach((k,j)=>{
      if(k in p)fp(base+4*j,num(k,units.split(' ')[j].replace(/^-$/,'')));
    });
  }
  function defects(){
    const keys='CIDI0 CIDI0EA CIDI1 CIDI1EA CIDI2 CIDI2EA CVDV0 CVDV0EA CVDV1 CVDV1EA CVDV2 CVDV2EA';
    check('CLEAR PDEF I-V-EQ '+keys);
    clearModel([0x6d660,0x6d65c,...keys.split(' ').map((_,j)=>0x6dbc4+j*4)]);
    keys.split(' ').forEach((k,j)=>{
      if(k in p)fp(0x6dbc4+4*j,j%2?num(k,'eV',-100,100):1e12*num(k,'/um/min',0,1e25));
    });
    for(const [key,address] of [['PDEF',0x6d660],['I-V-EQ',0x6d65c]]){
      if(!(key in p))continue;
      if(!/^(true|false)$/i.test(p[key]))fail('VALUE',key);
      ip(address,Number(/^true$/i.test(p[key])));
    }
  }
  function diffusion(){
    const id=element(p.ELEM);
    const base=0x6d644+108*id;
    const model={
      'oxide properties':[base,'OXDC OXEA SEGR SGEA EVAP EVEA CEQUI CEQUIEA','um^2/min eV - eV um/min eV cm^-3 eV',[0,1,2,3,4,5,12,13]],
      'partial diffusion coefficients':[0x6da28+48*id,'DV0 DV0EA DI0 DI0EA DV1 DV1EA DI1 DI1EA DV2 DV2EA DI2 DI2EA','um^2/min eV um^2/min eV um^2/min eV um^2/min eV um^2/min eV um^2/min eV'],
      'dopant-point defect pairs':[base+56,'AVP0 AVP0EA AIP0 AIP0EA AVP1 AVP1EA AIP1 AIP1EA AVP2 AVP2EA AIP2 AIP2EA','- eV - eV - eV - eV - eV - eV'],
      'cluster coefficients':[base+24,'CLDEN CLEA CLEXP','cm^-3 eV -'],
      'implantation enhancement':[base,'D-IED ED-IED T-IED ET-IED','um^2/min eV min eV',[9,10,11,26]],
      'standard diffusion model':[0x6d908+48*id,'SIDC SIEA BETA BETAEA GAMMA GAMMAEA FI0 FI0EA FI1 FI1EA FI2 FI2EA','um^2/min eV - eV - eV - eV - eV - eV']
    }[p.MODE?.toLowerCase()];
    if(!Array.isArray(model)||id>6)fail('MODEL',p.MODE);
    const [addr,keys,units,indices]=model;
    clearModel(keys.split(' ').map((_,j)=>addr+4*(indices?indices[j]:j)));
    check('CLEAR ELEM MODE '+keys+(keys.startsWith('D-IED')?' IED-MODE':''));
    coefficients(addr,keys,units,indices);
    if(p['IED-MODE']){
      const index=['constant enhancement','exponential decrease'].indexOf(p['IED-MODE'].toLowerCase());
      if(index<0)fail('VALUE','IED-MODE');
      ip(0x6d604+id*4,index+1);
    }
    if(keys.startsWith('SIDC'))ip(0x6d5ec+4*id,1);
    if(keys.startsWith('DV0'))ip(0x6d5ec+4*id,2);
  }
  function oxidationInputs(time,rate,initialOx){
    check('TSINFO RELUE HCL TEMP TIME TRTE MODE PRES NI OXTHI NOELEM '+Array.from({length:6},(_,j)=>'ELEM'+(j+1)+' CONC'+(j+1)+' EA'+(j+1)).join(' '));
    const modeId=['inert ambient','dry oxidation','wet oxidation','general oxidation model','high temperature implantation'].indexOf((p.MODE||'Inert ambient').toLowerCase());
    const oxidizing=modeId>=1&&modeId<=3;
    if(modeId<0||(!oxidizing&&p.PRES))fail('VALUE','MODE / PRES');
    if(p.OXTHI&&!oxidizing)fail('VALUE','OXTHI / MODE');
    // INPOXI 0x29a17..0x29a70 and 0x2a910. Two independent constraints
    // determine the third. OXID1 computes PRES in bar when both flags are set.
    const solvePressure=!!(p.TIME&&p.OXTHI);
    if(solvePressure&&p.PRES)fail('VALUE','TIME / OXTHI / PRES|oxidationPair');
    ip(0x698f4,modeId);
    if(p.OXTHI){
      const thickness=Math.fround(num('OXTHI','um')),ratio=fp(0x68a74);
      // The legacy grid limit applies to the silicon consumed by oxidation.
      if(thickness<initialOx/ratio||thickness*ratio>fp(0x74994)*Math.fround(.9))fail('VALUE','OXTHI');
      fp(arg+12,thickness);ip(flag+12,3);
    }
    if(p.TIME){fp(arg+8,time);ip(flag+8,3)}
    fp(arg+20,rate);ip(flag+20,rate?3:0);
    if(!solvePressure){
      const pressure=Math.fround(num('PRES','bar',0,1e29,1));
      if(pressure>1e5)fail('VALUE','PRES');
      fp(arg+24,pressure);ip(flag+24,p.PRES?3:0);
    }
    sources(true);
    if(p.HCL){
      if((modeId!==1&&modeId!==3)||ip(0x6d624+4*(ip(0x6d630)*3+modeId))!==2)fail('VALUE','HCL');
      fp(arg+52,num('HCL','%',0,20));ip(flag+52,3);
    }
    if(modeId===4&&(!ip(0x6e540)||fp(0x74994)!==fp(0x6e520)||fp(0x74978)!==fp(0x6e524)||
      ip(0x749a0)!==ip(0x6e534)||ip(0x749a4)!==ip(0x6e538)))fail('VALUE','HTII / GRID');
    return solvePressure;
  }
  function thermal(epi){
    const target=!epi&&!!p.OXTHI,end={};
    const temp=num('TEMP','oC',0,1400,epi?undefined:fp(0x6920c));
    const time=target&&!p.TIME?0:num('TIME','min',epi?1e-5:0,1e6);
    if(p.TIME&&Math.fround(time)===0)fail('VALUE','TIME');
    temperature=temp;
    const rate=num('TRTE','oC/min',-1e5,1e5,0);
    if(temp+rate*time<0||temp+rate*time>1400)fail('VALUE','TRTE');
    fp(arg+4,temp);ip(flag+4,3);
    fp(arg+16,num('NI','cm^-3',epi?1:0,5e22,invoke('FNI',[arg+4])));ip(flag+16,p.NI?3:rate?0:1);
    if(!epi&&p.NI&&(fp(arg+16)<=0||fp(arg+16)>=Math.fround(5e22)))fail('VALUE','NI');
    ip(0x670c4,+bool("RELUE"));ip(0x670c8,+bool("TSINFO"));
    gas=epi?'EPITAXY':p.MODE||'Inert ambient';
    frame('start');
    const initialTime=clock,initialFront=interfaceShift,initialOx=fp(0x74978);
    if(epi){
      check('TSINFO RELUE TEMP TIME ELEM GROWTHR DOTPRES HICONC NI MFCONC PCONST ACONST');
      const id=element(p.ELEM);
      if(![1,2,4].includes(id))fail('ELEMENT',p.ELEM);
      ip(elem,id);
      const growth=num('GROWTHR','um/min',1e-8,1e4);
      if(time*growth>mesh().dx*5000)fail('LIMIT');
      fp(arg+28,time);fp(arg+32,growth);fp(arg+36,num('DOTPRES','bar',0,100,1e-10));
      fp(arg+40,num('HICONC','cm^-3',0,5e22,0));
      ['MFCONC','PCONST','ACONST'].forEach((key,j)=>fp(arg+44+4*j,num(key,'',0,1e29,fp(0x6db78+24*j+id*4))));
      call('EPI');
      interfaceShift-=time*growth;clock+=time;
    }else{
      const solvePressure=oxidationInputs(time,rate,initialOx);
      // OXID2 stores the accumulated time at 0x51c3b, even in thickness mode.
      let lastTime=initialTime;
      io.timeStep=(t,dt,consumed)=>{
        const elapsed=Math.fround(t+dt);
        // A NaN thickness can never satisfy OXID2's stopping condition.
        // Stop before recording a bad frame, even when frames are truncated.
        if(!Number.isFinite(consumed)||!Number.isFinite(elapsed))fail('MODEL','OXIDI|invalidOxidationStep');
        if(watch&&times.length<5000)times.push([t,dt]);
        lastTime=initialTime+elapsed;
        if(stepCount++>=frameLimit)return;
        frame('OXID2',{time:lastTime,temperature:temp+elapsed*rate,
          oxide:consumed/fp(0x68a74),front:initialFront+consumed-initialOx});
      };
      try{call('OXIDI')}finally{io.timeStep=null}
      // INPOXI 0x2ac64..0x2ac9a retains the input temperature for the
      // next oxidation. A ramp changes the default only with known TIME.
      if(!p.TRTE)fp(0x6920c,temp);
      else if(p.TIME)fp(0x6920c,Math.fround(temp)+Math.fround(rate)*Math.fround(time));
      interfaceShift+=fp(0x74978)-initialOx;
      clock+=target?fp(0x69a78):Math.max(time,lastTime-initialTime);
      if(solvePressure){
        end.pressureBar=fp(arg+24);
        end.durationMin=fp(arg+8);
        if(!Number.isFinite(end.pressureBar)||end.pressureBar<0)fail('MODEL','OXIDI|invalidOxidationStep');
      }
    }
    end.temperature=temp+(clock-initialTime)*rate;
    frame('end',end);
  }
  function sources(thermal){
    let count=0;
    const ids=new Set();
    for(let j=1;j<=6;j++){
      const species='ELEM'+j,conc='CONC'+j;
      if(!p[species]&&!p[conc]&&!p['EA'+j])continue;
      if(thermal&&!p[species]){
        if(p[conc])fail('VALUE',species+' / '+conc);
        num('EA'+j,'eV',-100,100);
        continue;
      }
      const id=element(p[species]);
      if(id>6||ids.has(id))fail('ELEMENT',symbols[id]);
      ids.add(id);
      ip(elem+4*count,id);
      // INPOXI 0x2a453..0x2a56d defaults omitted concentrations to
      // 10^15 cm^-3, but rejects an explicitly supplied zero.
      const value=num(conc,'cm^-3',0,1e29,thermal?1e15:undefined);
      if(thermal&&Math.fround(value)===0)fail('VALUE',conc);
      fp(arg+(thermal?28:8)+4*count,value);
      if(thermal)fp(arg+56+4*count,num('EA'+j,'eV',-100,100,0));
      count++;
    }
    // INPOXI 0x2ab82 recounts occupied slots after compacting gaps.
    const declared=num('NOELEM','',0,6,count);
    if(!Number.isInteger(declared)||(!thermal&&declared!==count))fail('VALUE','NOELEM');
    fp(arg,count);ip(flag,count?3:0);
  }
  function implant(){
    const keys='OX-RANG OX-STDV OX-SKEW OX-KURT SI-RANG SI-STDV SI-SKEW SI-KURT AM-RANG AM-STDV AM-SKEW AM-KURT';
    check('ELEM DOSE ENERGY HTII AM-DOSE AMD/D '+keys);
    const id=element(p.ELEM);
    ip(elem,id);
    const dose=num('DOSE','cm^-2',1,1e22);
    if(!p.ENERGY){
      for(const k of ['SI-RANG','SI-STDV','OX-RANG','OX-STDV'])if(!p[k])fail('VALUE',k);
      fp(arg+4,dose);
      for(const [j,k] of keys.split(' ').entries()){
        const fallback=j>=8?fp(arg+8+4*(j-4)):j%4===3?3:0;
        fp(arg+8+4*j,num(k,j%4<2?'um':'',j%4===2?-7:j%4===1?1e-10:0,1e6,fallback));
      }
      fp(arg+56,num('AM-DOSE','cm^-2',0,1e29,0));ip(flag+56,p['AM-DOSE']?1:0);
      fp(arg+60,num('AMD/D','%',0,100,100));
      ip(0x670c4,+bool('HTII'));call('IMPLAN');beam={symbol:symbols[id],energy:p.ENERGY||'',dose:p.DOSE||''};return;
    }
    fp(arg,num('ENERGY','keV',id===7?5:1,id===7?7100:id===1?5000:1000));fp(arg+4,dose);
    invoke('IMPPAR',[arg,elem,...Array.from({length:12},(_,j)=>arg+8+4*j)]);
    keys.split(' ').forEach((k,j)=>{
      if(k in p)fp(arg+8+4*j,num(k,j%4<2?'um':'',j%4===2?-100:0));
      if(j%4===1&&!(fp(arg+8+4*j)>0))fail('VALUE',k);
    });
    invoke('AMOIMP',[elem,arg,arg+4,arg+56,arg+60,status+8]);
    if(p['AMD/D']&&p['AM-DOSE'])fail('VALUE','AMD/D');
    const amorph=p['AMD/D']||(!p['AM-DOSE']&&ip(status+8)===2);
    const ratio=num('AMD/D','%',0,100,fp(arg+60));
    const d=num('AM-DOSE','cm^-2',0,1e29,fp(arg+56));
    fp(arg+56,amorph&&ratio?dose*(100-ratio)/ratio:d);
    ip(flag+56,amorph&&!ratio?0:1);
    fp(arg+60,amorph?ratio:100*dose/(dose+d));
    ip(0x670c4,/^true$/i.test(p.HTII)?1:0);call('IMPLAN');beam={symbol:symbols[id],energy:p.ENERGY||'',dose:p.DOSE||''};
  }
  const steps=studioReader(source);
  ip(status,1);invoke('DOINIT',[status]);line=0;call('RESTTL');
  const end=steps.findIndex(s=>s.cmd==='END');
  const lastPlot=steps.findLastIndex((s,i)=>s.cmd==='PLOT'&&(end<0||i<end)&&
    (!summary||s.p.PLOTFIL||/^true$/i.test(s.p.PAPER)));
  const lastStep=steps.slice(0,end<0?steps.length:end).findLast(s=>s.cmd!=='COMMENT');
  let dirty=false;
  const defaults=steps.some(s=>'CLEAR' in s.p)?I.slice(0,0x6dee0/4):null;
  const times=[];

  function monitored(){
    const from=ip(0x749a0),n=ip(0x749a4),node=watch.node-1;
    const slot=Array.from(I.slice(0x749ac/4,0x749ac/4+ip(0x749a8))).findIndex(id=>symbols[id]===watch.element);
    return {oxide:fp(0x74978)/fp(0x68a74)*1000,n,
      value:node<0||node>=n||slot<0?null:Math.abs(fp(0x6f820+slot*1600+4*node))*(node<from?fp(0x68a74):1)};
  }
  let stopped=false,executed=0;

  const initialNSS=fp(0x6db78);
  // Series workers only. Reuse a private, side-effect-free prefix at a command boundary.
  const prefix=memo&&!watch&&!record?steps.findIndex(s=>s.line>=memo.line||
    !['GRID','SUBSTR','IMPLANT','DEPOSIT','ETCH','COMMENT'].includes(s.cmd)):0;
  const key=prefix>0?JSON.stringify(steps.slice(0,prefix)):null;
  const reuse=key&&memo.key===key;
  if(reuse){
    I.set(memo.image);frames.push(...structuredClone(memo.frames));resets.push(...structuredClone(memo.resets));
    ({grid,interfaceShift,temperature,beam,clock,experiment,gas,stepCount,dirty}=structuredClone(memo.state));
    memo.hits++;
  }
  for(let index=reuse?prefix:0;index<steps.length;index++){
    if(key&&!reuse&&index===prefix){
      Object.assign(memo,{key,image:I.slice(),frames:structuredClone(frames),resets:structuredClone(resets),
        state:structuredClone({grid,interfaceShift,temperature,beam,clock,experiment,gas,stepCount,dirty}),hits:0});
    }
    const step=steps[index];({line,p}=step);
    progress(index,steps.length,step.cmd);
    const before=watch?monitored():null;times.length=0;executed=index+1;
    I.fill(0,flag/4,0x69914/4);I.fill(0,arg/4,0x69b00/4);
    I.fill(0,0x670c4/4,0x670f0/4);
    if(step.cmd==='END')break;
    if(!grid&&!ip(0x749a8)&&!['DATA','MACRO','STAT-R','STAT-R/W','TITLE','COMMENT','PARAMS','GRID','DOCUMENT','DMODEL','XMODEL','PDMODEL','SENSITIV','OPTIMIZE'].includes(step.cmd))fail('GRID');
    profileAlreadyReset=steps[index-1]?.cmd==='TITLE';
    switch(step.cmd){
      case 'MACRO':case 'STAT-R/W':
        if(!Object.keys(p).length)continue;
        if(step.cmd==='MACRO')fail('KEY','MACRO');
        transfer((p.MODE||'').toLowerCase());
        if(/^save:/i.test(p.MODE))continue;
        break;
      case 'COMMENT':case 'SENSITIV':case 'OPTIMIZE':continue;
      case 'DOCUMENT':
        documentModels();
        if(bool('RESET'))report={};
        for(const key of ['COMMAND','PRO-PAR','RESULTS'])if(key in p)report[key]=bool(key);
        dirty=true;continue;
      case 'TITLE':
        // STEPS 23555 resets wafer variables, retaining the grid and PARAMS.
        check('TITLE');title=p.TITLE||'';
        call('RESTTL');
        interfaceShift=clock=0;temperature=beam=null;gas='';
        dirty=false;
        continue;
      case 'GRID':
        check('XMAX DXSI');
        grid={dx:num('DXSI','um',1e-7,1e5),max:num('XMAX','um',1e-5,1e6)};
        setGrid();
        break;
      case 'STAT-R':case 'STAT-W':case 'DATA':{
        const action=step.cmd==='STAT-R'?'load: internal status file':step.cmd==='STAT-W'?'save: internal status file':(p.MODE||'').toLowerCase();
        transfer(action);
        if(action.startsWith("load:")&&!action.includes("high-temperature")){interfaceShift=0;temperature=beam=null;}
        if(action.startsWith('save:'))continue;
        break;
      }
      case 'PARAMS':
        if(bool('CLEAR')){plotStyle={};decades=4;metadata=[];reference='';mode='TOTAL'}
        check('CLEAR XLEN YLEN IDIV NUCUR REFER COMMENT REPMAX NDEC TOTAL ACTIVE CARRIER B/W-P B/W-T TEXT1 TEXT2 TEXT3 TEXT4 REFFIL');
        for(const k of ['XLEN','YLEN'])if(k in p)plotStyle[k]=num(k,'cm',1,50);
        if('REPMAX' in p)plotStyle.REPMAX=num('REPMAX','cm^-3',1,1e30);
        for(const k of ['IDIV','TOTAL','ACTIVE','CARRIER','B/W-P','B/W-T','REFER','COMMENT'])if(k in p)plotStyle[k]=bool(k);
        if(bool('ACTIVE'))mode='ACTIVE';
        if(bool('TOTAL')||bool('IDIV'))mode='TOTAL';
        if(bool('CARRIER'))mode='CARRIER';
        decades=num('NDEC','',1,20,decades);
        if(!Number.isInteger(decades))fail('VALUE','NDEC');
        if(p.NUCUR){plotStyle.NUCUR=num('NUCUR','',1,8);if(!Number.isInteger(plotStyle.NUCUR))fail('VALUE','NUCUR')}
        metadata=[1,2,3,4].map(j=>p['TEXT'+j]||metadata[j-1]||'');
        reference=p.REFFIL??reference;continue;
      case 'SUBSTR':{
        interfaceShift=0;temperature=beam=null;
        check('ELEM CONC RESIST ORNT WAFTHI');
        if(ip(0x749a8))fail('VALUE','SUBSTR');
        const ornt=num('ORNT','',100,111,100);
        if(![100,111].includes(ornt))fail('VALUE','ORNT');
        ip(0x6d630,ornt===111?2:1);fp(0x6dc00,num('WAFTHI','um',grid.max,1e6,525));
        const id=element(p.ELEM);
        if(id>6)fail('ELEMENT',p.ELEM);
        ip(elem+4,id);fp(arg+4,concentration(id));call('SUBSTR');break;
      }
      case 'DMODEL':diffusion();continue;
      case 'PDMODEL':defects();continue;
      case 'XMODEL':oxidationModel();continue;
      case 'IMPLANT':implant();break;
      case 'OXIDIZE':case 'EPITAXY':{
        let last=-1;
        io.onPercent=percent=>{
          if(percent!==last)progress(index,steps.length,step.cmd,{percent});
          last=percent;
        };
        try{thermal(step.cmd==='EPITAXY')}finally{io.onPercent=null}
        break;
      }
      case 'DEPOSIT':
        check('OXTHI NOELEM ELEM1 CONC1 ELEM2 CONC2 ELEM3 CONC3 ELEM4 CONC4 ELEM5 CONC5 ELEM6 CONC6');
        sources(false);fp(arg+4,num('OXTHI','um',mesh().ox,1e5));call('DEPOS');break;
      case 'ETCH':
        check('OXTHI SIDIS');
        if(!!p.OXTHI===!!p.SIDIS)fail('VALUE','OXTHI / SIDIS');
        if(p.OXTHI){ip(flag,3);fp(arg,num('OXTHI','um',0,mesh().ox))}
        else fp(arg+4,num('SIDIS','um',0,mesh().dx*(mesh().n-mesh().no-3)));
        const removed=p.SIDIS?fp(arg+4):0;
        call('ETCH');interfaceShift+=removed;break;
      case 'PRINT':case 'PLOT':
        {
          captureRecord();const r=snapshot();
          if(step.cmd==='PRINT')printProfile(r);
          else{
            check('PAPER SCREEN FULL-L FULL-R W-LEFT W-RIGHT NEW WHENLAST OVERWRT PLOTFIL');
            plotInput(r);
            if(r.output.last&&step!==lastStep)r.output.screen=false;
            if(index<lastPlot||r.output.paper||r.output.screen&&!summary)plotProfile(r,index<lastPlot);
          }
          // Sweeps return one set of scalar metrics, never the earlier plots.
          if(memo)plots.length=0;
          plots.push(r);dirty=false;continue;
        }
      default:fail('COMMAND',step.cmd);
    }
    dirty=true;
    if(['SUBSTR','STAT-R','STAT-R/W','DATA'].includes(step.cmd)&&ip(0x749a8)&&!/high-temperature/i.test(p.MODE||'')){
      if(frames.length)experiment++;
      clock=0;gas='';frame(step.cmd);
    }else if(['DEPOSIT','ETCH','IMPLANT'].includes(step.cmd))frame(step.cmd);
    if(watch){
      const after=monitored(),x=watch.threshold;
      stopped=x!=null&&before.oxide!==after.oxide&&(before.oxide-x)*(after.oxide-x)<=0;
      const warning=after.value==null?'NODE':times.length>=5000?'LIMIT':'';
      progress(index,steps.length,step.cmd,{op:{cmd:step.cmd,line,before,after,times:times.slice(),warning,stopped}});
      if(stopped)break;
    }
  }
  if(!grid&&!ip(0x749a8))fail('GRID');
  if(dirty||!plots.length){captureRecord();if(memo)plots.length=0;plots.push(snapshot())}
  if(report.COMMAND||report['PRO-PAR']||report.RESULTS){
    const lines=['ICECREM 4.3',title];
    if(report.COMMAND)lines.push(source);
    if(report['PRO-PAR'])lines.push(...steps.map(s=>s.line+' '+s.cmd+' '+Object.entries(s.p).map(([k,v])=>k+'='+v).join(' ')));
    if(report.RESULTS)for(const r of plots){
      lines.push('Line '+r.line+'  SiO2 [um] '+r.ox,'nodes '+r.x.length+'  dx [um] '+r.dx);
      if(r.electric)lines.push('Xj [um] '+r.electric.junctions.join(' '),'Rs [Ohm/sq] '+r.electric.sheet.join(' '),'Vth Al n+ p+ [V] '+r.electric.vth.join(' '));
    }
    saved.push({name:'document.txt',kind:'document',text:lines.join('\r\n')});
  }
  plots.forEach((plot,i)=>{
    const e=frames[plot.frameCount-1];if(e)(e.plots??=[]).push(i);
  });
  return {plots,saved,stopped,executed,resets,frames,truncated:stepCount>frameLimit,frameLimit};
}

// Keep each replay independent, including material constants. Use the original
// search and sensitivity routines on the final state of the selected prefix.
function simulate(source,files={},progress=()=>{},kernelFactory=iceKernel,record=null,watch=null,compact=false,parameters=null){
  files=Object.fromEntries(Object.entries(files).map(([k,v])=>[inputPath(k),v]));
  const expand=typeof module!=='undefined'?require('./macros'):expandICE;
  const expanded=expand(source,files,inputPath);
  const macroLog=expanded.calls.map(({file,depth,number})=>({file,depth,number}));
  source=expanded.text;
  const kernel=kernelFactory(),{I,F,invoke}=kernel;
  const params=[], commands=[],rows=source.replace(/^\uFEFF/,'').split(/\r?\n/);
  let cmd,study,stop=false;
  const marked=/("[^"]*")|([\w/-]+)(\s*=\s*)([-+]?(?:\d+\.?\d*|\.\d+)(?:[eEdD][-+]?\d+)?)([^\s"\[]*)\[S\]/gi;
  function recipe(values,end=rows.length,keep=false){
    let j=0;
    return rows.slice(0,end).map((row,i)=>{
      if(/^\s*[#!*]/.test(row))return row;
      const c=row.trim().match(/^([A-Za-z][-\w/]*)\b(?!\s*=)/);
      if(c){
        cmd=c[1].toUpperCase();
        if(cmd==='END')stop=true;
        if(!values&&!stop){
          study=null;
          if(['SENSITIV','OPTIMIZE'].includes(cmd)){
            study={cmd,line:i+1,p:{},count:params.length};commands.push(study);
          }
        }
      }
      if(stop||cmd==='COMMENT')return row;
      if(!values&&study)for(const m of row.matchAll(/([\w/-]+)\s*=\s*(?:"([^"]*)"|([^\s"]+))/g))study.p[m[1].toUpperCase()]=m[2]??m[3];
      return row.replace(marked,(all,quote,key,sep,x,unit)=>{
        if(quote)return all;
        if(!values)params.push({line:i+1,key,cmd,unit,x:Number(x.replace(/[dD]/,'e'))});
        return key+sep+(values?.[j++]??x)+unit+(keep?'[S]':'');
      });
    }).join('\n');
  }
  const plain=recipe(null);
  const initial=commands.length?I.slice():null;
  const result=processFlow(plain,files,progress,()=>kernel,record,watch,null,compact?2048:50000,parameters);
  if(record)return result;
  result.studies=[];
  result.macros=macroLog;
  if(macroLog.length){
    I[0x670c0/4]=1;
    result.macroExit=kernel.io.macroStep(99,{dispatch:invoke});
    result.macroMessage=kernel.io.text().trim();
  }
  if(watch&&result.stopped)return result;
  let first=0;
  const pending=[];
  for(const {cmd,line,p,count} of commands){
    const fail=(key,info)=>{throw Error([line,key,info].join('|'))};
    const sens=cmd==='SENSITIV';
    for(const k in p)if(!('CLEAR SILENT '+(sens?'DO':'PROFILE OXTHI GATE VTH GLOBAL ACCUR SIGNIF MXSTEP')).split(' ').includes(k))fail('KEY',k);
    const yes=k=>/^true$/i.test(p[k]);
    for(const k of ['DO','SILENT','CLEAR','GLOBAL'])if(k in p&&!/^(true|false)$/i.test(p[k]))fail('VALUE',k);
    const selected=params.slice(first,count),n=selected.length;
    const offset=first;
    if(yes('CLEAR'))first=count;
    if(sens&&'DO'in p&&!yes('DO')||!n&&yes('CLEAR'))continue;
    if(!n||n>20||selected.some(v=>!v.x))fail('VARIED','[S]');
    const start=selected.map(v=>v.x);
    function render(vector,end,keep=false){
      const all=params.map(v=>v.x);
      all.splice(offset,n,...vector);
      stop=false;
      return recipe(all,end,keep);
    }

    function trial(vector,until=line){
      I.set(initial);
      return processFlow(render(vector,until-1),files,()=>{},()=>kernel,null,null,null,0).plots.at(-1);
    }
    const base=trial(start);
    const study={cmd,line,params:selected};
    if(sens){
      if(!base.electric||base.electric.flags)fail('MODEL','SESTRT');
      I[0x670c4/4]=1;I[0x670cc/4]=1;I[0x75414/4]=n;I[0x76ca0/4]=1;
      invoke('SESTRT',[]);
      const a=0x75410/4,b=0x76db0/4;
      const saved=I.slice(a,b);
      for(let j=0;j<n;j++){
        if(!yes('SILENT'))progress(j,n,cmd);
        const vector=start.slice();vector[j]*=1.05;
        const v=trial(vector);
        if(!v.electric||v.electric.flags||v.electric.junctions.length!==base.electric.junctions.length||v.electric.sheet.length!==base.electric.sheet.length)fail('MODEL',selected[j].key);
        I.set(saved,a);I[0x670c8/4]=0;I[0x670c4/4]=1;I[0x90000/4]=0;
        invoke('SENSIT',[0x90000]);saved.set(I.subarray(a,b));
      }
      if(I[a]!==7||I[0x76d50/4])fail('MODEL','SENSIT');
      invoke('SENSIT',[0x90000]);
      study.metrics=base.electric.values.map((value,m)=>({
        name:m<24?(base.curves[m>>2]?.symbol||'')+' '+['Cs','Cs act','Q','Q act'][m%4]:
          ['SiO₂','Vth Al','Vth n⁺','Vth p⁺'][m-24]??(m<28+base.electric.junctions.length?'Xj '+(m-27):'R□ '+(m-27-base.electric.junctions.length)),
        value,coeff:start.map((_,j)=>F[0x756ac/4+(m+1)*20+j+1])
      })).filter((r,m)=>r.value&&m<40);
    }else{
      const val=(key,def,unit='')=>{
        if(!(key in p))return def;
        const raw=p[key].replace(/[µμ]/g,'u');
        const v=unit==='um'&&/nm$/i.test(raw)?Number(raw.slice(0,-2).replace(/[dD]/,'e'))/1000:
          Number(raw.replace(new RegExp(unit+'$','i'),'').replace(/[dD]/,'e'));
        if(!Number.isFinite(v))fail('VALUE',key);
        return v;
      };
      const accuracy=val('ACCUR',.01),signif=val('SIGNIF',.001*accuracy),limit=val('MXSTEP',40);
      const oxide=val('OXTHI',null,'um'),vth=val('VTH',null,'V');
      const gate=['al','n-poly','p-poly'].indexOf((p.GATE||'Al').toLowerCase().replace('aluminium','al'));
      if(!(limit>=1&&limit<=500&&Number.isInteger(limit)&&accuracy>0&&signif>=0&&gate>=0&&(oxide===null||oxide>0)))fail('VALUE',cmd);
      const profile=p.PROFILE?!/^false$/i.test(p.PROFILE):oxide===null&&vth===null;
      if(profile&&!/^(true|active|total)$/i.test(p.PROFILE||'true'))fail('VALUE','PROFILE');
      if(!profile&&oxide===null&&vth===null)fail('TARGET',cmd);
      pending.push({line,score});
      if(yes('GLOBAL')&&commands.some(c=>c.cmd==='OPTIMIZE'&&c.line>line))continue;
      const goals=pending.splice(0);
      function score(r){
        let err=-1;
        const add=x=>{err=err<0?Math.abs(x):Math.hypot(err,x)*Math.SQRT1_2};
        if(profile){
          const refs=r.refs.filter(c=>! /^(total|active)$/i.test(p.PROFILE)||c.active===/^active$/i.test(p.PROFILE));
          if(!refs.some(c=>c.x.some(x=>x>=r.x[0]&&x<=r.x.at(-1))))fail('TARGET','REFFIL');
          let idx=0;
          I[0x6d438/4]=refs.length;
          refs.forEach((c,k)=>{
            if(!r.curves.some(v=>v.symbol===c.symbol))fail('TARGET',c.symbol);
            I[0x6d3e0/4+k]=c.active?-c.id:c.id;
            F.set(c.x,0x69b14/4+idx);F.set(c.y,0x6a168/4+idx);
            idx+=c.x.length;I[0x6d408/4+k]=idx;
          });
          F[0x90000/4]=-1;I[0x90004/4]=0;
          invoke('ANPASS',[0x90000,0x90004]);
          if(I[0x90004/4]||!Number.isFinite(F[0x90000/4]))fail('TARGET','REFFIL');
          add(F[0x90000/4]);
        }
        if(oxide!==null)add((r.ox-oxide)/oxide);
        if(vth!==null){
          if(r.electric?.vth[gate]==null)fail('TARGET','VTH');
          add((r.electric.vth[gate]-vth)/Math.max(Math.abs(vth),.01));
        }
        return err;
      }
      const opt=kernelFactory(),f=opt.F,i=opt.I;
      i[0x75414/4]=n;i[0x76ca0/4]=1;i[0x69838/4]=3;
      // OPTIM stores its directions in REAL*4. Scale before rounding, just
      // as the flat ICE export does. Keep the UI vectors in the input units.
      const factors=selected.map(({unit})=>({nm:.001,ev:.001,s:1/60,h:60}[unit.toLowerCase()]??1));
      f.set(start.map((v,k)=>v*factors[k]),0x755c0/4);f[0x69a70/4]=accuracy;f[0x69a78/4]=signif;f[0x69a7c/4]=limit;
      study.accuracy=accuracy;study.history=[];
      let x=start;
      for(let j=0;j<=limit;j++){
        if(!yes('SILENT'))progress(j,limit+1,cmd);
        let error;
        try{
          let sum=0;
          for(const goal of goals){
            const r=goal.line===line&&!j&&goals.length===1?base:trial(x,goal.line);
            sum+=goal.score(r)**2;
          }
          error=Math.sqrt(sum/goals.length);
        }
        catch(e){if(!j||!/\|(VALUE|MODEL|GRID|TARGET)\|/.test(e.message))throw e;error=1e15}
        const entry={x,error};
        study.history.push(entry);
        if(!j||error<study.best.error)study.best=entry;
        if(!yes('SILENT'))progress(j,limit+1,cmd,{error,best:study.best.error});
        i[0x755b0/4]=j;f[0x76a10/4]=error**2;i[0x755b4/4]=1;i[0x90000/4]=i[0x90004/4]=0;
        opt.invoke('OPTIM',[0x90000,0x90004]);
        // OPTIM keeps 1-based direction columns in a 20-word leading dimension.
        const direction=i[0x7e5b0/4];
        entry.optim={direction,counter:i[0x7e5ac/4],storedError:f[0x7e500/4],
          scale:Array.from(f.slice(0x7e508/4,0x7e508/4+n)),
          delta:Array.from(f.slice(0x7e55c/4,0x7e55c/4+n)),
          step:Array.from({length:n},(_,k)=>f[0x85330/4+20*(k+1)+direction]),
          stop:i[0x90000/4],bounds:i[0x90004/4]};
        if(i[0x90000/4]||error<=accuracy)break;
        x=Array.from(f.subarray(0x769c0/4,0x769c0/4+n),(v,k)=>v/factors[k]);
      }
      study.source=render(study.best.x,rows.length,true);
    }
    result.studies.push(study);
  }
  return result;
}
if(typeof module!=='undefined')module.exports=simulate;
