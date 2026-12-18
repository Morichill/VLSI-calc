from sheets_lab import experiment
import math
with experiment('verticalBjt') as calc:
    a=calc()
    p=a['point']
    assert p['IC']>p['IB']>0 and p['IE']<0 and abs(a['balance'])<1e-18
    assert p['W']<a['WB'] and p['beta']>1 and a['VA']>0 and p['fT']>0
    assert math.isclose(p['dose'],1e17*p['W']*1e-4)
    assert calc(Vcb=5)['point']['W']<p['W']
    b=calc(kind='pnp',Vbe=.95)
    assert b['point']['IC']<0 and b['point']['high']>1
    assert all(abs(z['IE']+z['IC']+z['IB'])<1e-10 for z in b['rows'])
    calc(bad=True,WB=.01)
print('verticalBjt 1161–1170 passed')
