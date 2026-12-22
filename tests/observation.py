from science import studio
import json

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        for light,section,name,start in [(True,'nano','photoSpectrum',5110),(False,'devicePhysics','pulseHeat',5310)]:
            p.click('#'+section)
            p.click('#'+name+'Lab')
            for i in range(20 if lang=='ru' else 1):
                p.select_option('#'+name+'_mode',str(i))
                if lang=='en':
                    key='band' if light else 'exposure'
                    option=2 if light else float(p.input_value('#pulseHeat_off'))*.01
                    p.fill('#'+name+'_'+key,str(option))
                p.click('#sheetRun')
                assert p.is_visible('#obsBlank') and p.is_disabled('#obsSave'),(i,p.inner_text('#sheetError'))
                with p.expect_download() as out:p.click('#obsBlank')
                lines=out.value.path().read_text().splitlines()
                assert len(lines)>=3 and all(row.endswith(',') for row in lines)
                values=[lines[0]+'0.1',lines[len(lines)//2]+'0.3',lines[-1]+'0.2'] if light else ['0,310','1,305','2,300']
                if lang=='en' and not light:
                    values=[lines[0]+'310',lines[len(lines)//2]+'305',lines[-1]+'300']
                p.fill('#'+name+'_data','\n'.join(values))
                p.click('#sheetRun')
                p.click('#obsGrid')
                assert p.locator('#obsStudy tbody tr').count()==3
                assert p.is_disabled('#obsSave')
                for k,v in [('Sample','S'),('Device','lab'),('Date','2026-01-02'),('Limit','0')]:p.fill('#obs'+k,v)
                assert p.is_enabled('#obsSave'),(i,p.inner_text('#obsState'))
                with p.expect_download() as out:p.click('#obsSave')
                v=json.loads(out.value.path().read_bytes())
                assert len(v['meshStudy'])==3 and v['meshStudy'][0]['change'] is None
                assert abs(v['meshStudy'][0]['score']-v['score'])<1e-10
                assert v['id']==start+i*10 and not v['within'] and v['score']>0
                p.fill('#obsLimit',str(v['score']*2))
                with p.expect_download() as out:p.click('#obsSave')
                assert json.loads(out.value.path().read_bytes())['within']
            p.click('#close')
print('40 observation templates, tolerance and localization OK')
