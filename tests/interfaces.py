from science import studio
with studio() as p:
    p.click('#materials')
    p.click('#interfaceLab')
    assert p.is_disabled('#pairStore')
    for k,v in {'K':4,'jump':.3,'vA':100,'vB':400,'Q':-3e10,'thetaA':30,'thetaB':120,'R':1e-8,'gamma':0}.items():
        p.fill('#pair_'+k,str(v))
    p.fill('#pairDit','0,1e11\n0.4,3e11')
    assert '80000000000' in p.inner_text('#pairMsg')
    p.click('#pairStore')
    p.click('#pairSwap')
    assert float(p.input_value('#pair_K'))==.25 and p.input_value('#pair_jump')=='-0.3'
    assert p.input_value('#pair_vA')=='400' and p.input_value('#pair_thetaA')=='120'
    assert float(p.input_value('#pair_Q'))==-3e10
    p.click('#pairStore')
    pr=p.evaluate('projectState()')
    assert len(pr['routes'][0]['pairs'])==1
    p.on('dialog',lambda d:d.accept())
    assert p.evaluate('x=>hydrate(JSON.stringify(x))',pr)
    p.click('#materials')
    p.click('#interfaceLab')
    assert p.input_value('#sideA')=='SiO2.thermal' and p.input_value('#pair_K')=='0.25'
    p.fill('#pairDit','1,1e13\n0,0')
    assert p.is_disabled('#pairJSON')
    p.select_option('#sideB','InP.zb')
    assert p.input_value('#pair_K')=='' and 'Dit' in p.inner_text('#pairMsg')
print('Interfaces 0391–0400 passed')
