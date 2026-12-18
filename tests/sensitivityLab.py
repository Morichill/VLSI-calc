from sheets_lab import experiment
import math
with experiment('sensitivityLab') as calc:
    r=calc()
    a,b=r['rows'][:2]
    for v,d in [(a,2),(b,5)]:
        assert math.isclose(v['D'],d) and v['drift']<1e-10
        assert abs(v['S1']-d*d/29)<.04 and abs(v['ST']-d*d/29)<.04
    assert b['Morris']>a['Morris'] and calc()==r
    s=calc(model='diff',diff='forward',h=2)
    assert s['rows'][1]['drift']>0
    assert calc(dep='yes')['rows'][0]['ST'] is None
    calc(bad=True,h=0)
print('sensitivityLab 1341–1350 passed')
