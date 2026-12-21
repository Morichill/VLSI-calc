"""Offline research plans, measured data round trips and protocol downloads."""
from science import studio
import json

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#research')
        p.click('#windowPlanLab')
        for i in range(20):
            p.select_option('#windowPlan_mode',str(i))
            assert p.is_enabled('#sheetJSON'),(i,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult svg polyline').count()==1
            with p.expect_download() as out:p.click('#wpHTML')
            text=out.value.path().read_text(encoding='utf8')
            assert 'AB=CD' in text and '<script' not in text and 'residual' in text
            with p.expect_download() as out:p.click('#sheetJSON')
            data=json.loads(out.value.path().read_bytes())
            assert data['topic']==i+1 and data['synthetic']
            assert text.count('<tr>')>=len(data['rejected'])+70
        with p.expect_download() as out:p.click('#wpBlank')
        lines=out.value.path().read_text(encoding='utf8').splitlines()
        assert len(lines)==71 and lines[0]=='topic,run,batch,A,B,C,D,y'
        csv='\n'.join([lines[0]]+[line+'3' for line in lines[1:]])
        p.set_input_files('#sheetFile',dict(name='answers.csv',mimeType='text/csv',buffer=csv.encode()))
        p.wait_for_function("document.querySelector('#windowPlan_data').value.length>100")
        with p.expect_download() as out:p.click('#sheetJSON')
        data=json.loads(out.value.path().read_bytes())
        assert not data['synthetic'] and data['rmse']<1e-8
        p.fill('#windowPlan_data',csv[:-1])
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.is_disabled('#wpHTML') and p.inner_text('#sheetError')
        p.click('#close')
print('60 offline research plans, HTML rejection lists and measured CSV round trips passed')
