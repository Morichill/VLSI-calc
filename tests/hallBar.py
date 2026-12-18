from sheets_lab import experiment
import math
with experiment('hallBar') as calc:
    r=calc(data='1 1e16 1200 2',f=1)
    assert math.isclose(r['Rs'],1/(1.602176634e-19*1e12*1200))
    assert math.isclose(r['Ns'],1e12) and math.isclose(r['mu'],1200)
    assert math.isclose(r['vdp'],22*math.pi/math.log(2))
    assert r['Vh']<0 and r['spreading']==0 and math.isclose(r['alpha'],2/300)
    a=calc(shape='square',sq=8,f=.2,B=-.2)
    assert a['R']>8*r['Rs'] and a['Vh']>0
    assert calc(shape='mask')['squares']==.5
    b=calc(source='route')
    assert b['doses'][0]['symbol']=='P' and b['doses'][0]['active']<0
    assert b['stage'] and math.isclose(b['Rs'],1/sum(x['g'] for x in b['rows']))
    assert calc(B=0)['Ns'] is None
    calc(bad=True,f=0)
print('hallBar 1101–1110 passed')
