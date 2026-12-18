from sheets_lab import experiment
import math
with experiment('factorPlan') as calc:
    r=calc()
    assert len(r['rows'])==20 and r==calc() and r!=calc(seed=1)
    a=calc(design='half',center=0)
    assert len(a['rows'])==8 and 'C=AB' in a['alias']
    for v in a['rows']:assert (v['T_C']>970)==((v['time_min']>25)==(v['dose_cm_2']>3e13))
    assert len(calc(design='ccd')['rows'])==28
    x=calc(design='lhs',species='P',count=10)
    assert sorted(int((r['T_C']-900)/15) for r in x['rows'])==list(range(10))
    assert calc(design='full',budget=30000)['rejected']==4
    calc(bad=True,count=3.1)
print('factorPlan 1321–1330 passed')
