from sheets_lab import experiment
import math
with experiment('gateCap') as calc:
    a=calc()
    assert {x['mode'] for x in a['rows']}==set('ADI')
    assert math.isclose(a['extracted'],1e11,rel_tol=1e-4)
    assert a['rows'][-1]['LF']>a['rows'][-1]['HF'] and a['point']['Qinv']<0
    assert math.isclose(a['Vfb']-calc(Nf=0)['Vfb'],a['shift'])
    assert abs(calc(V=a['Vfb'],Nf=1e11)['point']['psi'])<1e-10
    b=calc(N=1e16,V=-3)
    assert b['point']['Qinv']>0 and b['point']['mode']=='I'
    c=calc(source='route')
    assert len(c['original'])==3 and c['original'][0]<c['original'][2] and c['tox']>0
    calc(bad=True,source='manual',N=0)
print('gateCap 1131–1140 passed')
