"""End-to-end offline transfer of an imported line section into a developed resist."""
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
    for lang,title in [('ru','Топология'),('zh','版图'),('en','Layout')]:
        p.select_option('#lang',lang)
        p.click('#lithography')
        assert p.inner_text('#dialogTitle')==title
        if lang=='ru':
            p.set_input_files('#maskFile',path)
            p.wait_for_function("maskState.format==='OASIS'")
            p.fill('#maskY','1')
            p.click('#maskApply')
        for name in 'maskEdit maskRules abbe photoFilm developCD eBeam wetSi ionEtch cycles maskLayout'.split():
            p.click('#'+name+'Lab')
            assert p.inner_text('#dialogTitle')==p.inner_text('#'+name+'Lab')
            assert p.locator('.labMenu [aria-current=page]').count()==1
            if name.startswith('mask'):
                assert p.locator('#maskDrawing').count() and not p.inner_text('#maskError')
                continue
            if name in ['abbe','photoFilm','developCD']:
                p.select_option('#'+name+('_illum' if name=='photoFilm' else '_mode'),'layout' if name=='abbe' else 'last')
                p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON') and p.is_enabled('#sheetCSV'),(lang,name,p.inner_text('#sheetError'))
            if name=='abbe':assert p.evaluate('lastAbbe.cuts.length')==3
            if name=='developCD':
                with p.expect_download() as dl:p.click('#sheetJSON')
                r=json.loads(dl.value.path().read_text(encoding='utf8'))
                assert len(r['rows'])==241 and r['rows'][-1]['x']==9
        p.click('#close')
    p.set_viewport_size({'width':390,'height':800})
    p.click('#lithography')
    p.click('#cyclesLab')
    assert p.is_enabled('#sheetCSV')
print('10 lithography tools, three languages and OASIS to resist passed')
