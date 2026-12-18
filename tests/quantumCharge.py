from sheets_lab import experiment
import math
with experiment('quantumCharge') as calc:
    a=calc()
    assert a['center']<4.5 and a['dE']<1e-8 and a['error']<1e-7
    assert math.isclose(a['Ns'],a['sheet'],rel_tol=1e-12)
    assert len(a['states'])==12 and a['states'][0]['E']<a['states'][6]['E']
    b=calc(Va=0)
    assert math.isclose(b['center'],4.5,abs_tol=1e-7)
    assert math.isclose(sum(s['classical'] for s in b['rows'])*9e-7/96,b['Ns'])
    assert b['Cq']>0 and calc(EF=-.02)['Ns']>b['Ns']
    calc(bad=True,mix=0)
print('quantumCharge 1211–1220 passed')
