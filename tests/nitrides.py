from science import studio
with studio() as p:
    p.click('#materials')
    p.select_option('#matList','AlGaN.wz')
    for pol in ['Ga','N']:
        p.select_option('#mat_polarity',pol)
        p.click('#matCommit')
    a,b=p.evaluate('docs[active].materials.map(r=>r.result.model)')
    assert abs(a['bound_C_m2']-.013)<1e-14 and a['bound_C_m2']==-b['bound_C_m2']
    assert abs(a['dEc_eV']-a['dEv_eV']-(a['Eg_eV']-3.4))<1e-14
    p.fill('#mat_epsX','.01')
    p.fill('#mat_e15','-.32')
    p.fill('#mat_gxz','.02')
    p.click('#matCommit')
    row=p.evaluate('docs[active].materials.at(-1).result.model')
    assert abs(row['piezo_C_m2'][0]-.0064)<1e-12 and row['piezo_C_m2'][2]>0
    for name in ['GaN','AlN','InN','InGaN']:
        p.select_option('#matList',name+'.wz')
        p.click('#matCommit')
        assert p.locator('#matResult svg path').count()==3
    assert p.evaluate('docs[active].materials[3].result.model.bound_C_m2')==0
    assert p.evaluate('docs[active].materials.at(-1).result.model.dEc_eV')<0
print('Nitrides 0341–0350 passed')
