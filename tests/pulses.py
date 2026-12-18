from sheets_lab import experiment
import math
with experiment('pulses') as calc:
    r=calc()
    assert r['cv']<r['before'] and len(r['pulses'])==5
    assert math.isclose(sum(x['dose'] for x in r['pulses'] if x['ion']=='B'),1e15)
    assert max(v['C'] for v in r['rows'])>0 and r['pulses'][1]['am']>.5
    assert r['pulses'][-1]['after']<r['pulses'][-1]['end']
    assert all(math.isclose(v['B'],v['C2']+v['C4']+v['C5']) for v in r['rows'])
    s=calc(ht='off',tune='raw')
    assert s['cv']==s['before'] and s['pulses'][1]['am']==s['pulses'][-1]['after']
    calc(bad=True,recipe='Ge 30 1e14 300 10 5')
print('pulses 591–600 passed')
