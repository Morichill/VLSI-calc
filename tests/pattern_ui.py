"""Exercise the 2-D laboratories with real browser downloads, offline."""
from science import studio
from maskLayout import fixture
import klayout.db as k
from pathlib import Path
import tempfile,json

with tempfile.TemporaryDirectory() as tmp,studio() as p:
    layout=k.Layout()
    fixture(layout)
    path=Path(tmp)/'mask.oas'
    layout.write(str(path))
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#lithography')
        if lang=='ru':
            p.set_input_files('#maskFile',path)
            p.wait_for_function("maskState.format==='OASIS'")
        for g,name in enumerate(['reticle2','projection2','resist2','direct2','transfer2']):
            p.click('#'+name+'Lab')
            prefix='#'+name+'_'
            for i in range(10):
                p.select_option(prefix+'mode',str(i))
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),(lang,name,i,p.inner_text('#sheetError'))
                assert p.locator('#patternMaps svg').count()==3
                assert p.locator('#patternWindow td').count()==35
            if g==0:
                p.select_option(prefix+'layout','layout')
                p.fill(prefix+'dx','50')
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
            if g==4:
                with p.expect_download() as out:p.click('#patternSave')
                relief=out.value.path()
                d=json.loads(relief.read_bytes())
                assert len(d['slices'])==9 and len(d['layers'][0]['rings'])>=2
                with p.expect_download() as out:p.click('#patternMarks')
                p.set_input_files(prefix+'markFile',out.value.path())
                p.wait_for_function("document.getElementById('transfer2_mark').value.length>0")
                p.set_input_files(prefix+'dataFile',relief)
                p.wait_for_function("document.getElementById('transfer2_layout').value==='json'")
                assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
                with p.expect_download() as out:p.click('#sheetCSV')
                assert len(out.value.path().read_text().splitlines())==66
        p.click('#close')
print('50 patterns × RU/EN/ZH, OASIS, relief, marks and CSV OK')
