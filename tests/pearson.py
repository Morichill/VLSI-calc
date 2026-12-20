from sheets_lab import experiment
import math
with experiment('pearson') as calc:
    a=calc()
    assert abs(a['peak']-a['mean'])>.01
    g=calc(mode='normal')
    assert abs(g['components'][0]['limit']-1.801)<1e-6
    assert abs(g['peak']-g['mean'])<.001 and g['left']>0
    for q in [a,g,calc(mode='double')]:
        assert math.isclose(q['left']+q['right']+q['retained'],1e15)
        assert math.isclose(sum(x['C']*1e-4/800 for x in q['rows']),q['retained'])
    d=calc(mode='double',w=.2)
    assert d['components'][1]['retained']>1.99e14 and d['mean']>g['mean']
    s=calc(mode='single',L=2,m1=1,g1=.5,b1=3.5,n=2000)
    for k,v in [('mean',1),('sigma',.0734),('skew',.5),('beta',3.5)]:assert abs(s[k]-v)<.003
    for skew,beta,kind in [(-.94,4.19,'I'),(0,2.4,'II'),(.5,3.375,'III'),(0,3.5,'VII')]:
        s=calc(L=3,m1=1.5,g1=skew,b1=beta)
        assert s['components'][0]['kind']==kind
        assert abs(s['skew']-skew)<.002 and abs(s['beta']-beta)<.004
    calc(bad=True,g1=3,b1=2)
print('pearson 521–530 passed')
