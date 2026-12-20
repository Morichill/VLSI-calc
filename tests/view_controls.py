"""Check cancellation, paging and real pointer navigation in the portable UI."""
from science import studio
from pathlib import Path
import json

with studio() as p:
    p.click('#research')
    p.click('#seriesLabLab')
    p.fill('#seriesLab_memory','128')
    p.fill('#seriesLab_a',' '.join(str(i) for i in range(40,104)))
    p.click('#sheetRun')
    p.evaluate("""()=>{
      $('jobStart').click();
      $('jobCancel').click();
      $('jobStart').click();
    }""")
    p.wait_for_timeout(300)
    def export():
        with p.expect_download() as dl:p.click('#sheetJSON')
        return json.loads(dl.value.path().read_bytes())
    job=export()
    assert len(job['rows'])==192 and all(r['state']=='cancelled' for r in job['rows'])
    assert not job['profile_ms']
    p.click('#sheetRun')
    assert all(r['state']=='pending' for r in export()['rows'])
    p.click('#close')
    p.wait_for_selector('#jobStart',state='detached')
    p.evaluate("""()=>{
      docs[active].ledger=Array.from({length:51},(_,i)=>({date:'d',author:'a',line:i+1,old:'b',value:'<new>'}));
      journalDialog();
    }""")
    p.click('#editLog summary')
    for n in (51,26,1):
        if n!=51:p.click('#logOlder')
        assert p.text_content('#timeline').startswith('d · a · '+str(n)+'\n')
        assert not p.locator('#timeline new').count()
    assert p.is_disabled('#logOlder')
    p.click('#logNewer')
    assert '26' in p.text_content('#timeline')
    p.click('#close')
    for button,id in [('waferDesign','waferSketch'),('layerLab','crossView')]:
        p.click('#'+button)
        svg=p.locator('#'+id+' svg')
        initial=svg.get_attribute('viewBox')
        p.click('.svgNavigation [data-step="1"]')
        zoomed=svg.get_attribute('viewBox')
        assert zoomed!=initial
        svg.scroll_into_view_if_needed()
        box=svg.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+45,y+16,steps=5)
        p.mouse.up()
        assert svg.get_attribute('viewBox')!=zoomed
        p.click('.svgNavigation [data-step="0"]')
        assert svg.get_attribute('viewBox')==initial
        if button=='waferDesign':
            p.click('[data-die="1,1"]')
            assert '1,1' in p.text_content('#chipInfo')
        p.click('#close')
        p.wait_for_selector('#'+id,state='detached')
    p.click('#profiles')
    p.click('#seriesLab')
    p.evaluate("""()=>{
      for(let i=0;i<20;i++)$('holdRun').click();
    }""")
    assert p.is_disabled('#holdRun')
    assert p.evaluate('heldRuns.length')==64
    p.click('#clearRuns')
    assert not p.is_disabled('#holdRun')
print('Sweep cancellation, reset, paging, pointer pan, zoom and held profile limit passed')
