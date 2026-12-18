from sheets_lab import experiment
import math
with experiment('heatDevice') as calc:
    a=calc()
    assert a['status']=='ok' and abs(a['balance'])<1e-8
    assert a['Pj']+a['Pr']>a['P0'] and a['rows'][0]['mu']<1200
    assert 300<a['transient'][5]['Tmax']<a['transient'][-1]['Tmax']<=a['peak']+1e-8
    assert math.isclose(a['transient'][-1]['Z'],(a['peak']-300)/a['P0'],rel_tol=.01)
    assert calc(angle=90)['peak']>a['peak']
    assert calc(J=1e4)['status']=='unstable'
    assert calc(J=0,R=0)['peak']==300
    calc(bad=True,Cp=0)
print('heatDevice 1091–1100 passed')
