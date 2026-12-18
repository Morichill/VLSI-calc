from sheets_lab import experiment
import math
with experiment('simulators') as calc:
    for k in 'vacancy pair implant graz grow etch ald cv well inverse'.split():
        a=calc(demo=k,k=1)
        b=calc(k=1.5)
        assert a['rows']!=b['rows'] and len(a['rows'])==101
        if k=='well':assert math.isclose(a['metrics']['E1_eV']/b['metrics']['E1_eV'],2.25)
        if k=='grow':assert a['rows'][-1]['Wet']>a['rows'][-1]['Dry']
        if k=='graz':assert math.isclose(max(a['rows'],key=lambda v:v['Graz'])['x'],.2683,abs_tol=.004)
        if k=='pair':assert math.isclose(a['rows'][50]['y'],.5)
print('simulators 1431–1440 passed')
