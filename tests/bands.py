from sheets_lab import experiment
import math
with experiment('bands') as calc:
    r=calc()
    assert 1.11<r['l']['Eg']<1.13 and 1.4<r['r']['Eg']<1.44
    assert r['l']['mc']!=r['l']['md'] and r['l']['Nc']>2e19
    assert r['error']<1e-9 and all(q['EF']==0 for q in r['rows'])
    assert math.isclose(r['dEv']-r['dEc'],r['l']['Eg']-r['r']['Eg'])
    a=calc(right='Si',N1=0,N2=0)
    assert all(abs(q['Ei'])<1e-10 for q in a['rows'])
    assert math.isclose(a['rows'][0]['n'],a['rows'][0]['hh']+a['rows'][0]['lh'])
    assert calc(T=500)['l']['Eg']<a['l']['Eg']
    assert calc(N1=1e18)['l']['shift']>0
    calc(bad=True,L=0)
print('bands 1001–1010 passed')
