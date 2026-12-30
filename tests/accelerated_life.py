"""Independent closed-form check of a synthetic balanced stress experiment."""
import csv
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


K = 8.617333262e-5


def close(actual, expected):
    assert math.isclose(actual, expected, rel_tol=2e-7, abs_tol=2e-10), (actual, expected)


def verify(report):
    assert report['format'] == 'VLSI.accelerated-life-result/1'
    assert report['units'] == {'time':'h', 'temperature':'K', 'voltage':'V', 'activation':'eV'}
    assert report['method'] == 'exponential-mle'
    assert report['confidence'] == {'method':'log-wald', 'level':.95}
    conditions = report['conditions']
    assert conditions['format'] == 'VLSI.accelerated-life/1'
    source = conditions['source']
    training = [s for s in conditions['series'] if s['role'] == 'fit']
    control = [s for s in conditions['series'] if s['role'] == 'control']
    assert [s['id'] for s in training] == [s['id'] for s in report['training']]
    assert [s['id'] for s in control] == [s['id'] for s in report['control']]
    use = conditions['use']
    assert report['useExtrapolated']

    def direct_mean(model, stress):
        factor = {
            'arrhenius': lambda v: (1 + (2/5)**2)/2,
            'inverse-power': lambda v: (2/v)**2,
            'voltage-exponential': lambda v: math.exp(-2*math.log(5/2)*(v-2)/3)
        }[model](stress['voltageV'])
        return 1000*factor*math.exp(.55/K*(1/stress['temperatureK']-1/350))

    scores = {}
    for model in report['models']:
        law = model['id']
        coefficient = model['parameters']['voltageCoefficient']
        if law == 'arrhenius':
            assert coefficient is None
        else:
            close(coefficient, 2 if law == 'inverse-power' else 2*math.log(5/2)/3)
        close(model['parameters']['activationEV'], .55)
        close(math.exp(model['parameters']['logMeanReference']), direct_mean(law, model['reference']))
        mean = direct_mean(law, use)
        b10 = -math.log(.9)*mean
        close(model['forecast']['mean'], mean)
        close(model['forecast']['b10'], b10)
        # Each training corner has four failures. Centered design columns are
        # orthogonal and their squared sums, weighted by failure count, are 16.
        z_t = 2*(1/use['temperatureK']-1/423)/(1/373-1/423)-1
        z_v = -1 if law != 'arrhenius' else 0
        radius = 1.959963984540054*math.sqrt((1+z_t*z_t+z_v*z_v)/16)
        close(model['forecast']['low'], b10*math.exp(-radius))
        close(model['forecast']['high'], b10*math.exp(radius))

        observations = []
        for series, actual in zip(control, model['validation'], strict=True):
            assert actual['id'] == series['id']
            mu = direct_mean(law, series)
            close(actual['predictedMean'], mu)
            items = series['observations']
            failures = sum(o['status'] == 'failure' for o in items)
            assert actual['failures'] == failures and actual['censored'] == len(items)-failures
            close(actual['exposure'], sum(o['time'] for o in items))
            terms = [o['time']/mu+(math.log(mu) if o['status']=='failure' else 0) for o in items]
            close(actual['nllPerUnit'], sum(terms)/len(terms))
            observations.extend(terms)
        scores[law] = sum(observations)/len(observations)
        close(model['controlNllPerUnit'], scores[law])
    assert report['ranking'] == sorted(scores, key=scores.get)
    assert len(report['rows']) == len(control)*len(scores)
    for row in report['rows']:
        assert row['sourceId'] == source['id'] and row['sourceRevision'] == source['revision']
        assert row['timeUnit'] == 'h' and row['seriesId'] in {s['id'] for s in control}


def ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#qualLab')
        p.click('#acceleratedLifeLab')
        summary = p.locator('#acceleratedLifeSummary')
        assert summary.get_attribute('data-best') == 'inverse-power'
        close(float(summary.get_attribute('data-b10')), -1000*math.log(.9))
        table = p.locator('#acceleratedLifeForecast tbody tr')
        assert table.count() == 3
        assert '105.36' in table.nth(1).inner_text()
        assert '30.3257' in table.nth(1).inner_text()
        assert p.locator('#acceleratedLifeControls tbody tr').count() == 6
        with p.expect_download() as save:
            p.click('#sheetJSON')
        raw = save.value.path().read_bytes()
        report = json.loads(raw)
        verify(report)
        with p.expect_download() as save:
            p.click('#sheetCSV')
        with save.value.path().open(encoding='utf-8-sig', newline='') as exported:
            for a, b in zip(csv.DictReader(exported), report['rows'], strict=True):
                for key, value in b.items():
                    if isinstance(value,str):
                        assert a[key] == value
                    else:
                        close(float(a[key]),value)
        with p.expect_download() as save:
            p.click('#acceleratedLifeInputSave')
        assert json.loads(save.value.path().read_bytes()) == report['conditions']
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#qualLab')
        p.click('#acceleratedLifeLab')
        selector = '#acceleratedLife_spec'
        summary = p.locator('#acceleratedLifeSummary')
        p.locator('#sheetFile').set_input_files({'name':'test.json','mimeType':'application/json','buffer':raw})
        p.wait_for_function("(saved)=>document.querySelector('#acceleratedLife_spec').value===saved", arg=raw.decode())
        close(float(summary.get_attribute('data-b10')), -1000*math.log(.9))
        changed = report['conditions']
        changed['use']['voltageV'] = 4
        p.fill(selector,json.dumps(changed))
        assert not summary.count() and p.is_disabled('#sheetJSON')
        p.click('#sheetRun')
        close(float(summary.get_attribute('data-b10')), -250*math.log(.9))
        for series in changed['series']:
            if series['role']=='fit':
                for obs in series['observations']:
                    obs['status']='censored'
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'No usable forecast.' in p.inner_text('#sheetResult')
        assert summary.get_attribute('data-b10') is None and p.is_disabled('#sheetJSON')
        del changed['series'][0]['temperatureK']
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'series[0].temperatureK' in p.inner_text('#sheetError')
        assert not summary.count() and p.is_disabled('#sheetCSV') and p.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder)/'accelerated-life.json'
        subprocess.run(['node','tests/accelerated_life.cjs',str(result)],check=True)
        verify(json.loads(result.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        ui()
    print('Independent exponential likelihood, forecast intervals and control reports passed')
