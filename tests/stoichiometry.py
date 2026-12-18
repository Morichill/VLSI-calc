from science import studio
import json,math
with studio() as p:
    p.click('#chemLab')
    p.click('#stoichLab')
    def result():
        with p.expect_download() as dl:p.click('#reactionJson')
        return json.loads(dl.value.path().read_text())
    si=result()
    assert si['limiting']==['O2'] and si['amounts']==[.25,0,.75]
    assert math.isclose(si['volume_cm3'],.75*(60.083/2.2-28.085/2.329))
    assert '66.66667' in p.inner_text('#massResult')
    p.fill('#reactionDensity','')
    p.fill('#reaction','Al + O2 -> Al2O3')
    assert result()['coeff']==[4,3,2]
    p.fill('#reaction','Al^3+ + OH^- -> Al(OH)3')
    assert result()['coeff']==[1,3,1]
    p.fill('#reaction','Fe^3+ + e^- -> Fe^2+')
    assert result()['coeff']==[1,1,1]
    for bad in ['H2 + O2 -> H2O + H2O2','Si + N2 -> SiO2','Fe^3+ -> Fe^2+','Si()2 -> Si','H0 -> H']:
        p.fill('#reaction',bad)
        assert p.is_disabled('#reactionJson')
    assert p.evaluate("parseSpecies('Al2(SO4)3·18H2O').atoms")==dict(Al=2,S=3,O=30,H=36)
    assert p.evaluate("parseSpecies('K4[Fe(CN)6]').atoms")==dict(K=4,Fe=1,C=6,N=6)
    assert p.evaluate("balanceReaction('C2H6 + O2 -> CO2 + H2O').coeff")==[2,7,4,6]
print('Stoichiometry 0411–0420 passed')
