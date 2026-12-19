"""Transport dialogs and the damage-to-TED file exchange."""
from sheets_lab import studio
with studio() as p:
    for lang in ['en','ru','zh']:
        p.select_option('#lang',lang)
        p.click('#transport')
        for key in 'fick variableD mutual pairFlow ivBalance ted clusters activate segregation fastPaths furnace ambient deal massoud locos rta laserMelt homo hetero regrow mbe epiCvd carbonize'.split():
            p.click('#'+key+'Lab')
            assert p.is_enabled('#sheetJSON'),(lang,key,p.inner_text('#sheetError'))
            assert p.inner_text('#dialogTitle')==p.inner_text('#'+key+'Lab')
            assert p.locator('.labMenu [aria-current=page]').count()==1
        p.click('#close')
    p.click('#implants')
    p.click('#damageLab')
    with p.expect_download() as dl:p.click('#sheetJSON')
    path=dl.value.path()
    assert path.stat().st_size<=48000
    p.click('#close')
    p.set_viewport_size({'width':390,'height':800})
    p.click('#transport')
    p.click('#tedLab')
    assert p.get_attribute('#sheetFile','accept')=='.json'
    p.set_input_files('#sheetFile',path)
    p.wait_for_function("document.querySelector('#ted_data').value.includes('damage_eV') && !document.querySelector('#sheetJSON').disabled")
    assert p.is_enabled('#sheetCSV')
print('20 transport labs in three languages and damage JSON import passed')
