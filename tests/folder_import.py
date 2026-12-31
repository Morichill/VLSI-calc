"""Reproduce slow local disk reads without depending on OS timings."""
from science import studio


with studio() as p:
    p.set_default_timeout(60000)
    state = p.evaluate("""async () => {
        const before=docs.slice();
        let resume;
        const wait=new Promise(resolve=>{resume=resolve});
        let reads=0;
        const list=Array.from({length:80},(_,i)=>({
          name:'old'+i+'.ice',size:1024,
          arrayBuffer:async()=>{reads++;await wait;return new TextEncoder().encode('PLOT')}
        }));
        const task=importRoutes(list);
        const progress=$('importProgress').max;
        $('cancelImport').click();
        resume();
        await task;
        return {progress,reads,unchanged:docs.length===before.length&&docs[active]===before[active],modal:$('dialog').open};
    }""")
    assert state['progress']==80 and 1<=state['reads']<=4
    assert state['unchanged'] and not state['modal'], state
    data=p.evaluate("""async () => {
        const file=name=>({name,size:1,arrayBuffer:async()=>{throw Error('read started')}});
        try{await fileList([file('ONE.ice'),file('one.ice')])}
        catch(error){return error.message}
    }""")
    assert data=='one.ice', data
    limits=p.evaluate("""async () => {
        let busy=0,peak=0;
        const input=Array.from({length:12},(_,i)=>({
            name:'data'+i+'.ref',size:3*1024*1024,
            arrayBuffer:async()=>{
                peak=Math.max(peak,++busy);
                await Promise.resolve();
                busy--;
                return new TextEncoder().encode(String(i));
            }
        }));
        const result=await fileList(input);
        return [peak,Object.keys(result).length,result['data11.ref']];
    }""")
    assert limits==[1,12,'11'], limits
    p.evaluate("""async () => {
        let resume;
        const old=importProject({name:'slow.vlsi',text:()=>new Promise(r=>{resume=r})});
        const project=projectState();
        project.name='Latest';
        await importProject(new File([JSON.stringify(project)],'latest.vlsi'));
        project.name='Stale';
        resume(JSON.stringify(project));
        await old;
    }""")
    assert p.evaluate("projectName")=='Latest'
    p.wait_for_function('!worker&&current')
    p.evaluate("""async () => {
        const input=Array.from({length:80},(_,i)=>new File([
            'GRID DXSI=.01 XMAX=1\\nSUBSTR ELEM=Boron CONC=1e15\\nPLOT'
        ],'run-'+String(i).padStart(3,'0')+'.ice'));
        await importRoutes(input);
    }""")
    p.wait_for_function("docs.length===81&&!worker&&current&&active===1")
    assert p.evaluate("docs.at(-1).name==='run-079.ice'&&!$('dialog').open")
    print('Cancelled folder, collision before I/O, bounded batches, stale project and 80 routes passed')
