"""Verify equivalent measurement profiles and independent CSV and JSON readers."""
import csv
import json
from pathlib import Path
import subprocess
from science import studio

examples = Path('examples/units')

with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')

    def profile(file):
        p.set_input_files('#rawFile', examples/file)
        p.wait_for_function("(name) => $('measureImport_data').raw?.name===name", arg=file)

    def download(button):
        with p.expect_download() as save:
            p.click(button)
        return save.value.path()

    def report():
        return json.loads(subprocess.check_output(
            ['node', 'tests/profile_units.cjs', str(download('#measureUnitJSON'))]))

    profile('profile-um.csv')
    p.click('#sheetRun')
    micron = report()
    assert micron['units']['x']['sourceUnit'] == 'um'
    assert [r['display']['x'] for r in micron['rows']] == [0, .25, 1.8]

    profile('profile-m.csv')
    p.select_option('#measureImport_xu', '1000000')
    p.select_option('#measureImport_yu', '1e-6')
    assert p.locator('#measureUnitView').count() == 0
    assert 'Run the calculation' in p.inner_text('#measureUnitStatus')
    p.click('#sheetRun')
    view = p.inner_text('#measureUnitView')
    assert 'm → µm' in view and 'm⁻³ → cm⁻³' in view
    assert '0.25' in view and '1.8' in view
    meter = report()
    assert [r['display'] for r in meter['rows']] == [r['display'] for r in micron['rows']]
    assert [r['limit'] for r in meter['rows']] == ['', '', '<']

    with download('#measureUnitCSV').open(encoding='utf-8', newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert [float(r['x_display']) for r in rows] == [0, .25, 1.8]
    assert rows[-1]['x_source_unit'] == 'm' and rows[-1]['y_display_unit'] == 'cm^-3'
    assert float(rows[-1]['minus_display']) == 3e16 and rows[-1]['limit'] == '<'

    p.select_option('#measureImport_xu', '1')
    assert p.locator('#measureUnitJSON').count() == 0
    p.click('#sheetRun')
    assert report()['rows'][1]['display']['x'] == 2.5e-7

print('Unit-aware import, equal profiles, stale view, changed input and export passed')
