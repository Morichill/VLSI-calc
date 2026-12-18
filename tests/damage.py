from sheets_lab import experiment
import math
with experiment('damage') as calc:
    a=calc()
    assert not a['bands'] and a['peakC']!=a['peakV']
    assert a['damage_eV']<1500 and a['pairs']>0
    v=sum(q['V'] for q in a['rows'])
    assert math.isclose(v,sum(q['I'] for q in a['rows']))
    assert math.isclose(v*a['dx']*1e-8,1e15*a['pairs'])
    assert math.isclose(sum(q['Va'] for q in a['rows'])/v,math.exp(-1/3))
    assert calc(dose=4e15)['bands']
    assert calc(recomb=100)['bands']==[]
    assert calc(Ed=50)['pairs']<a['pairs']
print('damage 571–580 passed')
