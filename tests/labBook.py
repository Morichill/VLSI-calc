from science import studio
from pathlib import Path
import json, math
with studio() as p:
    p.click('#course')
    p.click('#labBookLab')
    def export():
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
        with p.expect_download() as dl:p.click('#sheetJSON')
        return json.loads(dl.value.path().read_text(encoding='utf8'))
    p.fill('#labBook_notes','<script>alert(1)</script>')
    p.click('#sheetRun')
    p.click('#pinExperiment')
    a=export()
    assert not a['experiments'][0]['stale']
    p.fill('#labBook_T','1050')
    p.click('#sheetRun')
    b=export()
    assert b['L']>a['L'] and b['experiments'][0]['stale'] and b['experiments'][0]['rows']==a['rows']
    with p.expect_download() as dl:p.click('#bookHTML')
    html=dl.value.path().read_text(encoding='utf8')
    assert '<script>' not in html and html.count('<svg')==2 and '1050' in html and '1000' in html
    p.click('#labBookLab')
    assert export()['L']==b['L']
print('labBook passed')
