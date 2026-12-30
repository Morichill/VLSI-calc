"""Verify exported SVG axes, series and the independent numeric payload."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET


FIXTURE = Path('examples/training/scientific-graph.json')
SVG = {'s': 'http://www.w3.org/2000/svg'}


def verify(svg_bytes):
    root = ET.fromstring(svg_bytes)
    spec = json.loads(root.find('s:metadata', SVG).text)
    fixture = json.loads(FIXTURE.read_bytes())
    assert spec == {**fixture, 'monochrome': True}
    assert root.find('s:desc', SVG).text == 'Время [s] · Толщина [nm]'
    groups = {g.attrib['data-series']: g for g in root.findall('s:g', SVG)}
    for curve in fixture['series']:
        g = groups[curve['id']]
        poly = g.find('s:polyline', SVG)
        assert poly.attrib['stroke'] == '#171717'
        positions = [tuple(map(float, s.split(','))) for s in poly.attrib['points'].split()]
        expected = [(86 + 744*x/80, 274 - 216*y/43) for x, y in curve['points']]
        for observed, pair in zip(positions, expected, strict=True):
            assert all(abs(a-b) <= .00051 for a, b in zip(observed, pair, strict=True))
    assert groups['reference'].find('s:polyline', SVG).attrib['stroke-dasharray'] == 'none'
    assert groups['model'].find('s:polyline', SVG).attrib['stroke-dasharray'] == '9 5'
    assert len(groups['reference'].findall('s:circle', SVG)) == 6
    assert len(groups['model'].findall('s:rect', SVG)) == 6


def browser(expected):
    from science import studio
    with studio() as page:
        page.select_option('#lang', 'en')
        page.click('#course')
        page.click('#scientificGraphLab')
        status = page.locator('#scientificGraphCheck')
        assert status.get_attribute('data-issues') == '0'
        assert 'Dashed' in page.inner_text('[data-graph-series=model]')
        assert 'Square' in page.inner_text('[data-graph-series=model]')
        page.check('#scientificGraphMono')
        assert page.locator('#scientificGraphPlot polyline[stroke="#171717"]').count() == 2
        with page.expect_download() as save:
            page.click('#scientificGraphExport')
        exported = save.value.path().read_bytes()
        assert exported == expected
        verify(exported)

        changed = json.loads(FIXTURE.read_bytes())
        changed['series'][1]['style'] = changed['series'][0]['style']
        page.fill('#scientificGraph_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert status.get_attribute('data-issues') == '1'
        assert 'Identical line and marker' in status.inner_text()
        del changed['axes']['y']['unit']
        page.fill('#scientificGraph_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert 'axes.y.unit' in page.inner_text('#sheetError')
        assert not page.locator('#scientificGraphPlot').count()
        assert not page.locator('#scientificGraphExport').count()

        page.click('#lessonComparisonLab')
        page.click('#lessonComparisonReadable')
        plot = json.loads(page.locator('#scientificGraphData').text_content())
        assert plot['axes']['x']['unit'] == 's' and plot['axes']['y']['unit'] == 'nm'
        assert len(plot['series'][0]['points']) == 31 and len(plot['series'][1]['points']) == 31
        assert abs(plot['series'][0]['points'][-1][1] - ((100**2 + 160*5)**.5 - 100)) < 1e-10


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / 'plot.svg'
        subprocess.run(['node', 'tests/scientific_graph.cjs', str(target)], check=True)
        expected = target.read_bytes()
        verify(expected)
    if use_browser:
        browser(expected)
    print('Independent monochrome SVG reader verified points, axes and styles')
