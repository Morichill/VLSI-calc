from sheets_lab import experiment
import math
with experiment('wireDot') as calc:
    a=calc()
    assert math.isclose(a['bands'][1]['E'],a['bands'][2]['E'])
    assert a['rows'][0]['G']==0 and a['rows'][-1]['channels']==8
    assert math.isclose(a['add'][1]-a['add'][0],2*a['Ec'])
    assert max(a['map'])>0 and min(a['map'])==0
    assert a['states'][0]['E']>a['bands'][0]['E']
    b=calc(b=10)
    assert not math.isclose(b['bands'][1]['E'],b['bands'][2]['E'])
    c=calc(shape='radial')
    assert c['bands'][1]['E']==c['bands'][2]['E']
    assert math.isclose(c['bands'][0]['E']/4,calc(R=12)['bands'][0]['E'])
    calc(bad=True,index=2.5)
print('wireDot 1231–1240 passed')
