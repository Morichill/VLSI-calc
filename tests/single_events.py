"""Independent analytic LET benchmark and full covariance check."""
import csv
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


def close(actual, expected):
    assert math.isclose(actual, expected, rel_tol=2e-10, abs_tol=2e-13), (actual, expected)


def verify(report):
    assert report['format']=='VLSI.single-events-result/1'
    assert report['method']=='linear-cross-section-by-let'
    assert report['status']=='partial'
    assert report['units']['rate']=='s^-1' and report['units']['variance']=='s^-2'
    assert report['units']['let']=='MeV.cm2/mg' and report['units']['area']=='cm2'
    assert report['units']['fluxDensity']=='cm^-2.s^-1.perLET'
    assert report['uncertainty']=={'method':'independent-inputs-bilinear-variance','display':'normal-95','level':.95}
    data=report['conditions']
    assert data['format']=='VLSI.single-events/1'
    assert data['crossSection']['geometryId']==data['geometry']['id']
    assert data['crossSection']['verifiedLET']==[5,40]
    close(report['projection']['projectedCm2'],40*30*1e-8)
    close(report['projection']['meanChordUm'],4)
    close(report['projection']['volumeUm3'],4800)

    # Trapezoidal weights written directly from the three hand-integrated bands.
    W=[[1.25,3.75,0,0,0],[0,5,12.5,2.5,0],[0,0,2.5,7.5,0]]
    areas=[p['areaCm2'] for p in data['crossSection']['points']]
    node_var=[p['areaStdCm2']**2 for p in data['crossSection']['points']]
    flux=[b['fluxDensity'] for b in data['spectrum']['bands']]
    flux_var=[b['fluxStd']**2 for b in data['spectrum']['bands']]
    A=[sum(k*s for k,s in zip(row,areas,strict=True)) for row in W]
    covariance=[]
    cross_var=flux_only_var=product_var=0
    for i,wi in enumerate(W):
        line=[]
        for j,wj in enumerate(W):
            joint=sum(a*b*v for a,b,v in zip(wi,wj,node_var,strict=True))
            cross=flux[i]*flux[j]*joint
            cross_var+=cross
            if i==j:
                flux_only_var+=flux_var[i]*A[i]**2
                product_var+=flux_var[i]*joint
                line.append(cross+flux_var[i]*(A[i]**2+joint))
            else:
                line.append(cross)
        covariance.append(line)
    assert covariance[0][1]>0 and covariance[1][2]>0
    close(report['beamFlux'],520)
    close(report['coveredFlux'],380)
    close(report['excludedFlux'],140)
    close(report['coverageFraction'],380/520)
    for i,row in enumerate(report['rows']):
        band=data['spectrum']['bands'][i]
        assert [row['lowLET'],row['highLET']]==[band['lowLET'],band['highLET']]
        assert row['band']==i+1 and row['event']=='SEU'
        assert row['sourceId']==data['source']['id'] and row['sourceRevision']==data['source']['revision']
        assert row['spectrumId']==data['spectrum']['source']['id'] and row['spectrumRevision']==1
        assert row['crossSectionId']==data['crossSection']['source']['id'] and row['crossSectionRevision']==2
        close(row['coveredFlux'],[100,240,40][i])
        close(row['excludedFlux'],[100,0,40][i])
        close(row['meanAreaCm2'],A[i]/[5,20,10][i])
        close(row['ratePerS'],flux[i]*A[i])
        close(row['stdPerS'],math.sqrt(covariance[i][i]))
    estimate=report['estimate']
    rate=sum(a*f for a,f in zip(A,flux,strict=True))
    std=math.sqrt(sum(map(sum,covariance)))
    close(estimate['ratePerS'],rate)
    close(estimate['stdPerS'],std)
    close(estimate['variance']['crossSection'],cross_var)
    close(estimate['variance']['flux'],flux_only_var)
    close(estimate['variance']['product'],product_var)
    close(estimate['lowPerS'],rate-1.959963984540054*std)
    close(estimate['highPerS'],rate+1.959963984540054*std)


def ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#radLab')
        p.click('#singleEventsLab')
        summary=p.locator('#singleEventSummary')
        close(float(summary.get_attribute('data-rate')),.001035)
        assert 'partial rate' in p.inner_text('#sheetResult')
        assert p.locator('#singleEventBands g[data-rate]').count()==3
        close(float(p.locator('#singleEventBands g[data-band="2"]').get_attribute('data-rate')),.00072)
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
            p.click('#singleEventInputs')
        assert json.loads(save.value.path().read_bytes())==report['conditions']
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#radLab')
        p.click('#singleEventsLab')
        selector='#singleEvents_spec'
        summary=p.locator('#singleEventSummary')
        p.locator('#sheetFile').set_input_files({'name':'test.json','mimeType':'application/json','buffer':raw})
        p.wait_for_function("(saved)=>document.querySelector('#singleEvents_spec').value===saved",arg=raw.decode())
        close(float(summary.get_attribute('data-rate')),.001035)
        changed=report['conditions']
        for b in changed['spectrum']['bands']:
            b['fluxDensity']=b['fluxStd']=0
        p.fill(selector,json.dumps(changed))
        assert not summary.count() and p.is_disabled('#sheetJSON')
        p.click('#sheetRun')
        assert summary.get_attribute('data-rate')=='0' and summary.get_attribute('data-std')=='0'
        changed=json.loads(raw)['conditions']
        changed['crossSection']['verifiedLET']=[55,60]
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'No flux in the verified LET range' in p.inner_text('#singleEventStatus')
        assert not summary.count() and p.is_disabled('#sheetJSON') and p.is_disabled('#sheetCSV')
        del changed['geometry']['sizeUm']
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'geometry.sizeUm' in p.inner_text('#sheetError')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        result=Path(folder)/'single-events.json'
        subprocess.run(['node','tests/single_events.cjs',str(result)],check=True)
        verify(json.loads(result.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        ui()
    print('Independent LET integral, correlated covariance and exchange passed')
