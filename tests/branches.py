from science import studio
base='GRID DXSI=.02 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nDEPOSIT OXTHI=.05um[S]\nOPTIMIZE OXTHI=.08um MXSTEP=4'
for lang in ['en','zh']:
    with studio() as p:
        p.on('dialog',lambda d:d.accept())
        def ready():p.wait_for_function('!worker && result && !lastError')
        def service(name):
            p.click('#services')
            p.click('[data-action="'+name+'"]')
        def source(text):
            p.click('#code')
            p.fill('#editor',text)
            p.click('#visual')
        source(base)
        service('macro')
        p.click('#record')
        p.click('.DEPOSIT')
        p.select_option('#unit0','nm')
        assert p.input_value('#field0')=='50nm[S]'
        p.select_option('#unit0','um')
        assert p.input_value('#field0')=='.05um[S]'
        p.click('#cancelEdit')
        assert p.input_value('#editor')==base and p.evaluate('!recording.length')
        p.select_option('#unit0','nm')
        p.click('#apply')
        assert p.evaluate("recording[0].includes('50nm[S]')")
        assert '.05um[S]' in p.evaluate("winExport(expandICE(recording[0],files,iceKey))")
        p.click('#run')
        ready()
        p.click('#optimization')
        assert p.evaluate("result.studies[0].history.every(({optim:u},i)=>[u.counter,u.direction,u.stop,u.bounds,u.storedError].every((v,j)=>v===branchReference.search[0].states[i][j]))")
        p.select_option('#trial0','1')
        p.click('[data-branch="0"]')
        p.click('#close')
        before=p.input_value('#editor')
        assert '50nm[S]' in before and p.evaluate('docs.length===1 && recording.length===1')
        p.select_option('#lang',lang)
        p.evaluate("hydrate(JSON.stringify(projectState()))")
        ready()
        p.click('#optimization')
        assert p.input_value('#trial0')=='1'
        x=p.evaluate('result.studies[0].history[1].x[0]')
        p.click('[data-branch="0"]')
        p.click('#launchTrial')
        ready()
        assert p.evaluate('result.studies[0].history[0].x[0]')==x
        assert p.evaluate("docs[0].source")==before
        assert p.evaluate("result.studies[0].history.every(({optim:u},i)=>[u.counter,u.direction,u.stop,u.bounds,u.storedError].every((v,j)=>v===branchReference.search[1].states[i][j]))")
        # The failing command belongs to a macro. Leave its source intact.
        source('MACRO FILE=long.mac')
        p.evaluate("files['long.mac']='GRID DXSI=.02 XMAX=3\\nSUBSTR ELEM=B CONC=1e15\\n'+'COMMENT\\n'.repeat(998)+'PLOT'")
        p.click('#run')
        p.wait_for_selector('#error:not([hidden])')
        assert p.evaluate('lastError')=='1001|LIMIT|STEPS 1000'
        p.click('#error')
        p.click('#close')
        assert p.input_value('#editor')=='MACRO FILE=long.mac'
        p.click('#error')
        p.click('#runPrefix')
        ready()
        assert p.evaluate('debugStop.limit===1000')
        p.evaluate('hydrate(JSON.stringify(projectState()))')
        ready()
        assert p.evaluate("debugStop.limit===1000 && files['long.mac'].endsWith('PLOT')")
        service('compat')
        assert 'ReadProcessFile_' in p.text_content('#branchProof')
print('Unit changes, optimisation replay and STEPS prefix passed twice')
