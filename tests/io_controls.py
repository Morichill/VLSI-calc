"""Offline regression checks for both profile CSV formats and recovery."""
from science import studio

with studio() as p:
    assert p.evaluate(r"""async()=>{
      const keys=Object.keys(units);
      for(const n of [510,511,512,513,2047,2048]){
        const x=Array.from({length:n},(_,i)=>i*.001);
        const electric=Object.fromEntries(keys.map(k=>[k,x]));
        const curve={symbol:'B',y:x,active:x.map(v=>-v)};
        const r={line:7,no:1,x,electric,curves:[curve]};
        const rows=['plot,line,material,depth_um,species,total_cm-3,active_cm-3'];
        const e=[['stage','depth_um',...keys].join(',')];
        x.forEach((v,i)=>{
          rows.push([1,7,i?'Si':'SiO2',v,'B',v,-v].join(','));
          if(i)e.push([1,v,...keys.map(k=>x[i-1])].join(','));
        });
        if(await profileCSV([r]).text()!==rows.join('\r\n'))return false;
        if(await profileCSV([r],true).text()!==e.join('\r\n'))return false;
        electric.flags=2;
        if(await profileCSV([r],true).text()!==e[0])return false;
      }
      return true;
    }"""
    )
    p.evaluate("""()=>{
        localStorage.setItem(draftLegacyKey,'not json');
        recovery=true;renderTabs();
    }""")
    p.click('#recover')
    assert p.is_visible('#dialog')
    assert p.is_disabled('#draftRestore')
    p.click('#close')
    assert p.evaluate("recovery&&localStorage.getItem(draftLegacyKey)==='not json'")
    p.click('#research')
    p.click('#simsSrpLab')
    p.set_input_files('#sheetFile',dict(name='too.csv',mimeType='text/csv',buffer=b'x'*48001))
    assert p.is_disabled('#sheetJSON') and '48' in p.inner_text('#sheetError')
    p.click('#close')
    p.wait_for_selector('#simsSrp_data',state='detached')
print('CSV block boundaries, draft integrity and SIMS input limit passed')
