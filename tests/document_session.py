from science import studio
import json
with studio() as p:
    p.on('dialog',lambda d:d.accept())
    def ready():
        p.wait_for_function('!worker && result && !lastError')
    def service(name):
        p.click('#services')
        p.click('[data-action="'+name+'"]')
    def route():return p.input_value('#editor')
    def tab(i):
        p.click('[data-tab="'+str(i)+'"]')
        ready()
    def close():
        p.click('#project')
        p.click('#closeTab')
    case='GRID DXSI=.02 XMAX=2\nSUBSTR ELEM=Boron CONC=1e15\nPLOT\nTITLE TITLE="Second"\nSUBSTR ELEM=Phosphorus CONC=1e16\nPLOT'
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#code')
        p.fill('#editor',case)
        p.click('#visual')
        p.click('#run')
        ready()
        p.select_option('#stage','0')
        p.select_option('#quantity','active')
        service('macro')
        p.click('#record')
        p.click('.TITLE')
        p.fill('#field0','New')
        p.click('#newTab')
        ready()
        assert p.evaluate('recording===null')
        n=p.evaluate('active')
        tab(n-1)
        assert p.input_value('#stage')=='0' and p.input_value('#quantity')=='active',p.evaluate('[stage.value,quantity.value,docs[active].stage,docs[active].quantity]')
        assert p.evaluate('result.plots[1].curves[0].symbol')=='P'
        expected=p.evaluate("recording.join('\\n')")
        assert 'TITLE' in expected and 'New' in expected
        for i in range(2):
            tab(n)
            tab(n-1)
            assert p.evaluate("recording.join('\\n')")==expected
        before=route()
        close()
        p.click('#closeCancel')
        assert route()==before
        close()
        with p.expect_download() as dl:p.click('#closeSave')
        raw=dl.value.path().read_text(encoding='utf8')
        assert json.loads(raw)['routes'][n-1]['session']['partial']==expected
        p.click('#closeDiscard')
        ready()
        assert route()!=before
        p.click('#project')
        p.click('#reopenRoute')
        ready()
        assert route()==before and p.evaluate("recording.join('\\n')")==expected
        p.evaluate('s=>hydrate(s)',raw)
        ready()
        service('macro')
        p.click('#recResume')
        assert p.evaluate("recording.join('\\n')")==expected
        service('macro')
        p.click('#record')
        p.click('#close')
        tab(n)
    service('compat')
    assert 'AskAboutSave_' in p.text_content('#documentProof')
    print('1771–1800 · tab isolation, TITLE, close, reopen and recovery passed')
