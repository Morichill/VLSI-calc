"""Check cold/warm isolation and the optimized representations against simple oracles."""
from science import studio

with studio() as p:
    p.evaluate(r"""()=>{
      files={};
      selectPreset('','GRID DXSI=.01 XMAX=2\nSUBSTR ELEM=B CONC=1e15 ORNT=111\nOXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=10\nPLOT');
    }""")
    p.wait_for_function('()=>!worker&&!!idleSolver&&!!current')
    assert p.evaluate(r"""async()=>{
      const ready=async()=>{while(worker)await new Promise(resolve=>setTimeout(resolve,10))};
      const first=idleSolver,source=$('editor').value;
      const numeric=()=>JSON.stringify(result.plots.map(p=>[p.ox,p.x,p.curves,p.electric]));
      const baseline=numeric();
      selectPreset('',source.replace('TIME=10','TIME=1'));
      if(worker!==first)return false;
      await ready();
      if(numeric()===baseline)return false;
      selectPreset('',source);await ready();
      if(numeric()!==baseline||idleSolver!==first)return false;
      run();cancel();
      if(worker||idleSolver)return false;
      selectPreset('',source);await ready();
      if(!idleSolver||idleSolver===first||numeric()!==baseline)return false;
      const second=idleSolver;
      selectPreset('',source.replace('DXSI=.01','DXSI=-1'));await ready();
      if(!lastError||idleSolver)return false;
      selectPreset('',source);await ready();
      return !!idleSolver&&idleSolver!==second&&numeric()===baseline;
    }"""
    )
    assert p.evaluate(r"""async()=>{
      const requireMatch=ok=>{if(!ok)throw Error('representation mismatch')};
      for(const prisms of [true,false]){
        const g=structuredMesh({width:4,length:2,oxide:.1,depth:2,nx:10,ny:3,nz:4,amplitude:.07,prisms,refine:true});
        const records=g.elements.slice().sort((a,b)=>a.type-b.type||a.tag-b.tag)
          .map(({type,tag,id},i)=>[i+1,type,2,tag,tag,...id].join(' '));
        requireMatch(gmshText(g).endsWith(records.join('\n')+'\n$EndElements\n'));
      }
      for(const n of [31,32,33,63,64,65,240]){
        const pool=Array.from({length:n},(_,i)=>({scores:[i%11,i%7,i%5],violation:i%4?0:1}));
        const ranked=rsRank(pool);
        for(const b of ranked){
          const better=pool.filter(a=>a.violation<b.violation||(a.violation===b.violation&&
            a.scores.every((s,i)=>s<=b.scores[i])&&a.scores.some((s,i)=>s<b.scores[i])));
          requireMatch(b.rank===1+Math.max(0,...better.map(a=>a.rank)));
        }
      }
      const card={...matTemplates.get('Si.diamond'),code:'Test'};
      let rejected=0;
      for(const book of [[card,{...card,formula:'Ge'}],Array(201).fill(card)]){
        try{readMaterials(book)}catch{rejected++}
      }
      requireMatch(rejected===2);
      const files={'m.mac':'#@param t:number\nOXIDIZE TIME={{t}}'};
      const src='MACRO FILE=m.mac T=1\nMACRO FILE=m.mac T=2';
      const a=expandICE(src,files,iceKey);
      files['m.mac']+='\nPLOT';
      requireMatch(a.text==='OXIDIZE TIME=1\nOXIDIZE TIME=2'&&expandICE(src,files,iceKey).lines.length===4);
      const rows=[{t:0,L:0},{t:1,L:1}];
      for(const n of [0,6,7,8,16]){
        const entry={stamp:'x',hypothesis:'<α>',notes:'&',rows,conditions:{T:300}};
        const r={...entry,D:1,L:1,input:{title:'X',hypothesis:'{L}'},sources:[],experiments:Array(n).fill(entry)};
        const text=await bookFile(r).text();
        requireMatch(text.endsWith(bookReport(r))&&!text.includes('<α>'));
      }
      return true;
    }""")
    p.wait_for_function('()=>!idleSolver',timeout=15000)
print('Warm solver reset, abort, failure and expiry, mesh order, Pareto, report, materials and macro checks passed')
