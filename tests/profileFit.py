from sheets_lab import experiment
import math
with experiment('profileFit') as calc:
    r=calc()
    for v in (r,calc(mode='raw')):
        assert math.isclose(v['parameters']['C_cm3'],1e19,rel_tol=.03) and abs(v['parameters']['L_um']-.3)<.004
        assert len(v['trials'])==4 and v['trace'][-1]['LM']<.1
    d=r['input']['data'].replace('6.47e18','6.47e20')
    a=calc(mode='log',data=d)
    b=calc(loss='huber')
    assert abs(b['parameters']['C_cm3']-1e19)<abs(a['parameters']['C_cm3']-1e19)
    assert calc(C1=9e18)['parameters']['C_cm3']<=9.001e18
    calc(bad=True,L0=3)
print('profileFit 1351–1360 passed')
