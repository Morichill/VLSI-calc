from sheets_lab import experiment
import math
with experiment('cmp') as calc:
    r=calc()
    a=r['rows'][-1]
    assert a['sparse']!=a['dense'] and a['dish1']>0 and a['erosion2']>0
    assert set(r['density'])=={.2,.8}
    z=calc(H=20,t=200)
    assert 0<z['exposure']==z['elapsed']<200 and math.isclose(min(z['map']),-20)
    b=calc(end='time')
    assert math.isclose(b['elapsed'],200) and math.isclose(b['exposure'],z['exposure'])
    u=calc(P=0)
    assert u['exposure'] is None and u['rows'][-1]['sparse']==50
    v=calc(P=10,rpm=60,wafer=60,g=0,C=200,t=.01,over=0)
    assert math.isclose(v['rows'][-1]['erosion1'],.01*.12*10*.15*2*math.pi/3,rel_tol=1e-5)
    calc(bad=True,sparse=8)
print('cmp 891–900 passed')
