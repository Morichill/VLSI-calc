"""Exercise background mesh and Pareto calculation through their dialog controls."""
import json
from science import studio

with studio() as p:
    p.click('#profiles')
    p.click('#mesh3')
    for axis, value in [('nx', '20'), ('ny', '20'), ('nz', '19')]:
        p.fill('#block_' + axis, value)
        p.press('#block_' + axis, 'Tab')
    p.wait_for_selector('#writeMSH:enabled')
    p.evaluate("""()=>{const save=download;window.meshExportBytes=null;
        download=(name,content,type)=>{
            if(name==='mesh.msh'&&content instanceof Blob)window.meshExportBytes=content.size;
            save(name,content,type);
        }
    }""")
    with p.expect_download() as save:
        p.click('#writeMSH')
    text = save.value.path().read_text(encoding='utf8')
    expected = p.evaluate("""gmshText(structuredMesh({width:3,length:1,
        oxide:$('block_oxide').valueAsNumber/1000,depth:3,nx:20,ny:20,nz:19,
        amplitude:0,prisms:true,refine:true}))""")
    assert text == expected
    assert p.evaluate("window.meshExportBytes") == len(text.encode('utf8'))
    # Invalidate the pending export before its worker can reply.
    p.evaluate("""()=>{$('writeMSH').click();$('close').click()}""")
    p.click('#research')
    p.click('#tradeoffLab')
    p.fill('#tradeoff_size', '120')
    p.fill('#tradeoff_gen', '40')
    p.evaluate("""()=>{$('sheetRun').click();$('tradeoff_gen').value=41;
        $('tradeoff_gen').dispatchEvent(new Event('input',{bubbles:true}));$('sheetRun').click()}""")
    p.wait_for_selector('#sheetJSON:enabled')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['input']['gen'] == 41
    assert result == p.evaluate("""p=>({input:p,...researchSheets.tradeoffLab.run(p)})""", result['input'])
    p.wait_for_function("() => docs[active].seeds.tradeoff===123")
    assert p.evaluate("""async()=>{
        await new Promise(resolve=>setTimeout(resolve,350));
        const save=Storage.prototype.setItem;
        let writes=0;
        Storage.prototype.setItem=function(key,value){
            if(key===draftHeadKey)writes++;
            return save.call(this,key,value);
        };
        try{
            const ready=async()=>{
                while($('sheetJSON').disabled)await new Promise(resolve=>setTimeout(resolve,10));
                await new Promise(resolve=>setTimeout(resolve,350));
            };
            const currentDraft=()=>draftCopies(localStorage).copies[0].record.project;
            const saved=currentDraft();
            $('sheetRun').click();
            await ready();
            if(writes!==0||saved.routes[active].seeds.tradeoff!==123)return false;
            $('tradeoff_seed').value=124;
            $('sheetRun').click();
            await ready();
            return writes===1&&currentDraft().routes[active].seeds.tradeoff===124;
        }finally{Storage.prototype.setItem=save}
    }""")
print('Background mesh export, cancellation and seeded Pareto result passed')
