"""Open all coating experiments offline, verify language changes, real upload and export."""
from sheets_lab import studio
import json
with studio() as p:
    for lang,title in [('ru','Адсорбция'),('zh','吸附'),('en','Adsorption')]:
        p.select_option('#lang',lang)
        p.click('#coatings')
        assert p.inner_text('#dialogTitle')==title
        for name in 'adsorb evaporate sputter cvd ald pecvd trench copper silicide cmp mbe epiCvd carbonize ebeamFilm magFilm columns porosity misfitNet'.split():
            p.click('#'+name+'Lab')
            assert p.inner_text('#dialogTitle')==p.inner_text('#'+name+'Lab')
            assert p.locator('.labMenu [aria-current=page]').count()==1
            assert p.is_enabled('#sheetJSON') and p.is_enabled('#sheetCSV'),(lang,name,p.inner_text('#sheetError'))
            if name=='adsorb':assert p.get_attribute('#adsorb_N','value')=='7e+18'
        p.click('#close')
    p.set_viewport_size({'width':390,'height':800})
    p.click('#coatings')
    p.click('#pecvdLab')
    p.set_input_files('#sheetFile',dict(name='ions.csv',mimeType='text/csv',buffer=b'10,1\n120,3'))
    p.wait_for_function("document.querySelector('#pecvd_data').value.endsWith('120,3') && !document.querySelector('#sheetJSON').disabled")
    with p.expect_download() as dl:p.click('#sheetJSON')
    assert json.loads(dl.value.path().read_text(encoding='utf8'))['energy']==92.5
    with p.expect_download() as dl:p.click('#sheetCSV')
    assert len(dl.value.path().read_text(encoding='utf8').splitlines())==82
    p.set_input_files('#sheetFile',dict(name='bad.txt',mimeType='text/plain',buffer=b'2 1\n10 -3'))
    p.wait_for_function("document.querySelector('#sheetError').textContent.length>0")
    assert p.is_disabled('#sheetCSV')
print('Eighteen coating labs, three languages, small screen, spectrum upload and exports passed')
