from sheets_lab import experiment
import math
with experiment('beam') as calc:
    a=calc()
    assert a['atoms']==3*a['dose'] and a['charges']==a['dose']
    assert math.isclose(sum(r['count']*r['energy'] for r in a['fragments']),80)
    assert math.isclose(sum(r['ions_cm2'] for r in a['rows'])/800,a['dose'])
    assert a['fragments'][1]['dose']==2*a['dose']
    b=calc(q=2,heavy=0)
    assert b['dose']==a['dose']/2 and b['E']==160 and b['fragments'][0]['A']==10
    assert calc(ion='P')['atoms']==b['dose']
    calc(bad=True,q=1.5)
print('beam 501–510 passed')
