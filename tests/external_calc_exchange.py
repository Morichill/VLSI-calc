"""Read the exported archive with an independent JSON reader and verify SI values."""
import json
import math
import sys
from pathlib import Path


def verify(raw):
    report = json.loads(raw)
    assert report['format'] == 'VLSI.external-archive/1' and report['origin'] == 'external'
    job = report['job']
    assert job['format'] == 'VLSI.external-job/1'
    assert job['control'] == 'resistor'
    assert job['solver'] == report['output']['solver'] == {'id': 'vlsi-resistor', 'version': '1.0.0'}
    assert report['output']['format'] == 'VLSI.external-output/1'
    values = {row['name']: (row['unit'], row['value']) for row in job['inputs']}
    v, r = values['voltage'][1], values['resistance'][1]
    expected = {'current': ('A', v/r), 'power': ('W', v*v/r)}
    assert {row['name']: row['unit'] for row in job['outputs']} == {k: a[0] for k, a in expected.items()}
    for row in report['output']['values']:
        unit, value = expected.pop(row['name'])
        assert row['unit'] == unit and math.isclose(row['value'], value)
    assert not expected
    assert [(s['phase'], s['code']) for s in report['stages']] == [
        ('validated', 0), ('version', 0), ('process', 0), ('output', 0)]
    return report


if __name__ == '__main__':
    data = Path(sys.argv[1]).read_bytes()
    verify(data)
    if '--ui' in sys.argv:
        sys.argv = sys.argv[:1]
        from science import studio
        with studio() as p:
            p.select_option('#lang', 'en')
            p.click('#research')
            p.click('#externalCalcLab')
            p.click('#sheetRun')
            assert 'desktop app' in p.inner_text('#externalFailure')
            p.locator('#sheetFile').set_input_files({'name': 'archive.json', 'mimeType': 'application/json', 'buffer': data})
            p.wait_for_function("document.querySelector('#externalCalc_spec').value.includes('VLSI.external-archive/1')")
            p.click('#sheetRun')
            assert 'Archived external result' in p.inner_text('#externalResult')
            assert '0.002' in p.inner_text('#externalResult')
    print('Independent external archive and units verified')
