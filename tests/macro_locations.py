"""Check scope, source positions and bounded trace rendering in the offline UI."""
from science import studio


with studio() as p:
    def trace():
        p.click('#services')
        p.click('[data-action="macroTrace"]')

    p.evaluate(r"""() => {
        files['outer.mac']='DEPOSIT OXTHI=20nm\n#@local D:length=100nm\nDEPOSIT OXTHI={{D}}\nMACRO FILE=inner.mac\n X={{D}}\n* after';
        files['inner.mac']='#@param X:length\nDEPOSIT OXTHI={{X}}\n* after\n';
    }""")
    p.click('#code')
    root = 'GRID DXSI=.01 XMAX=1\nSUBSTR ELEM=B CONC=1e15\n* comment\n\nMACRO FILE=outer.mac\nPLOT'
    p.fill('#editor', root)
    trace()
    p.click('[data-trace="2"]')
    assert 'D=100nm' not in p.inner_text('#callStack')
    p.fill('#condition', 'D=0.1µm')
    p.click('#runIf')
    p.wait_for_function('!worker && result && !lastError')
    assert p.evaluate('debugStop.label') == 'outer.mac #1 · 3'
    trace()
    assert 'D=100nm' in p.inner_text('#callStack')
    p.click('#stepOut')
    p.wait_for_function('!worker && result && !lastError')
    assert p.evaluate('debugStop.label') == 'inner.mac #1 · 2'
    assert p.evaluate('debugStop.line') == 6
    p.evaluate(r"""() => {
        files['inner.mac']='\n#@param X:time\nOXIDIZE TIME={{X}}';
        run();
    }""")
    p.wait_for_selector('#error:not([hidden])')
    assert p.evaluate('navigation().errors.at(-1).line') == 5
    assert p.evaluate('navigation().errors.at(-1).source') == 'MACRO FILE=outer.mac'
    assert 'outer.mac → inner.mac · 2' in p.inner_text('#error')
    trace()
    p.click('#traceFix')
    assert p.evaluate("""() => {
        const editor = $('editor');
        return editor.value.slice(editor.selectionStart, editor.selectionEnd);
    }""") == 'MACRO FILE=outer.mac'
    assert p.evaluate(r"""() => {
        const [route] = iceFolderRoutes({
            'batch/one.ice':'MACRO FILE=s.mac P=../shared.ref',
            'batch/s.mac':'#@param P:text\nPARAMS REFFIL="{{P}}"',
            'shared.ref':'sample'
        });
        return route.files['../shared.ref'];
    }""") == 'sample'
    p.evaluate(r"""() => {files['many.mac']='PLOT\n'.repeat(950)}""")
    p.fill('#editor', 'MACRO FILE=many.mac')
    for language in ['ru', 'en', 'zh']:
        p.select_option('#lang', language)
        trace()
        assert p.locator('#traceRows button').count() == 100
        assert p.inner_text('#traceRange') == '1–100 / 950'
        p.click('#traceNext')
        assert p.get_attribute('[aria-current=true][data-trace]', 'data-trace') == '100'
        p.keyboard.press('End')
        assert p.inner_text('#traceRange') == '901–950 / 950'
        assert p.locator('#traceRows button').count() == 50
        assert p.get_attribute('[aria-current=true][data-trace]', 'data-trace') == '949'
        p.keyboard.press('PageUp')
        assert p.get_attribute('[aria-current=true][data-trace]', 'data-trace') == '849'
        p.keyboard.press('Home')
        assert p.inner_text('#traceRange') == '1–100 / 950'
        p.click('#close')
    print('Macro source navigation, scope, unit aliases, nested step-out and keyboard paging passed')
