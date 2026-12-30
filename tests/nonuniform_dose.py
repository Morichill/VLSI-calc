"""Independent analytic diamond integral and dose map exchange tests."""
import csv
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


def close(actual, expected):
    assert math.isclose(actual, expected, rel_tol=1e-10, abs_tol=1e-10), (actual, expected)


def verify(report):
    assert report['format'] == 'VLSI.nonuniform-dose-result/1'
    assert report['method'] == 'piecewise-constant-voxel-overlap'
    assert report['units'] == {'length':'um','volume':'um3','dose':'Gy','absorber':'SiO2','response':'mV'}
    spec=report['conditions']
    assert spec['format']=='VLSI.nonuniform-dose/1'
    assert spec['sensitive']['anglesDeg']==[0,0,45]
    assert report['shape']==[4,2,3]
    assert report['sensitive']['centerUm']==[4,4,3]
    for axis in ('x','y','z'):
        assert report['edgesUm'][axis]==spec['map'][axis+'Edges']
    edges=report['edgesUm']
    x,y,z=edges['x'],edges['y'],edges['z']
    close(report['sensitive']['volumeUm3'],16)

    # In its midplane the box is |x-4|+|y-4| <= 2. Integrate the vertical
    # chord 4-2|x-4| and halve the area on each side of y=4.
    def cumulative(u):
        u=max(-2,min(2,u))
        return (u+2)**2 if u<0 else 8-(2-u)**2

    doses=spec['map']['doses']
    dose_integral=shift_integral=0
    layer_integrals=[0.0]*3
    for index,row in enumerate(report['rows']):
        iz,plane=divmod(index,8)
        iy,ix=divmod(plane,4)
        assert [row['ix'],row['iy'],row['iz']]==[ix,iy,iz]
        assert row['sourceId']==spec['source']['id'] and row['sourceRevision']==spec['source']['revision']
        assert row['doseGy']==doses[index] and row['absorber']=='SiO2' and row['responseUnit']=='mV'
        for key,axis,i in [('xUm',x,ix),('yUm',y,iy),('zUm',z,iz)]:
            close(row[key],(axis[i]+axis[i+1])/2)
        area=(cumulative(x[ix+1]-4)-cumulative(x[ix]-4))/2
        height=max(0,min(z[iz+1],4)-max(z[iz],2))
        volume=area*height
        shift=100*(1-math.exp(-doses[index]/60))
        close(row['overlapUm3'],volume)
        close(row['volumeFraction'],volume/16)
        close(row['localShift'],shift)
        close(row['responseContribution'],volume*shift/16)
        dose_integral+=volume*doses[index]
        shift_integral+=volume*shift
        layer_integrals[iz]+=volume*shift/16
    close(report['summary']['doseIntegralGyUm3'],dose_integral)
    close(report['summary']['meanDoseGy'],dose_integral/16)
    close(report['summary']['meanResponse'],5+shift_integral/16)
    close(report['summary']['responseAtMeanDose'],5+100*(1-math.exp(-80/60)))
    for i,layer in enumerate(report['layers']):
        close(layer['responseContribution'],layer_integrals[i])
        close(layer['meanDoseGy'],[60,80,100][i])
        close(layer['overlapUm3'],[4,8,4][i])


def ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#radLab')
        p.click('#nonuniformDoseLab')
        summary=p.locator('#nonuniformDoseSummary')
        close(float(summary.get_attribute('data-dose')),80)
        close(float(summary.get_attribute('data-response')),74.78472938498898)
        assert p.locator('#nonuniformDoseSlice').input_value()=='1'
        cell=p.locator('#nonuniformDoseGrid rect[data-ix="1"][data-iy="0"]')
        marker=p.locator('#nonuniformDoseGrid circle[data-ix="1"][data-iy="0"]')
        close(float(cell.get_attribute('data-dose')),50)
        close(float(cell.get_attribute('data-volume')),1.5)
        close(float(marker.get_attribute('data-contribution')),5.300641795246142)
        p.select_option('#nonuniformDoseSlice','0')
        close(float(cell.get_attribute('data-dose')),30)
        close(float(cell.get_attribute('data-volume')),.75)
        assert p.is_enabled('#sheetJSON')
        with p.expect_download() as save:
            p.click('#sheetJSON')
        raw=save.value.path().read_bytes()
        report=json.loads(raw)
        verify(report)
        with p.expect_download() as save:
            p.click('#sheetCSV')
        with save.value.path().open(encoding='utf-8-sig',newline='') as exported:
            for a,b in zip(csv.DictReader(exported),report['rows'],strict=True):
                for key,value in b.items():
                    if isinstance(value,str):
                        assert a[key]==value
                    else:
                        close(float(a[key]),value)
        with p.expect_download() as save:
            p.click('#nonuniformDoseInputs')
        assert json.loads(save.value.path().read_bytes())==report['conditions']
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#radLab')
        p.click('#nonuniformDoseLab')
        selector='#nonuniformDose_spec'
        summary=p.locator('#nonuniformDoseSummary')
        p.locator('#sheetFile').set_input_files({'name':'test.json','mimeType':'application/json','buffer':raw})
        p.wait_for_function("(saved)=>document.querySelector('#nonuniformDose_spec').value===saved",arg=raw.decode())
        close(float(summary.get_attribute('data-dose')),80)
        changed=report['conditions']
        changed['map']['doses']=[42]*24
        p.fill(selector,json.dumps(changed))
        assert not summary.count() and p.is_disabled('#sheetJSON')
        p.click('#sheetRun')
        close(float(summary.get_attribute('data-dose')),42)
        changed['sensitive']['center'][0]=0
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'outside map' in p.inner_text('#sheetError')
        assert not p.locator('#nonuniformDoseGrid').count() and p.is_disabled('#sheetJSON') and p.is_disabled('#sheetCSV')
        del changed['sensitive']['anglesDeg']
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'sensitive.anglesDeg' in p.inner_text('#sheetError')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        result=Path(folder)/'voxel-dose.json'
        subprocess.run(['node','tests/nonuniform_dose.cjs',str(result)],check=True)
        verify(json.loads(result.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        ui()
    print('Independent rotated-volume integral, mean response and exchange passed')
