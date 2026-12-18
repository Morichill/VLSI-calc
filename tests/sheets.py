from science import studio
import math
with studio() as p:
    p.click('#materials')
    def result():
        p.click('#matCommit')
        return p.evaluate('docs[active].materials.at(-1).result.model')
    for code in ['MoS2','WSe2','hBN','graphene']:
        p.select_option('#matList',code+'.sheet')
        assert result()['height_nm']==float(p.input_value('#mat_t'))
    a=result()
    p.fill('#mat_t','.67')
    b=result()
    assert math.isclose(b['sheet_cm2'],2*a['sheet_cm2'])
    p.select_option('#mat_fix','2D')
    p.fill('#mat_layers','3')
    p.fill('#mat_gap','.2')
    c=result()
    assert c['sheet_cm2']==3e12 and math.isclose(c['height_nm'],2.41)
    assert c['transverse_S_m']<a['transverse_S_m'] and c['conductance_S']==3*a['conductance_S']
    p.fill('#mat_layers','1.5')
    assert p.is_disabled('#matCommit')
    p.select_option('#matList','IGZO.amorphous')
    p.fill('#mat_deep','0')
    d=result()
    assert math.isclose(d['states_cm3'],3e18*.04*(1-math.exp(-25)))
    with p.expect_download() as dl:p.click('#igzoCsv')
    assert len(dl.value.path().read_text().splitlines())==202
print('Thin materials 0381–0390 passed')
