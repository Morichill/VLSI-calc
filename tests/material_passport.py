"""Check the material packet independently and transfer it between clean projects."""
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


def verify(report):
    packet = report['packet']
    assert packet['format'] == 'VLSI.material-packet/1'
    assert report['pressurePa'] == 100000
    assert packet['left']['revision'] == 1 and packet['right']['revision'] == 2
    assert packet['left']['phases'][0]['properties'][0]['unit'] == 'g/cm^3'
    values = {row['kind']: row for row in report['rows']}
    thermal = values['thermalConductivity']
    assert thermal['unit'] == 'W/(m*K)' and thermal['coverage'] == [300, 500]
    assert [thermal[k] for k in ('old', 'current', 'delta')] == [120, 115, -5]
    assert math.isclose(values['density']['delta'], 1.8)
    assert report['transitions'][0]['delta'] == 3
    return packet


def manual(packet):
    from science import studio
    fixtures = json.dumps(packet).encode()
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#materials')
        p.click('#sharedMaterialPassport')
        assert '115' in p.inner_text('#materialPassportProperties')
        assert 'diamond → liquid' in p.inner_text('#materialPassportTransitions')
        p.click('#materialPassportSave')
        original = p.evaluate('projectState()')
        assert original['routes'][0]['materialPassport'] == packet

        wrong = json.loads(fixtures)
        wrong['right']['phases'][0]['properties'][0]['unit'] = 'GPa'
        p.locator('#sheetFile').set_input_files({
            'name': 'bad.json', 'mimeType': 'application/json', 'buffer': json.dumps(wrong).encode()})
        p.wait_for_function("document.querySelector('#sheetError').textContent.includes('.unit')")
        assert p.locator('#sheetError').inner_text() == 'right.phases[0].properties[0].unit'
        assert p.is_disabled('#sheetJSON') and not p.locator('#materialPassportSummary').count()
        assert p.evaluate('projectState().routes[0].materialPassport') == packet
        p.locator('#sheetFile').set_input_files({'name': 'valid.json', 'mimeType': 'application/json', 'buffer': fixtures})
        p.wait_for_selector('#sheetJSON:enabled')
        with p.expect_download() as save:
            p.click('#sheetJSON')
        payload = save.value.path().read_bytes()
        assert json.loads(payload) == packet
        original['name'] = 'Project A'
        p.on('dialog', lambda d: d.accept())
        assert p.evaluate('x=>hydrate(JSON.stringify(x))', original)
        p.click('#materials')
        p.click('#sharedMaterialPassport')
        assert json.loads(p.input_value('#materialPassport_spec')) == packet

    with studio() as p:
        target = p.evaluate('JSON.parse(JSON.stringify(projectState()))')
        target['name'] = 'Project B'
        assert 'materialPassport' not in target['routes'][0]
        p.on('dialog', lambda d: d.accept())
        assert p.evaluate('x=>hydrate(JSON.stringify(x))', target)
        p.select_option('#lang', 'en')
        p.click('#research')
        p.click('#materialPassportLab')
        p.locator('#sheetFile').set_input_files({'name': 'material-packet.json', 'mimeType': 'application/json', 'buffer': payload})
        p.wait_for_selector('#sheetJSON:enabled')
        p.click('#materialPassportSave')
        assert p.evaluate('projectState().routes[0].materialPassport') == packet
        packet['temperatureK'] = 550
        p.fill('#materialPassport_spec', json.dumps(packet))
        assert not p.locator('#materialPassportSummary').count()
        p.click('#sheetRun')
        assert 'Outside tabulated range' in p.inner_text('#materialPassportProperties')
        assert '115' not in p.inner_text('#materialPassportProperties')
        p.click('#materialPassportSave')
        assert p.evaluate('projectState().routes[0].materialPassport.temperatureK') == 550
        assert original['routes'][0]['materialPassport']['temperatureK'] == 400


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder)/'comparison.json'
        subprocess.run(['node', 'tests/material_passport.cjs', str(result)], check=True)
        packet = verify(json.loads(result.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        manual(packet)
    print('Independent material values and source packet verified')
