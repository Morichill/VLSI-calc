from sheets_lab import experiment
import math
with experiment('pinStorage') as calc:
    a=calc()
    assert a['Q0']>a['Qrr']>a['Q25']>0
    assert a['rows'][0]['R']>a['rows'][50]['R']
    assert math.isclose(a['rows'][100]['Q'],a['Q0'])
    assert math.isclose(a['rows'][200]['Q'],a['peak']*.15)
    def integrate(key):
        return sum((x[key]+y[key])*(y['t']-x['t'])/2 for x,y in zip(a['rows'][100:],a['rows'][101:]))
    assert math.isclose(-integrate('I'),a['Qrr'],rel_tol=.001)
    assert math.isclose(integrate('P'),a['E'],rel_tol=.002)
    b=calc(eta=.4,V=500)
    assert b['Qrr']<a['Qrr'] and b['trr']<a['trr'] and b['punch'] and not a['punch']
    calc(bad=True,k=0)
print('pinStorage 1121–1130 passed')
