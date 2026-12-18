from science import studio
from math import isclose,pi
with studio() as p:
    p.click('#materials')
    def save():
        p.click('#matCommit')
        return p.evaluate('docs[active].materials.at(-1).result.model')
    for f,r in [('Al',2.65),('Cu',1.68)]:
        p.select_option('#matList',f+'.contact')
        p.fill('#mat_specular','1')
        a=save()
        assert isclose(a['line']['R_Ohm'],r*1e5/30000)
        assert isclose(a['refs'][0]['R_Ohm']/a['refs'][1]['R_Ohm'],2.65/1.68)
    p.fill('#mat_specular','0')
    assert save()['line']['R_Ohm']>a['line']['R_Ohm']
    p.select_option('#mat_liner','TaN')
    p.fill('#mat_width','10')
    assert p.is_disabled('#matCommit')
    p.select_option('#matList','W.contact')
    p.fill('#mat_vias','4')
    assert isclose(save()['via_Ohm'],5.6*10*400/(pi*120**2))
    p.fill('#mat_vias','1.5')
    assert p.is_disabled('#matCommit')
    for code in ['Ti','TiN','TaN','Pt','NiSi','CoSi','CoSi2']:
        p.select_option('#matList',code+'.contact')
        assert save()['line']['sigma_S_m']>0
print('Metals 0371–0380 passed')
