"""Check translated titles, initial models, localized decimal inputs and file import."""
from sheets_lab import studio
with studio() as p:
    for lang,heading in [('en','Ion beam'),('zh','离子束'),('ru','Пучок')]:
        p.select_option('#lang',lang)
        p.click('#implants')
        assert p.inner_text('#dialogTitle')==heading
        for key in 'beam ranges pearson target tilt channels bca damage erosion pulses'.split():
            p.click('#'+key+'Lab')
            assert p.is_enabled('#sheetJSON'),(lang,key,p.inner_text('#sheetError'))
            assert p.inner_text('#dialogTitle')==p.inner_text('#'+key+'Lab')
            assert p.locator('.labMenu [aria-current=page]').count()==1
        p.click('#close')
        for key in 'oxide kinetic grains domains xrd'.split():
            p.click('#chemLab')
            label=p.inner_text('#'+key+'Lab')
            p.click('#'+key+'Lab')
            assert p.is_enabled('#sheetJSON'),(lang,key,p.inner_text('#sheetError'))
            assert p.inner_text('#dialogTitle')==label
            if key=='xrd':
                p.set_input_files('#sheetFile',dict(name='xrd.csv',mimeType='text/csv',buffer=b'27, 0\n28.44, 100\n29, 0'))
                p.wait_for_function("document.querySelector('#sheetResult .labMetrics b:nth-of-type(1)')?.textContent.startsWith('5.43')")
            p.click('#close')
    p.set_viewport_size({'width':390,'height':800})
    p.click('#implants')
    p.click('#rangesLab')
    assert p.is_enabled('#sheetCSV')
    assert p.evaluate("labNumber(1e15)")== '1e15'
    assert p.evaluate("labNumber(.00001)")== '1e-5'
    with p.expect_download() as dl:p.click('#sheetCSV')
    assert len(dl.value.path().read_text().splitlines())==32
print('15 labs in 3 languages and compact viewport passed')
