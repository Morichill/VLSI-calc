from sheets_lab import experiment
import math
with experiment('hetero') as calc:
    r=calc()
    a=r['rows']
    assert a[0]['Ge']<a[45]['Ge'] and a[0]['coherent']==1 and a[-1]['coherent']<1
    assert a[-1]['period']==4 and a[-1]['stress']<0 and r['integral']<0<r['energy']
    b=calc(t=0)
    assert math.isclose(r['mean'],b['mean']) and max(q['Ge'] for q in a)<max(q['Ge'] for q in b['rows'])
    z=calc(buffer=0,L=0,recipe='0 1 0\n1 1 0')
    assert z['rows'][0]['hc'] is None and z['energy']==0
    calc(bad=True,recipe='0 1 0\n1 1 .3')
print('hetero 781–790 passed')
