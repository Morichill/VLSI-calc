"""Independent matching and descriptive statistics, with portable report checks."""
from collections import Counter
import csv
import json
from math import isclose
from pathlib import Path
from statistics import median, mean, stdev
import subprocess
import sys
import tempfile


def close(actual, expected):
    assert isclose(actual,expected,rel_tol=1e-11,abs_tol=1e-10),(actual,expected)


def verify(report):
    assert report['format']=='VLSI.irradiation-lot-result/1'
    assert report['method']=='paired-by-sample-id'
    assert report['units']=={'measurement':'mV','dose':'Gy','absorber':'SiO2','temperature':'K','bias':'V','time':'s'}
    spec=report['conditions']
    assert spec['format']=='VLSI.irradiation-lot/1'
    assert spec['irradiation']['dose']==report['doseGy']==200 and spec['irradiation']['postDelaySeconds']==3600
    assert spec['before']['source']['id']=='demo-threshold-before' and spec['after']['source']['revision']==2
    before={entry['id']:entry for entry in spec['before']['observations']}
    after={entry['id']:entry for entry in spec['after']['observations']}
    complete=sorted(k for k in before.keys() & after.keys()
                    if before[k]['value'] is not None and after[k]['value'] is not None)
    a=[before[k]['value'] for k in complete]
    b=[after[k]['value'] for k in complete]
    d=[y-x for x,y in zip(a,b,strict=True)]
    m=median(d)
    mad=median(abs(x-m) for x in d)
    assert report['screening']['status']=='ok'
    close(report['screening']['mad'],mad)
    for name,values in [('before',a),('after',b),('delta',d)]:
        summary=report['summary'][name]
        assert summary['n']==len(values)
        close(summary['mean'],mean(values))
        close(summary['median'],median(values))
        close(summary['sd'],stdev(values))
    close(report['summary']['sdChange'],stdev(b)-stdev(a))
    assert {row['sampleId'] for row in report['rows']}==before.keys()|after.keys()
    assert len(report['rows'])==len(before.keys()|after.keys())
    counts=Counter()
    for row in report['rows']:
        key=row['sampleId']
        left,right=before.get(key,{}),after.get(key,{})
        x,y=left.get('value'),right.get('value')
        assert row['before']==x and row['after']==y
        assert row['beforeRecorded']==(key in before) and row['afterRecorded']==(key in after)
        assert row['beforeReason']==left.get('reason') and row['afterReason']==right.get('reason')
        assert row['beforeSourceId']==spec['before']['source']['id'] and row['afterSourceRevision']==2
        assert row['lotId']==spec['lotId'] and row['unit']=='mV' and row['campaign']=='dose-200'
        if x is not None and y is not None:
            counts['paired']+=1
            delta=y-x
            score=.6744897501960817*(delta-m)/mad
            close(row['score'],score)
            assert row['delta']==delta and row['flagged']==(abs(score)>3.5) and row['kind']=='paired'
            counts['flagged']+=row['flagged']
        else:
            assert row['delta'] is None and row['score'] is None and row['flagged'] is None
            expected='before-only' if x is not None else 'after-only' if y is not None else 'missing-both'
            assert row['kind']==expected
            counts[{'before-only':'beforeOnly','after-only':'afterOnly','missing-both':'missingBoth'}[expected]]+=1
    assert report['counts']==dict(counts)


def ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#radLab')
        p.click('#irradiationLotLab')
        summary=p.locator('#irradiationLotSummary')
        assert summary.get_attribute('data-pairs')=='7' and summary.get_attribute('data-flagged')=='1'
        assert p.locator('#irradiationLotPlot g[data-kind="paired"] line').count()==7
        assert p.locator('#irradiationLotPlot g[data-kind="before-only"] circle').count()==2
        assert p.locator('#irradiationLotPlot g[data-kind="after-only"] line').count()==0
        assert p.locator('#irradiationLotPlot g[data-flagged="true"]').get_attribute('data-sample')=='A07'
        p.select_option('#irradiationLotSample','ONLY-POST')
        assert p.locator('#irradiationLotPlot g[data-sample]').count()==1
        assert p.locator('#irradiationLotPlot g[data-kind="after-only"] circle').count()==1
        p.select_option('#irradiationLotSample','NO-READ')
        assert 'no numeric observations' in p.inner_text('#irradiationLotChart')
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
                    if value is None:
                        assert a[key]==''
                    elif isinstance(value,bool):
                        assert a[key]==str(value).lower()
                    elif isinstance(value,str):
                        assert a[key]==value
                    else:
                        close(float(a[key]),value)
        with p.expect_download() as save:
            p.click('#irradiationLotInputs')
        assert json.loads(save.value.path().read_bytes())==report['conditions']
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#radLab')
        p.click('#irradiationLotLab')
        selector='#irradiationLot_spec'
        summary=p.locator('#irradiationLotSummary')
        p.locator('#sheetFile').set_input_files({'name':'test.json','mimeType':'application/json','buffer':raw})
        p.wait_for_function("(saved)=>document.querySelector('#irradiationLot_spec').value===saved",arg=raw.decode())
        assert summary.get_attribute('data-median')=='10'
        changed=report['conditions']
        for row in changed['after']['observations']:
            if row['id']=='A07':
                row['value']=550
        p.fill(selector,json.dumps(changed))
        assert not summary.count() and p.is_disabled('#sheetJSON')
        p.click('#sheetRun')
        assert summary.get_attribute('data-flagged')=='0' and summary.get_attribute('data-pairs')=='7'
        changed['after']['observations']=[]
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'No complete pairs' in p.inner_text('#irradiationLotNoPairs')
        assert p.locator('#irradiationLotPlot line').count()==0 and p.is_enabled('#sheetCSV')
        del changed['irradiation']['postDelaySeconds']
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'irradiation.postDelaySeconds' in p.inner_text('#sheetError')
        assert not summary.count() and p.is_disabled('#sheetJSON') and p.is_disabled('#sheetCSV')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        result=Path(folder)/'irradiation-lot.json'
        subprocess.run(['node','tests/irradiation_lot.cjs',str(result)],check=True)
        verify(json.loads(result.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        ui()
    print('Independent lot matching, spread, MAD screening and exchange passed')
