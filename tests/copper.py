from sheets_lab import experiment
import math
with experiment('copper') as calc:
    r=calc()
    a=r['rows']
    assert math.isclose(r['mass'],r['netCharge']*63.546e3/(2*96485))
    assert a[0]['j']>a[-1]['j']>0 and a[-1]['migrationGain']>0
    assert all(math.isclose(q['bath']+q['over']+q['seed'],.18) for q in a)
    b=calc(duty=1)
    assert b['mass']>r['mass'] and math.isclose(b['netCharge'],b['charge']*.95)
    assert calc(S=10)['mass']<b['mass']
    assert calc(duty=0)['mass']==0
    assert calc(h=2000,duty=1,S=1)['rows'][-1]['j']>a[-1]['j']
    calc(bad=True,h=0)
print('copper 871–880 passed')
