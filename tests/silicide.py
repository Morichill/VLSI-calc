from sheets_lab import experiment
import math
with experiment('silicide') as calc:
    r=calc()
    a=r['rows'][-1]
    assert r['stock'][2]>11.9 and a['Ni']==0 and a['coverage']==1
    assert math.isclose(a['used'],(r['stock'][2]+2*r['stock'][3])*8.908/58.6934*28.085/2.329,rel_tol=1e-12)
    assert all(math.isclose(q['removed']+q['NiEq'],12) for q in r['rows'])
    assert any(q['Ni2Si']>0 for q in r['rows'])
    b=calc(T2=1100)
    assert math.isclose(b['stock'][3],12) and math.isclose(b['rows'][-1]['used'],24*r['silicon'])
    z=calc(Si=1)
    assert z['removed']>0 and z['rows'][-1]['remaining']<1e-10
    assert calc(strip='no')['rows'][-1]['Ni']>0
    assert calc(Si=80,D=.01)['rows'][200]['Ni']>0
print('silicide 881–890 passed')
