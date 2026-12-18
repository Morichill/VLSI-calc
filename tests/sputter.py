from sheets_lab import experiment
import math
with experiment('sputter') as calc:
    r=calc()
    assert sum(q['count'] for q in r['angles'])==r['hits']>0
    assert sum(q['count'] for q in r['spectrum'])==r['N']
    assert math.isclose(r['top'],r['bottom']+4*r['side']) and r['removed']>0
    v=calc(p=0)
    assert v['collisions']==0 and v['hits']>r['hits'] and v['bottom']>r['bottom'] and v['side']>r['side']
    u=calc(bias=0,reactive=0)
    assert u['source']>r['source'] and u['removed']<v['removed']
    assert calc(P=0)['top']==0
    calc(bad=True,seed=1.5)
print('sputter 821–830 passed')
