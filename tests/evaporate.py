from sheets_lab import experiment
import math
with experiment('evaporate') as calc:
    r=calc()
    a=r['rows']
    assert a[40]['nm']>a[-1]['nm'] and math.isclose(a[0]['nm'],a[-1]['nm'])
    assert a[0]['static']<a[-1]['static'] and r['Hz']<0
    b=calc(d=0,H=200,rpm=0)
    assert math.isclose(b['omega'],2*math.pi*(1-200/math.hypot(200,12)),rel_tol=1e-5)
    assert calc(shape='ring')['rows'][40]['nm']<b['rows'][40]['nm']
    assert calc(w=100)['rows'][40]['nm']==0
    assert calc(alpha=0)['Q']==0
print('evaporate 811–820 passed')
