from science import studio
with studio() as p:
    p.click('#code')
    p.fill('#editor','grid DXSI=[void]um[S] XMAX=[void]um[S]\nSUBSTR ELEM=Boron CONC=1e15\nPLOT')
    p.click('#services')
    p.click('[data-action="compat"]')
    assert p.locator('#winRecords tr').count()==5
    p.check('#strictICE')
    p.click('#close')
    p.click('#run')
    p.fill('#void0','.02')
    p.fill('#void1','3')
    p.click('#voidRun')
    p.wait_for_function("result && !worker && current?.curves?.length===1")
    assert abs(p.evaluate('current.dx')-(3-.001)/149.5)<1e-8
    assert 'DXSI=.02um[S] XMAX=3um[S]' in p.input_value('#editor')
    p.fill('#editor','GRID DXSI=.02um XMAX=2eum\nSUBSTR ELEM=Boron CONC=1e15\nPLOT')
    p.click('#run')
    p.wait_for_function("result && !worker && current?.curves?.length===1")
    assert '2eum' in p.input_value('#editor')
    source='\ufeffGRID DXSI=[void]um[S] XMAX=[void]um[S]\nSUBSTR ELEM=Boron CONC=1e15\nPLOT'
    p.fill('#editor',source)
    p.click('#run')
    p.fill('#void0','.02')
    p.fill('#void1','2.5')
    p.click('#voidRun')
    assert p.input_value('#editor') == source.replace('[void]','.02',1).replace('[void]','2.5',1)
    p.wait_for_function("result && !worker && current?.curves?.length===1")
    source='GRID DXSI=.02um\0ignored XMAX=2um\nSUBSTR ELEM="Boron\0ignored" CONC=1e15\nPLOT SCREEN=TRUE\0ignored'
    p.fill('#editor',source)
    p.click('#run')
    p.wait_for_function("result && !worker && current?.curves?.length===1")
    assert p.input_value('#editor') == source
    source='TITLE TITLE=thermal\x0bprofile\u00a0run\nGRID DXSI=.02um XMAX=2um\nSUBSTR ELEM=Boron CONC=1e15\nPLOT'
    p.fill('#editor',source)
    p.click('#run')
    p.wait_for_function("(title)=>result && !worker && current?.title===title", arg='thermal\x0bprofile\u00a0run')
    assert p.input_value('#editor') == source
    source='GRID "note" DXSI=.02um XMAX=2um\nTITLE TITLE "old lot"\nSUBSTR ELEM=Boron CONC=1e15\nPLOT'
    p.fill('#editor',source)
    p.click('#run')
    p.wait_for_function("result && !worker && current?.title==='old lot'")
    assert p.input_value('#editor') == source
    p.fill('#editor','GRID DXSI=1e-31um XMAX=2um')
    p.click('#run')
    assert '11–17' in p.inner_text('#error')
    p.fill('#editor','grid dxsi=.03 XMAX=1')
    p.click('#run')
    assert '6–9' in p.inner_text('#error')
print('Win386 packed fields, placeholders, case and exponent limits passed')
