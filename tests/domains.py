from sheets_lab import experiment
import math
with experiment('domains') as calc:
    a=calc()
    r=a['rows']
    assert abs(r[-1]['mean'])<1e-12 and r[-1]['variance']>20*r[0]['variance']
    assert r[-1]['L']>r[0]['L'] and all(x['F']>=y['F'] for x,y in zip(r,r[1:]))
    b=calc(eps=-.2)
    assert a['initial']==b['initial'] and a['final']!=b['final']
    c=calc(phi=.2,noise=0,law='AC')
    assert c['rows'][-1]['mean']>.999
    assert calc(law='CH')['rows'][-1]['fraction']==1
    calc(bad=True,steps=2.5)
print('domains 481–490 passed')
