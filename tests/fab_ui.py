from science import studio
import json

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#research')
        p.click('#fabLab')
        assert p.input_value('#fab_id')=='B10'
        p.fill('#fab_name','Test')
        p.click('#fab_save')
        assert '11 / 11' in p.inner_text('#fab_count'),p.inner_text('#sheetError')
        p.click('#fab_log button:first-child')
        p.fill('#fab_parents','B10')
        p.click('#fab_save')
        assert p.inner_text('#sheetError')
        p.click('#fab_new')
        p.fill('#fab_id','new')
        for k in ('no','name','value','start','end'):
            p.fill('#fab_'+k,'12')
        p.click('#fab_save')
        assert not p.inner_text('#sheetError'),p.inner_text('#sheetError')
        with p.expect_download() as out:p.click('#sheetJSON')
        raw=json.loads(out.value.path().read_bytes())
        assert len(raw)==12
        p.set_input_files('#fab_open',out.value.path())
        p.wait_for_selector('#fab_log button:nth-child(12)')
        with p.expect_download() as out:p.click('#fab_share')
        assert len(json.loads(out.value.path().read_bytes())['records'])==11
        p.click('#close')
print('Lot genealogy RU EN ZH OK')
