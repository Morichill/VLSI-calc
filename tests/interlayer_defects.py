"""Independent fixed-fixed beam, footprint integral and queue mask checks."""
import csv
import json
from math import hypot, isclose
from pathlib import Path
import subprocess
import sys
import tempfile


def close(actual, expected):
    assert isclose(actual, expected, rel_tol=2e-10, abs_tol=2e-11), (actual, expected)


def beam(layer, p, a):
    """Metres, pascals and unit width, with closed-form moments."""
    h, modulus = layer['thicknessUm']*1e-6, layer['youngGPa']*1e9
    inertia = h**3/12
    pressure = p*1e6
    end_moment = -pressure*a*a/12
    center_moment = -end_moment/2
    displacement = pressure*a**4/(384*modulus*inertia)*1e9
    edge_stress = end_moment*h/(2*inertia)*1e-6
    return displacement, edge_stress, center_moment*h/(2*inertia)*1e-6


def verify(report):
    assert report['format'] == 'VLSI.interlayer-defects-result/1'
    assert report['method'] == 'clamped-strip-opening'
    assert report['units'] == {'length':'um', 'stress':'MPa', 'displacement':'nm', 'strain':'ue', 'score':'1'}
    spec = report['conditions']
    assert spec['format'] == 'VLSI.interlayer-defects/1'
    domain, defect = spec['domain'], spec['defect']
    length, front = defect['spanUm'], defect['frontLengthUm']
    p = spec['load']['pressureMPa']
    up, edge, center = beam(spec['upper'],p,length*1e-6)
    down, lower_edge, lower_center = beam(spec['lower'],p,length*1e-6)
    close(report['peaks']['upperDeflectionNm'],up)
    close(report['peaks']['openingNm'],up+down)
    close(report['peaks']['upperStressMPa'],-edge)
    close(report['peaks']['lowerStressMPa'],-lower_edge)
    z = domain['interfaceZUm']
    assert report['boundaries'] == {'lowerZUm':z-spec['lower']['thicknessUm'],
                                    'interfaceZUm':z,'upperZUm':z+spec['upper']['thicknessUm']}

    def response(sensor, x, y):
        # Integrate displacement or stress polynomials over the clipped footprint.
        sx, sy = sensor['centerUm']
        sw, sh = sensor['footprintUm']
        offset = x-length/2
        a = max(sx-sw/2-offset,0)/length
        b = min(sx+sw/2-offset,length)/length
        overlap_y = min(sy+sh/2,y+front/2)-max(sy-sh/2,y-front/2)
        if b<=a or overlap_y<=0:
            return 0
        if sensor['kind']=='surface-displacement':
            prim = lambda u: 16*up*(u**3/3-u**4/2+u**5/5)
        else:
            microstrain = edge*1000/spec['upper']['youngGPa']
            prim = lambda u: microstrain*(u-3*u*u+2*u**3)
        return (prim(b)-prim(a))*length*overlap_y/(sw*sh)

    cx, cy = defect['centerUm']
    sensors = spec['indicators']
    for actual, sensor in zip(report['sensors'],sensors,strict=True):
        assert actual['id'] == sensor['id']
        assert actual['unit'] == ('nm' if sensor['kind']=='surface-displacement' else 'ue')
        value = response(sensor,cx,cy)
        close(actual['predicted'],value)
        if sensor['observed'] is None:
            assert actual['residualSigma'] is None
        else:
            close(actual['residualSigma'],(sensor['observed']-value)/sensor['sigma'])

    width, height = domain['sizeUm']
    nx, ny = domain['grid']
    dx, dy = width/nx, height/ny
    assert len(report['rows']) == nx*ny
    mask = report['mask']
    assert mask['format'] == 'VLSI.interlayer-mask/1'
    assert mask['source'] == spec['source'] and mask['defectId'] == defect['id']
    assert mask['coordinateUnit'] == 'um' and mask['interfaceZUm'] == z
    assert mask['originUm'] == [0,0] and mask['sizeUm'] == [width,height]
    assert mask['grid'] == [nx,ny]
    close(mask['cellSizeUm'][0],dx)
    close(mask['cellSizeUm'][1],dy)
    tiles = {(t['col'],t['row']):t['coverage'] for t in mask['tiles']}
    assert len(tiles) == len(mask['tiles'])
    close(sum(tiles.values())*dx*dy,length*front)
    max_sensitivity = None
    for data in report['rows']:
        assert data['sourceId'] == spec['source']['id'] and data['sourceRevision'] == spec['source']['revision']
        i, j = data['col'], data['row']
        x, y = (i+.5)*dx,(j+.5)*dy
        close(data['xUm'],x)
        close(data['yUm'],y)
        xc = max(0,min(i*dx+dx,cx+length/2)-max(i*dx,cx-length/2))/dx
        yc = max(0,min(j*dy+dy,cy+front/2)-max(j*dy,cy-front/2))/dy
        close(data['coverage'],xc*yc)
        close(tiles.get((i,j),0),xc*yc)
        if abs(x-cx)<=length/2 and abs(y-cy)<=front/2:
            xi = (x-cx)/(length/2)
            close(data['upperStressMPa'],center+(edge-center)*xi**2)
            close(data['lowerStressMPa'],lower_center+(lower_edge-lower_center)*xi**2)
            close(data['openingNm'],(up+down)*(1-xi**2)**2)
        else:
            assert data['upperStressMPa'] == data['lowerStressMPa'] == data['openingNm'] == 0
        margin = length/2+max(spec['upper']['thicknessUm'],spec['lower']['thicknessUm'])
        if margin<=x<=width-margin and front/2<=y<=height-front/2:
            score = hypot(*(response(s,x,y)/s['sigma'] for s in sensors))
            close(data['sensitivity'],score)
            max_sensitivity = max(max_sensitivity or 0,score)
        else:
            assert data['sensitivity'] is None
    if max_sensitivity is None:
        assert report['maxSensitivity'] is None
    else:
        close(report['maxSensitivity'],max_sensitivity)


def ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#research')
        p.click('#interlayerDefectsLab')
        summary = p.locator('#interlayerSummary')
        close(float(summary.get_attribute('data-opening')),1.57)
        cell = p.locator('#interlayerGrid rect[data-col="8"][data-row="8"]')
        close(float(cell.get_attribute('data-value')),19.658241858514046)
        p.select_option('#interlayerMapSelect','upperStressMPa')
        close(float(cell.get_attribute('data-value')),2.5)
        p.select_option('#interlayerMapSelect','coverage')
        assert cell.get_attribute('data-value') == '1'
        assert p.is_enabled('#sheetJSON')
        assert p.locator('#interlayerSensorTable tbody tr').count() == 5
        with p.expect_download() as save:
            p.click('#sheetJSON')
        report = json.loads(save.value.path().read_bytes())
        verify(report)
        with p.expect_download() as save:
            p.click('#interlayerMaskSave')
        assert json.loads(save.value.path().read_bytes()) == report['mask']
        with p.expect_download() as save:
            p.click('#sheetCSV')
        with save.value.path().open(encoding='utf-8-sig',newline='') as exported:
            for a,b in zip(csv.DictReader(exported),report['rows'],strict=True):
                for key,value in b.items():
                    if value is None:
                        assert a[key] == ''
                    elif isinstance(value,str):
                        assert a[key] == value
                    else:
                        close(float(a[key]),value)
        with p.expect_download() as save:
            p.click('#interlayerInputsSave')
        raw = save.value.path().read_bytes()
        assert json.loads(raw) == report['conditions']
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#research')
        p.click('#interlayerDefectsLab')
        selector = '#interlayerDefects_spec'
        summary = p.locator('#interlayerSummary')
        p.locator('#sheetFile').set_input_files({'name':'test.json','mimeType':'application/json','buffer':raw})
        p.wait_for_function("(saved)=>document.querySelector('#interlayerDefects_spec').value===saved", arg=raw.decode())
        close(float(summary.get_attribute('data-opening')),1.57)
        changed = json.loads(raw)
        changed['load']['pressureMPa'] = 0
        p.fill(selector,json.dumps(changed))
        assert not summary.count() and p.is_disabled('#sheetJSON')
        p.click('#sheetRun')
        assert summary.get_attribute('data-stress') == '0'
        assert summary.get_attribute('data-opening') == '0'
        assert 'Pressure is zero.' in p.inner_text('#sheetResult')
        del changed['load']['pressureMPa']
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'load.pressureMPa' in p.inner_text('#sheetError')
        assert not p.locator('#interlayerGrid').count() and p.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder)/'defect.json'
        subprocess.run(['node','tests/interlayer_defects.cjs',str(result)],check=True)
        for report in json.loads(result.read_bytes()):
            verify(report)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        ui()
    print('Independent beam, exact footprint integration and inspection-mask reading passed')
