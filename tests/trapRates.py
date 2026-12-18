from sheets_lab import experiment
import math
with experiment('trapRates') as calc:
    a=calc()
    v=a['point']
    assert len(v['partial'])==2 and math.isclose(sum(v['partial']),v['SRH'])
    assert math.isclose(sum(a['area'].values()),.01*v['total'])
    assert all(0<=q['f1']<=1 and 0<=q['f2']<=1 for q in a['rows'])
    assert math.isclose(a['rows'][-1]['f1'],a['kinetics'][0]['steady'])
    assert calc(delta=1e19)['point']['tau']<v['tau']
    assert calc(delta=0)['point']['total']==0
    assert calc(remove=1)['point']['G']>0
    assert calc(N=1e18)['traps'][0]['tn']<a['traps'][0]['tn']
    calc(bad=True,data='0 10 -1 1e12')
print('trapRates 1051–1060 passed')
