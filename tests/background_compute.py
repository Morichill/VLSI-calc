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
    with p.expect_download() as save:
        p.click('#writeMSH')
    text = save.value.path().read_text(encoding='utf8')
    expected = p.evaluate("""gmshText(structuredMesh({width:3,length:1,
        oxide:$('block_oxide').valueAsNumber/1000,depth:3,nx:20,ny:20,nz:19,
        amplitude:0,prisms:true,refine:true}))""")
    assert text == expected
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
print('Background mesh export, cancellation and seeded Pareto result passed')
