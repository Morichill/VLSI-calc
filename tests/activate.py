from sheets_lab import experiment
import math
with experiment('activate') as calc:
    a=calc()
    assert 0<a['yield']<1 and 0<a['bestTime']<120
    assert all(r['C']>=r['hot']>=r['sub']>=r['carrier']>=0 and math.isclose(r['sub']+r['inactive'],r['C']) for r in a['rows'])
    assert calc(cool=0)['yield']>a['yield']
    b=calc(damage=0,a=0,peak=1e16,t=.1)
    assert b['yield']>.12
    assert calc(damage=1)['yield']<b['yield']
print('activate 671–680 passed')
