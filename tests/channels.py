from sheets_lab import experiment
import math
with experiment('channels') as calc:
    a=calc()
    assert len(a['angles'])==13 and len(a['map'])==73*46
    b=calc(theta=8)
    assert a['fraction']>100*b['fraction']
    assert calc(theta=0,L=.1)['fraction']<a['fraction']
    assert calc(E=400,u=.2)['ax']==a['ax']/2
    assert calc(A=1)['fraction']==0
    assert abs(sum(r['total'] for r in a['rows'])*a['rows'][1]['x']-1)<.001
print('channels 551–560 passed')
