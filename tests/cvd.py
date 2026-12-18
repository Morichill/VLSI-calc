from sheets_lab import experiment
import math
with experiment('cvd') as calc:
    r=calc()
    assert r['sweep'][0]['Da']<1<r['sweep'][-1]['Da']
    assert math.isclose(r['feed'],r['solid']+r['loss']+r['out'])
    assert r['rows'][0]['nm']>r['rows'][-1]['nm'] and r['loss']>0
    b=calc(gas=0,nu=0)
    assert b['solid']>r['solid'] and b['rows'][-1]['product']==0
    assert calc(Q=5000)['spread']<b['spread']
    assert calc(mode='AP')['pressure']==101325
    calc(bad=True,N=3.1)
print('cvd 831–840 passed')
