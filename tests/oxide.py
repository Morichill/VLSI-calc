from sheets_lab import experiment
import math
with experiment('oxide') as calc:
    r=calc()
    assert r['rows'][0]['dominant']!=r['rows'][-1]['dominant']
    for q in r['rows']:
        assert abs(q['charge'])<1e-12 and 0<q['delta']<2
        assert math.isclose(q['n']*q['p']/q['M4']**2,r['Ki'])
        assert math.isclose(q['delta']/(2-q['delta'])*(q['n']/q['M4'])**2*10**(q['lgP']/2),r['Kr'])
        assert q['electronic']>0 and q['ionic']>0
    assert abs(calc(A=0,P=-12,I=3)['slope']['lgN']+1/6)<.001
    assert calc(A=.01,z=5)['point']['n']>.009
    calc(bad=True,A=-1)
print('oxide 451–460 passed')
