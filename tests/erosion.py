from sheets_lab import experiment
import math
with experiment('erosion') as calc:
    r=calc()
    assert r['a']>.6 and r['peak']<r['peak0']
    assert math.isclose(r['A']+r['B'],5e15*r['depth'])
    assert math.isclose(r['retained']+r['loss'],1e14)
    assert calc(ion='Xe')['depth']>r['depth']
    b=calc(back=1,mix=0)
    assert b['depth']==0 and b['peak0']==b['peak']
    calc(bad=True,Y='-1 1 1')
print('erosion 581–590 passed')
