"""Independent MSH 2.2 round trip. Add --meshio for a second reader."""
import json
import math
import shlex
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def verify(path, external):
    spec = json.loads(Path('examples/exchange/mesh-assembly.json').read_bytes())
    lines = path.read_text(encoding='utf8').splitlines()

    def block(name):
        start = lines.index('$'+name)+1
        return lines[start:lines.index('$End'+name)]

    assert block('MeshFormat') == ['2.2 0 8']
    assert block('Comments') == ['lengthUnit=um', 'order=gmsh-1']
    physical = [shlex.split(s) for s in block('PhysicalNames')[1:]]
    expected = {(str(d), str(g['tag']), g['name'])
                for d, key in [(3, 'materials'), (2, 'surfaces')] for g in spec[key]}
    assert set(map(tuple, physical)) == expected
    assert len(physical) == int(block('PhysicalNames')[0]) == 6
    nodes = [[float(v) for v in s.split()[1:]] for s in block('Nodes')[1:]]
    assert nodes == spec['nodes']
    assert int(block('Nodes')[0]) == len(nodes)
    elements = [list(map(int, s.split())) for s in block('Elements')[1:]]
    assert int(block('Elements')[0]) == len(elements) == 10
    faces = {(len(f)-1, s['tag'], *f) for s in spec['surfaces'] for f in s['faces']}
    assert {(t, tag, *ids) for _, t, _, tag, _, *ids in elements if t in (2, 3)} == faces
    assert [row[1:] for row in elements if row[1] in (4, 6)] == [
        [6, 2, 11, 11, 1, 2, 3, 4, 5, 6], [4, 2, 22, 22, 4, 5, 6, 7]]
    if external:
        import meshio
        result = meshio.read(path)
        assert result.points.tolist() == nodes
        assert {(str(dim), str(tag), name) for name, (tag, dim) in result.field_data.items()} == expected
        assert result.cells_dict['wedge'].tolist() == [[0, 1, 2, 3, 4, 5]]
        assert result.cells_dict['tetra'].tolist() == [[3, 4, 5, 6]]


def ui(external):
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#research')
        p.click('#meshAssemblyLab')
        assert p.is_enabled('#assemblyExport')
        assert 'Si bulk' in p.inner_text('#assemblyCells')
        with p.expect_download() as save:
            p.click('#assemblyExport')
        with TemporaryDirectory() as out:
            path = Path(out)/'example.msh'
            save.value.save_as(path)
            verify(path, external)
        with p.expect_download() as save:
            p.click('#sheetJSON')
        report = json.loads(save.value.path().read_bytes())
        assert report['valid'] and math.isclose(report['totalVolume'], 2/3)
        assert report['volumeUnit'] == 'um³'

        def run(data):
            p.fill('#meshAssembly_spec', json.dumps(data))
            assert not p.locator('#assemblyCells').count()
            p.click('#sheetRun')

        spec = report['conditions']
        spec['cells'][1]['vertices'] = [5, 4, 6, 7]
        run(spec)
        assert 'Inverted' in p.inner_text('#assemblyCells')
        assert '0.16666' in p.inner_text('#assemblyCells') and p.is_disabled('#assemblyExport')
        spec['cells'][1]['vertices'] = [4, 5, 6, 7]
        spec['surfaces'].pop(2)
        run(spec)
        assert 'Boundary gap' in p.inner_text('#assemblyIssues')
        assert '4 5 6' in p.inner_text('#assemblyIssues') and p.is_disabled('#assemblyExport')
        del spec['cells'][0]['material']
        run(spec)
        assert 'cells[0].material' in p.inner_text('#sheetError')
        assert not p.locator('#meshAssemblySummary,#assemblyExport').count()
        assert p.is_disabled('#sheetJSON')


if __name__ == '__main__':
    external = '--meshio' in sys.argv
    if external:
        sys.argv.remove('--meshio')
    with TemporaryDirectory() as folder:
        msh = Path(folder)/'control.msh'
        subprocess.run(['node', 'tests/mesh_assembly.cjs', str(msh)], check=True)
        verify(msh, external)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        ui(external)
    print('Independent MSH 2.2 checks passed')
