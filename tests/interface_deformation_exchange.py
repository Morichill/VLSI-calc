"""Verify exported connectivity and nodal displacements independently."""
import json
import math
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def verify(result, affine):
    assert result['format'] == 'VLSI.interface-deformation-result/1'
    assert result['coordinateUnit'] == 'um'
    spec = result['conditions']
    assert spec['displacementUnit'] == 'nm'
    assert spec['registration'] == {'method': 'project-xy', 'offset': [.5, -.25]}
    mesh = result['mesh']
    assert mesh['triangles'] == spec['region']['triangles']
    assert len(result['journal']) == len(mesh['points']) == len(spec['region']['points'])
    for i, (entry, original, deformed) in enumerate(zip(result['journal'], spec['region']['points'], mesh['points'])):
        assert entry['node'] == i
        x, y = original[0] + .5, original[1] - .25
        assert entry['registeredXYUm'] == [x, y]
        delta = [x*.1, y*.2, (x-y)*.5] if affine else [.1, -.2, .3]
        assert all(math.isclose(a+b, c, abs_tol=1e-12) for a, b, c in zip(original, delta, deformed))
        assert all(math.isclose(a, b, abs_tol=1e-12) for a, b in zip(delta, entry['deltaUm']))
        triangle = spec['surface']['triangles'][entry['triangle']]
        weights = entry['barycentric']
        assert math.isclose(sum(weights), 1.) and min(weights) >= 0
        for axis, target in enumerate([x, y]):
            assert math.isclose(sum(w*spec['surface']['points'][node][axis] for w, node in zip(weights, triangle)), target)
    for row in result['rows']:
        assert math.isclose(row['afterUm'], math.dist(mesh['points'][row['a']], mesh['points'][row['b']]))
        assert math.isclose(row['beforeUm'], .8)


def check_ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#research')
        p.click('#interfaceDeformationLab')
        assert p.locator('#interfaceOriginal polygon').count() == 6
        assert p.locator('#interfaceDeformed polygon').count() == 6
        assert p.locator('#interfaceDeformationThickness tbody tr td:last-child').all_text_contents() == ['0.8']*4
        initial = p.locator('#interfaceDeformed polygon').first.get_attribute('points')
        with p.expect_download() as save:
            p.click('#sheetJSON')
        exported = save.value.path().read_bytes()
        data = json.loads(exported)
        verify(data, False)
        p.locator('#sheetFile').set_input_files({'name': 'deformation.json', 'mimeType': 'application/json', 'buffer': exported})
        p.wait_for_function("(saved) => document.querySelector('#interfaceDeformation_spec').value === saved", arg=exported.decode())
        assert p.locator('#interfaceDeformed polygon').first.get_attribute('points') == initial
        spec = data['conditions']
        spec['surface']['displacement'] = [[100*x, 200*y, 500*(x-y)] for x, y in spec['surface']['points']]
        p.fill('#interfaceDeformation_spec', json.dumps(spec))
        assert not p.locator('#interfaceDeformationOverlay').count()
        p.click('#sheetRun')
        assert p.locator('#interfaceDeformed polygon').first.get_attribute('points') != initial
        with p.expect_download() as save:
            p.click('#sheetJSON')
        verify(json.loads(save.value.path().read_bytes()), True)
        spec['registration']['offset'] = [20, 0]
        p.fill('#interfaceDeformation_spec', json.dumps(spec))
        p.click('#sheetRun')
        assert 'outside surface' in p.inner_text('#sheetError')
        assert not p.locator('#interfaceDeformationOverlay').count() and p.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with TemporaryDirectory() as out:
        path = Path(out) / 'deformation.json'
        subprocess.run(['node', 'tests/interface_deformation.cjs', str(path)], check=True)
        verify(json.loads(path.read_bytes()), True)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        check_ui()
    print('Independent mesh reader verified connectivity, registration, weights, displacements and thickness')
