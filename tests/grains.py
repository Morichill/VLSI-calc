from sheets_lab import experiment
import math
with experiment('grains') as calc:
    a=calc()
    b=calc(mode='fixed')
    assert (a['n'],b['n'])==(4,3) and math.isclose(a['rc'],2)
    assert math.isclose(a['het']/a['barrier'],.15625)
    assert 0<a['rows'][-1]['X']<1 and a['rows'][-1]['X']!=b['rows'][-1]['X']
    assert all(v['t01']<v['t50']<v['t99'] for v in a['ttt'])
    c=calc(tau=100)
    assert c['cohorts'][0]['r']>b['cohorts'][0]['r']
    def vol(d):return sum(q['r']**3*q['count'] for q in d['cohorts'])
    assert math.isclose(vol(c),vol(b))
    assert math.isclose(sum(x['count'] for x in b['bins']),1e21)
print('grains 471–480 passed')
