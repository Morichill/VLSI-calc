from sheets_lab import experiment
import math
with experiment('target') as calc:
    a=calc()
    assert math.isclose(a['balance'],1e15) and a['layers'][1]['variance_keV2']>0
    def stack(d):return f'{d} .38 .95 .25\n1 .33 .94 .3'
    b=calc(stack=stack(.3))
    assert b['layers'][0]['retained']>a['layers'][0]['retained']
    assert b['layers'][1]['retained']<a['layers'][1]['retained']
    assert calc(stack=stack(a['shield']))['layers'][0]['pass']<=.001
    c=calc(stack='.1 .5 1 0\n.1 .5 1 0\n.3 .5 1 0')
    assert abs(c['layers'][2]['entrance_keV']-40)<1e-9 and c['escaped']==0
    assert math.isclose(sum(x['loss_keV'] for x in c['layers']),80)
    assert math.isclose(sum(q['D'] for q in c['rows']),1e15)
    calc(bad=True,stack='.1 .5 1 0')
print('target 531–540 passed')
