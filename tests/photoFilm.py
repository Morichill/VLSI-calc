from sheets_lab import experiment
import math
with experiment('photoFilm') as calc:
    calc(bad=True,illum='last')
    r=calc(illum='demo')
    assert math.isclose(r['h'],.595) and r['latent']==r['positive']
    assert math.isclose(sum(a['acid0'] for a in r['rows']),sum(a['acid'] for a in r['rows']))
    b=calc(tone='neg')
    assert b['negative']==b['latent']!=r['latent'] and b['bleach']==r['bleach']
    u=calc(reflect=0,D=0)
    assert u['rows'][0]['M']<u['rows'][-1]['M']
    assert all(q['acid']==q['acid0'] for q in u['rows'])
    z=calc(dose=0,rpm=6000)
    assert z['h']<r['h'] and all(q['M']==1 and q['positive']==q['negative']==0 for q in z['rows'])
print('photoFilm 941–950 passed')
