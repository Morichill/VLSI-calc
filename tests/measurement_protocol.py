import csv
import io
import json
from pathlib import Path

from science import studio

spec = json.loads(Path('examples/devices/measurement-protocol.json').read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#measurementProtocolLab')
    summary = p.locator('#measurementProtocolSummary')
    assert 'Protocol complete' in summary.inner_text()
    report_bytes = export(p, '#sheetJSON')
    report = json.loads(report_bytes)
    assert report['conditions'] == spec and report['rows'][0]['residual'] == 1.5
    data = list(csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig'))))
    assert data[0]['unit'] == 'nm' and data[0]['calculationId'] == spec['model']['calculationId']
    p.locator('#sheetFile').set_input_files({'name': 'report.json', 'mimeType': 'application/json', 'buffer': report_bytes})
    p.wait_for_function("(saved) => document.querySelector('#measurementProtocol_spec').value === saved", arg=report_bytes.decode())
    assert json.loads(export(p, '#sheetJSON'))['conditions'] == spec
    p.fill('#measurementProtocol_spec', json.dumps({**spec, 'reference': None}))
    assert not summary.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert 'Unverified' in summary.inner_text() and 'Reference missing' in p.inner_text('#measurementProtocolBlockers')
    p.fill('#measurementProtocol_spec', json.dumps({k: v for k, v in spec.items() if k != 'instrument'}))
    p.click('#sheetRun')
    assert 'instrument' in p.inner_text('#sheetError')
    assert not summary.count() and p.is_disabled('#sheetCSV')
print('Measurement protocol UI, blockers, invalid input and JSON/CSV readers passed')
