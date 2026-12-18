from sheets_lab import experiment
import math
with experiment('biasModes') as calc:
    a=calc()
    assert a['dc'][0]['I']==a['dc'][-1]['I']==0
    assert any(q['mode']=='I' for q in a['dc'])
    assert all(abs(q['V']-q['U']-100*q['I'])<1e-9 for q in a['dc'])
    assert all(abs(q['I']-q['Ic']-q['Id'])<1e-10 for q in a['rows'])
    y=a['Y']
    assert y[0][0]==y[1][1] and y[0][0]['im']==-y[0][1]['im']
    assert 0<a['Ceff']<1e-10
    b=calc(V=3,time=.01)
    c=calc(time=1000)
    assert c['lag']<1e-4<b['lag']
    assert math.isclose(c['Ceff'],1e-10/((1+100e-6)**2+(100*2*math.pi*1e6*1e-10)**2),rel_tol=1e-5)
    assert calc(wave='pulse')['rows'][150]['V']==3
    calc(bad=True,C=-1)
print('biasModes 1081–1090 passed')
