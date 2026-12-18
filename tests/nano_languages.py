"""Exercise ten offline labs, optical coupling, spectrum upload and both exports."""
from science import studio
import json
import math

with studio() as p:
    def result():
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
        with p.expect_download() as dl:
            p.click('#sheetJSON')
        return json.loads(dl.value.path().read_text(encoding='utf8'))

    for lang,title in [('ru','Квантовая яма'),('en','Quantum well'),('zh','量子阱')]:
        p.select_option('#lang',lang)
        p.click('#nano')
        assert p.inner_text('#dialogTitle')==title
        for name in 'squareWell quantumCharge barrierStack wireDot filmLight yeeFilm photoCell stressFilm oxideAging metalLife'.split():
            p.click('#'+name+'Lab')
            assert p.inner_text('#dialogTitle')==p.inner_text('#'+name+'Lab')
            assert p.locator('.labMenu [aria-current=page]').count()==1
            assert p.is_enabled('#sheetJSON') and p.is_enabled('#sheetCSV'),(lang,name,p.inner_text('#sheetError'))
        p.click('#close')
    p.set_viewport_size({'width':390,'height':800})
    p.click('#nano')
    p.click('#yeeFilmLab')
    p.fill('#yeeFilm_w','650')
    p.click('#sheetRun')
    field=result()
    p.click('#photoCellLab')
    p.select_option('#photoCell_source','fdtd')
    p.click('#sheetRun')
    cell=result()
    assert cell['rows'][0]['l']==650
    assert math.isclose(cell['rows'][0]['absorbed'],field['absorbed'])
    assert 0<cell['Jsc']<field['absorbed']*1e17*1.602176634e-19
    assert math.isclose(cell['Jsc'],cell['Jph'])
    p.select_option('#photoCell_source','spectrum')
    p.set_input_files('#sheetFile',dict(name='flux.csv',mimeType='text/csv',buffer=b'450,1e14,2000\n700,2e14,1000'))
    p.wait_for_function("document.querySelector('#photoCell_data').value.startsWith('450,') && !document.querySelector('#sheetJSON').disabled")
    with p.expect_download() as dl:p.click('#sheetCSV')
    assert len(dl.value.path().read_text(encoding='utf8').splitlines())==3
print('Ten nano labs, three languages, FDTD to solar cell, small-screen spectrum and exports passed')
