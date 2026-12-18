from science import studio
from pathlib import Path
import json, math
with studio() as p:
    p.click('#course')
    p.click('#assignmentLab')
    def export():
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
        with p.expect_download() as dl:p.click('#sheetJSON')
        return json.loads(dl.value.path().read_text(encoding='utf8'))
    assert export()['solution'] is None
    solutions=[]
    for code in ('BSU-12','BSU-34'):
        p.fill('#assignment_code',code)
        p.select_option('#assignment_key','yes')
        p.click('#sheetRun')
        v=export()['solution']
        solutions.append(v)
        p.fill('#assignment_answer',str(v))
        p.click('#sheetRun')
        assert export()['total']==100
    assert solutions[0]!=solutions[1]
    p.fill('#assignment_order','GRID')
    p.fill('#assignment_curve','0 0\n25 .19\n100 .2')
    p.click('#sheetRun')
    assert export()['total']==40
    for k in ['task','submission']:
        with p.expect_download() as dl:p.click('#'+k+'File')
        x=json.loads(dl.value.path().read_text(encoding='utf8'))
        assert ('answer' in x)==(k=='submission') and 'solution' not in x
    p.fill('#assignment_D','-1')
    p.click('#sheetRun')
    assert p.is_disabled('#sheetJSON')
print('assignment passed')
