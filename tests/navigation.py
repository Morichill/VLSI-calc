from science import studio
import json
recipe='GRID DXSI=.02 XMAX=2\nSUBSTR ELEM=B CONC=1e15\nPLOT\nDEPOSIT OXTHI=.05\nPLOT'
for repeat in range(2):
    with studio() as p:
        p.on('dialog',lambda d:d.accept())
        def ready():
            p.wait_for_function('!worker && result && !lastError')
        def service(name):
            p.click('#services')
            p.click('[data-action="'+name+'"]')
        def save():return p.evaluate('JSON.stringify(projectState())')
        def restore(s):p.evaluate('s=>hydrate(s)',s)
        def step(i):
            service('macroTrace')
            p.click('[data-trace="'+str(i)+'"]')
            p.click('#stepThrough')
            ready()
        p.click('#code')
        p.fill('#editor',recipe)
        p.click('#visual')
        p.click('#run')
        ready()
        service('macro')
        p.click('#record')
        p.select_option('#stage','0')
        p.press('#stage','PageDown')
        assert p.input_value('#stage')=='1'
        p.press('#stage','Escape')
        assert p.input_value('#stage')=='0'
        saved=save()
        p.select_option('#lang','en')
        restore(saved)
        ready()
        assert p.input_value('#stage')=='0'
        service('macro')
        p.click('#recResume')
        step(4)
        assert p.evaluate('result.plots.length')==2
        step(2)
        assert p.evaluate('result.plots.length')==1
        # Stop within the same task so the worker cannot win the race.
        p.evaluate("()=>{run(null,null,debugStop);$('run').click();interruptRun()}")
        assert p.evaluate('!worker && navigation().stopped')
        assert p.input_value('#editor')==recipe
        assert p.evaluate("recording.join('')")==''
        saved=save()
        events=[r[0] for r in json.loads(saved)['routes'][0]['session']['log']]
        assert {'PLOT_PAGE','BREAK_SET','BREAK_BACK','INTERRUPT'}<=set(events)
        assert events.count('INTERRUPT')==1
        p.select_option('#lang','zh')
        restore(saved)
        assert p.evaluate('!worker && !result && navigation().stopped')
        p.click('#run')
        ready()
        assert p.evaluate('debugStop.line===2 && result.plots.length===1')
        service('macro')
        p.click('#recResume')
        p.click('#code')
        for suffix in ['DEPOSIT OXTHI=-1','DEPOSIT OXTHI=-2']:
            p.fill('#editor',recipe+'\n'+suffix)
            p.click('#run')
            p.wait_for_selector('#error:not([hidden])')
        before=p.input_value('#editor')
        p.click('#error')
        p.click('#olderError')
        assert '-1' in p.text_content('#errorSource') and p.is_disabled('#goError')
        p.click('#newerError')
        assert p.is_enabled('#goError')
        p.click('#close')
        assert p.input_value('#editor')==before and p.evaluate("recording.join('')")==''
        p.fill('#editor',before+'\nDEPOSIT OXTHI=-1\nPLOT')
        p.select_option('#lang','ru')
        restore(save())
        p.wait_for_function('!worker')
        service('errorsBack')
        p.click('#olderError')
        assert '-1' in p.text_content('#errorSource')
        p.click('#close')
        restore(save())
        p.wait_for_function('!worker')
        service('errorsBack')
        assert '-1' in p.text_content('#errorSource')
        p.click('#goError')
        assert p.evaluate("sourceLines().slice(0,6).join('\\n').length<$('editor').selectionStart")
        service('compat')
        assert 'RESINP' in p.text_content('#navProof')
print('1821–1860 PLOT, StepTo, stop/restart and error history passed twice')
