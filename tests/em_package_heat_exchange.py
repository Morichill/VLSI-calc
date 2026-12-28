"""Verify source geometry and power with an independent reader."""
import json
import math
import subprocess
import sys
import xml.etree.ElementTree as ET
from itertools import product, pairwise
from pathlib import Path
from tempfile import TemporaryDirectory


def verify(path, expect_vtk):
    root = ET.parse(path).getroot()
    assert root.attrib['type'] == 'RectilinearGrid'
    grid = root.find('RectilinearGrid')
    piece = grid.find('Piece')
    assert grid.attrib['WholeExtent'] == piece.attrib['Extent'] == '0 2 0 1 0 2'

    def values(parent, name):
        array = parent.find(f'DataArray[@Name="{name}"]')
        assert array.attrib['type'] == 'Float64'
        return list(map(float, array.text.split()))

    coords = [values(piece.find('Coordinates'), f'{axis}_edges_m') for axis in 'xyz']
    assert coords == [[0, .001, .003], [0, .002], [0, .001, .002]]
    widths = [[b-a for a, b in pairwise(axis)] for axis in coords]
    volumes = [dx*dy*dz for dz, dy, dx in product(*reversed(widths))]
    cell_data = piece.find('CellData')
    assert cell_data.attrib['Scalars'] == 'heat_source_W_m3'
    power = values(cell_data, 'cell_power_W')
    source = values(cell_data, 'heat_source_W_m3')
    assert power == [2, 2, .5, .5]
    assert len(source) == len(volumes)
    assert all(math.isclose(q*v, p, rel_tol=1e-13) for q, v, p in zip(source, volumes, power))
    data = grid.find('FieldData')
    assert math.isclose(sum(q*v for q, v in zip(source, volumes)), values(data, 'absorbed_power_W')[0])
    assert values(data, 'port_incident_power_W') == [8, 4]
    assert values(data, 'port_absorbed_power_W') == [4, 1]
    assert values(data, 'port_frequency_Hz') == [2.45e9, 2.45e9]
    assert values(data, 'calibration_absorbed_power_range_W') == [1, 6]
    assert values(data, 'calibration_frequency_range_Hz') == [2.4e9, 2.5e9]
    assert values(data, 'ambient_temperature_K') == [300]
    if expect_vtk:
        from vtkmodules.vtkIOXML import vtkXMLRectilinearGridReader
        reader = vtkXMLRectilinearGridReader()
        reader.SetFileName(str(path))
        reader.Update()
        mesh = reader.GetOutput()
        assert mesh.GetDimensions() == (3, 2, 3) and mesh.GetNumberOfCells() == 4
        assert [mesh.GetCellData().GetScalars().GetTuple1(i) for i in range(4)] == source
        assert mesh.GetFieldData().GetArray('ambient_temperature_K').GetTuple1(0) == 300


def check_ui(expect_vtk):
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#research')
        p.click('#emPackageHeatLab')
        assert '319' in p.inner_text('#emPackageHeatSummary')
        assert 'Within calibration' in p.inner_text('#emPackageHeatCalibration')
        assert p.locator('#emPackageHeatPorts tbody tr td:last-child').all_text_contents() == ['12', '7']
        with p.expect_download() as save:
            p.click('#emPackageHeatVtr')
        verify(save.value.path(), expect_vtk)
        with p.expect_download() as save:
            p.click('#sheetJSON')
        report_bytes = save.value.path().read_bytes()
        p.locator('#sheetFile').set_input_files({'name': 'report.json', 'mimeType': 'application/json', 'buffer': report_bytes})
        p.wait_for_function("(saved) => document.querySelector('#emPackageHeat_spec').value === saved", arg=report_bytes.decode())
        assert '319' in p.inner_text('#emPackageHeatSummary')
        spec = json.loads(report_bytes)['conditions']
        spec['ports'][0]['incidentW'] = 12
        p.fill('#emPackageHeat_spec', json.dumps(spec))
        assert not p.locator('#emPackageHeatSummary').count()
        p.click('#sheetRun')
        assert 'Power outside calibration' in p.inner_text('#emPackageHeatCalibration')
        assert p.locator('#emPackageHeatPorts tbody tr td:last-child').all_text_contents() == ['—', '—']
        assert p.is_enabled('#emPackageHeatVtr')
        del spec['ports'][1]['relativeDensity']
        p.fill('#emPackageHeat_spec', json.dumps(spec))
        p.click('#sheetRun')
        assert 'ports[1].relativeDensity' in p.inner_text('#sheetError')
        assert not p.locator('#emPackageHeatVtr').count() and p.is_disabled('#sheetJSON')


if __name__ == '__main__':
    use_vtk = '--vtk' in sys.argv
    if use_vtk:
        sys.argv.remove('--vtk')
    with TemporaryDirectory() as out:
        sample = Path(out) / 'heat-source.vtr'
        subprocess.run(['node', 'tests/em_package_heat.cjs', str(sample)], check=True)
        verify(sample, use_vtk)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        check_ui(use_vtk)
    print('Independent VTR reader verified geometry, units, excitation and power balance')
