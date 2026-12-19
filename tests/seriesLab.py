from sheets_lab import experiment
import math
with experiment('seriesLab') as calc:
    r=calc()
    assert r['workers']==2 and len(r['rows'])==9
    q=calc(mode='log',a='20 80 3',b='1e12 1e14 3',memory=32)
    assert q['rows'][4]['A']==40 and q['rows'][4]['B']==1e13 and q['workers']==1
    assert len(calc(mode='zip')['rows'])==3
    calc(bad=True,b='1 2')
    calc(bad=True,b='1 2 3',ka='NONE')
from science import studio
import json
with studio() as p:
    p.click('#research')
    p.click('#seriesLabLab')
    p.fill('#seriesLab_memory','32')
    p.fill('#seriesLab_a','40 60 80 -1')
    p.click('#sheetRun')
    def export():
        with p.expect_download() as dl:p.click('#sheetJSON')
        result=json.loads(dl.value.path().read_text(encoding='utf8'))
        assert all('IMPLAN' in result['profile_ms'][str(v['n'])] for v in result['rows'] if v['state']=='ok')
        return result['rows']
    p.evaluate("""()=>{const panel=$('sheetResult');const obs=new MutationObserver(()=>{
      if(panel.textContent.includes('ok')){obs.disconnect();$('jobStop').click()}
    });obs.observe(panel,{childList:true});$('jobStart').click()}""")
    p.wait_for_function("document.getElementById('sheetResult').textContent.includes('ok') && !document.getElementById('jobStart').disabled")
    rows=export()
    assert rows[0]['state']=='ok' and rows[1]['state']=='pending'
    def finish(button):
        p.click(button)
        p.wait_for_function("!document.getElementById('jobStart').disabled",timeout=60000)
        return export()
    rows=finish('#jobStart')
    assert rows[0]['attempts']==1 and rows[2]['reused'] and rows[3]['state']=='failed',rows
    assert sum(v['state']=='ok' for v in rows)==9
    retry=finish('#jobRetry')
    assert all(v['attempts']==u['attempts']+int(u['state']=='failed') for u,v in zip(rows,retry))
    p.fill('#seriesLab_a','80')
    p.click('#sheetRun')
    assert finish('#jobStart')[0]['peak_cm3']==rows[2]['peak_cm3']
print('seriesLab 1331–1340 passed')
