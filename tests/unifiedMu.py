from sheets_lab import experiment
import math
with experiment('unifiedMu') as calc:
    r=calc()
    assert len(r['umod'])==10 and len(r['ids'])==6
    assert r['mu']<r['surface']<r['klaassen']<r['lattice']
    assert 1000<r['masetti']<1400 and r['rows'][-1]['K']<r['vs']
    s=calc(tag='B',normal=0,E=0,angle=45,ratio=2)
    assert len(s['ids'])==5 and math.isclose(s['mu'],s['klaassen'])
    assert math.isclose(s['tensor']['xy'],-s['mu']/2)
    assert calc(N=1e18)['ion']<s['ion']
    assert calc(tag='A',T=400)['lattice']<1417
    calc(bad=True,comp=1)
print('unifiedMu 1031–1040 passed')
