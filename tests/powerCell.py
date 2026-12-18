from sheets_lab import experiment
import math
with experiment('powerCell') as calc:
    a=calc()
    p=a['point']
    assert math.isclose(p['current'],.001,rel_tol=1e-8)
    assert p['jfet']>0 and math.isclose(p['RonA'],p['drift']+p['jfet']+p['channel'])
    assert a['rows'][0]['bv']>a['rows'][-1]['bv'] and a['rows'][0]['RonA']>a['rows'][-1]['RonA']
    assert a['Qg']==20 and a['gate'][-1]['Vg']==15
    assert calc(type='T')['point']['jfet']==0
    b=calc(type='SJ')['point']
    assert b['net']==0 and b['bv']>p['bv']
    assert calc(Na=1e15)['point']['bv']<b['bv']
    assert calc(Na=5e14,rings=0)['point']['bv']<b['bv']
    calc(bad=True,rings=1.5)
print('powerCell 1181–1190 passed')
