import csv,json,struct
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#research')
        p.click('#spaceLab')
        assert p.locator('#space_mode option').count()==20
        for i in range(20):
            p.select_option('#space_mode',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(i,p.inner_text('#sheetError'))
            assert '#1012' in p.inner_text('#spaceProbe')
        p.select_option('#space_mode','9')
        p.fill('#space_nx','0.3')
        p.fill('#space_speed','15')
        p.click('#sheetRun')
        with p.expect_download() as d:p.click('#spacePng')
        png=d.value.path().read_bytes()
        assert png[:4]==b'\x89PNG' and struct.unpack('>II',png[16:24])==(1260,820)
        p.click('#spacePlay')
        p.wait_for_function("document.querySelector('#spaceTime').value==='3'")
        p.locator('#spaceTime').press('Home')
        p.wait_for_function("document.querySelector('#spaceTime').value==='0'")
        p.locator('#spaceCanvas').click(position={'x':120,'y':150})
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['unit']=='K' and r['time_s']==0 and r['cursor']['i']>=0
        with p.expect_download() as d:p.click('#spaceNodes')
        rows=list(csv.DictReader(d.value.path().read_text(encoding='utf-8-sig').splitlines()))
        assert float(rows[r['cursor']['i']]['value'])==r['cursor']['A']
        with p.expect_download() as d:p.get_by_text('Пример JSON ↓' if lang=='ru' else 'Example JSON ↓' if lang=='en' else '示例 JSON ↓',exact=True).click()
        p.set_input_files('#spaceFile',dict(name='grid.json',mimeType='application/json',buffer=d.value.path().read_bytes()))
        p.wait_for_selector('#sheetJSON:enabled')
        p.fill('#space_data','{}')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
print('20 field slices, cursor, table, time playback, imports and PNG passed in RU/EN/ZH')
