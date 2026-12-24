"""Use the imported measurement result and inspect the publication package independently."""
import json
from pathlib import Path
from science import studio

with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.set_input_files('#rawFile', Path('examples/training/private-profile.csv'))
    p.wait_for_function("() => $('measureImport_data').value.includes('Wafer-internal')")
    p.select_option('#measureImport_xu', '0.001')
    p.fill('#measureImport_wafer', '4')
    p.fill('#measureImport_die', '5')
    p.locator('details').filter(has_text='Data provenance').locator('summary').click()
    for field, value in {'author':'Fictional Operator','source':'D:/PrivateLab/source',
                         'date':'2026-01-15','license':'Classroom only'}.items():
        p.fill('#measureOrigin_'+field, value)
    assert p.locator('#trainingExport').count() == 0
    p.click('#sheetRun')
    p.click('#trainingExport summary')
    p.wait_for_selector('#trainingSave:enabled')
    preview = p.inner_text('#trainingPreview')
    assert 'metadata.author' in preview and 'wafer-1' in preview and '0.12' in preview
    assert 'Wafer-internal' not in preview
    with p.expect_download() as save:
        p.click('#trainingSave')
    raw = save.value.path().read_text(encoding='utf-8')
    report = json.loads(raw)
    assert not any(token in raw for token in ('Fictional Operator','PrivateLab','private-lab','Wafer-internal',
                                             'Die-internal','private-profile.csv','2026-01-15','Classroom only'))
    assert report['protocol']['units']['x'] == {'dimension':'length','sourceUnit':'nm','displayUnit':'um'}
    assert report['protocol']['conditions']['columns']['die'] == 5
    assert report['rows'][0]['source']['x'] == 120
    assert report['rows'][0]['display'] == {'x':.12,'y':2.5e18,'minus':1e16,'plus':1e16}
    assert report['rows'][1]['limit'] == '<'
    p.select_option('#trainingNames','remove')
    assert 'wafer-1' not in p.inner_text('#trainingPreview')
    p.select_option('#measureImport_xu','1')
    assert p.locator('#trainingSave').count() == 0
    assert 'Run the calculation' in p.inner_text('#measureUnitStatus')
    p.click('#sheetRun')
    p.click('#trainingExport summary')
    p.wait_for_selector('#trainingSave:enabled')
    assert '120' in p.inner_text('#trainingPreview')

print('Training publication preview, independent JSON inspection and stale result passed')
