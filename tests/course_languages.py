"""Smoke-test the new course ribbon and interactive affordances offline."""
from science import studio
from pathlib import Path
import json
with studio() as p:
    for language,title in [('ru','Каталог работ'),('en','Lab catalogue'),('zh','实验目录')]:
        p.select_option('#lang',language)
        p.click('#course')
        assert p.inner_text('#dialogTitle')==title
        p.fill('#guided_prediction','0.2')
        p.click('#sheetRun')
        assert p.is_enabled('#sheetJSON')
        for name in 'assignment explainFick simulators probeBench labBook rfeBridge platformLab replayLab'.split():
            p.click('#'+name+'Lab')
            assert p.inner_text('#dialogTitle')==p.inner_text('#'+name+'Lab')
            assert p.is_enabled('#sheetJSON'),(name,p.inner_text('#sheetError'))
        p.click('#close')
    p.click('#course')
    p.click('#probeBenchLab')
    p.click('#padHI')
    p.click('#padC')
    assert p.input_value('#probeBench_hi')=='C'
    p.fill('#probeBench_seed','769')
    p.click('#sheetRun')
    p.click('#explainFickLab')
    prev=p.inner_text('#fickPoint')
    p.locator('#sheetResult svg').first.click()
    assert p.inner_text('#fickPoint')!=prev
    p.click('#probeBenchLab')
    assert p.input_value('#probeBench_seed')=='769'
    p.click('#rfeBridgeLab')
    assert '100 nm' in p.inner_text('#sheetResult')
    sample=Path('../RFEStudio/examples/pin_si.optics.json')
    if sample.is_file():
        p.set_input_files('#rfeLoad',str(sample.resolve()))
        p.wait_for_function("document.getElementById('rfeBridge_data').value.includes('200300')")
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
print('Course languages, chart, contacts, seeds and RFE geometry passed')
