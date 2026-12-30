"""Independent formula and full information matrix check for a TID calibration."""
import csv
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


K=8.617333262e-5
Z95=1.959963984540054


def close(actual, expected):
    assert math.isclose(actual, expected, rel_tol=2e-8, abs_tol=2e-7), (actual, expected)


def quadratic_variance(info,vector):
    system=[row+[value] for row,value in zip(info,vector,strict=True)]
    for i in range(len(system)):
        pivot=max(range(i,len(system)),key=lambda j:abs(system[j][i]))
        system[i],system[pivot]=system[pivot],system[i]
        divisor=system[i][i]
        system[i]=[x/divisor for x in system[i]]
        for j in range(len(system)):
            if j!=i:
                scale=system[j][i]
                system[j]=[x-scale*y for x,y in zip(system[j],system[i],strict=True)]
    return sum(a*row[-1] for a,row in zip(vector,system,strict=True))


def verify(report):
    assert report['format'] == 'VLSI.tid-drift-result/1'
    assert report['method'] == 'saturating-dose-single-recovery'
    assert report['confidence'] == {'method':'linearized-known-sigma','level':.95}
    assert report['status'] == 'ok'
    assert report['units'] == {'dose':'Gy','absorber':'SiO2','time':'s','temperature':'K','activation':'eV','response':'mV'}
    spec=report['conditions']
    assert spec['format'] == 'VLSI.tid-drift/1'
    assert spec['irradiation']['doseRate'] == .5 and spec['irradiation']['campaign'] == 'tid-mos-demo'
    p=report['parameters']
    for name,value in [('persistent',30),('recoverable',120),('tauSeconds',1000)]:
        close(p[name],value)

    def geometry(dose,T,t):
        saturation=1-math.exp(-dose/200)
        q=t/1000*math.exp(.4/K*(1/350-1/T))
        retention=math.exp(-q)
        value=500+saturation*(30+120*retention)
        return value,[saturation,saturation*retention,120*saturation*q*retention]

    expected=[(s,i+1,o) for s in spec['series'] for i,o in enumerate(s['observations'])]
    jac=[]
    for s,_,o in expected:
        if s['role']=='fit':
            _,design=geometry(o['dose'],s['temperatureK'],o['annealSeconds'])
            jac.append([x/o['sigma'] for x in design])
    information=[[sum(row[i]*row[j] for row in jac) for j in range(3)] for i in range(3)]
    tau_half_width=Z95*math.sqrt(quadratic_variance(information,[0,0,1]))
    close(p['tauLowSeconds'],1000*math.exp(-tau_half_width))
    close(p['tauHighSeconds'],1000*math.exp(tau_half_width))

    def verify_interval(actual,lo,hi,dose,temp,anneal):
        val,j=geometry(dose,temp,anneal)
        hw=Z95*math.sqrt(quadratic_variance(information,j))
        close(actual,val)
        close(lo,val-hw)
        close(hi,val+hw)

    for row,(s,index,o) in zip(report['rows'],expected,strict=True):
        assert row['seriesId']==s['id'] and row['role']==s['role'] and row['index']==index
        assert row['sourceId']==spec['source']['id'] and row['sourceRevision']==spec['source']['revision']
        assert row['doseUnit']=='Gy' and row['absorber']=='SiO2' and row['responseUnit']=='mV'
        for key in ('dose','annealSeconds','value','sigma'):
            assert row[key]==o[key]
        assert row['temperatureK']==s['temperatureK'] and row['doseGy']==o['dose']
        verify_interval(row['predicted'],row['low'],row['high'],row['dose'],row['temperatureK'],row['annealSeconds'])
        close(row['residualSigma'],(o['value']-row['predicted'])/o['sigma'])
    forecast=report['forecast']
    assert forecast['maxDose']==report['curve'][-1]['dose']
    for row in report['curve']:
        assert row['doseGy']==row['dose']
        verify_interval(row['before'],row['beforeLow'],row['beforeHigh'],row['dose'],forecast['temperatureK'],0)
        verify_interval(row['after'],row['afterLow'],row['afterHigh'],row['dose'],forecast['temperatureK'],forecast['annealSeconds'])


def ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#radLab')
        p.click('#tidDriftLab')
        summary=p.locator('#tidDriftSummary')
        close(float(summary.get_attribute('data-tau')),1000)
        close(float(summary.get_attribute('data-after')),564.111026239)
        assert p.locator('#tidDriftCurves svg').count()==2
        assert p.locator('#tidDriftCurves svg polyline').count()==6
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
            p.click('#tidDriftInputSave')
        assert json.loads(save.value.path().read_bytes())==report['conditions']
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#radLab')
        p.click('#tidDriftLab')
        selector='#tidDrift_spec'
        summary=p.locator('#tidDriftSummary')
        p.locator('#sheetFile').set_input_files({'name':'test.json','mimeType':'application/json','buffer':raw})
        p.wait_for_function("(saved)=>document.querySelector('#tidDrift_spec').value===saved",arg=raw.decode())
        close(float(summary.get_attribute('data-after')),564.111026239)
        changed=report['conditions']
        changed['forecast']['annealSeconds']=0
        p.fill(selector,json.dumps(changed))
        assert not summary.count() and p.is_disabled('#sheetJSON')
        p.click('#sheetRun')
        close(float(summary.get_attribute('data-after')),629.699707515)
        for series in changed['series']:
            if series['role']=='fit':
                for observation in series['observations']:
                    observation['annealSeconds']=0
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'two or more distinct equivalent' in p.inner_text('#tidDriftStatus')
        assert not p.locator('#tidDriftCurves').count() and p.is_disabled('#sheetJSON')
        del changed['series'][0]['temperatureK']
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'series[0].temperatureK' in p.inner_text('#sheetError')
        assert not summary.count() and p.is_disabled('#sheetCSV')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        result=Path(folder)/'tid-drift.json'
        subprocess.run(['node','tests/tid_drift.cjs',str(result)],check=True)
        verify(json.loads(result.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        ui()
    print('Independent TID formula, observed values, full information and report checks passed')
