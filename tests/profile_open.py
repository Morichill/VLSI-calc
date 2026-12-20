from science import studio

for lang in ['zh','en']:
    with studio() as p:
        def load():
            p.set_input_files('#files',dict(name='old.out',mimeType='text/plain',
                buffer=b'a\rb\rc\r0D0\rB total\r0 1D16\r2D-1 1D15\r1D30 1D30\r'))
        p.click('#services')
        p.click('[data-action="macro"]')
        p.click('#record')
        before=p.input_value('#editor')
        p.once('dialog',lambda d:d.dismiss())
        load()
        p.wait_for_function("recState().log.some(row=>row[0]==='PROFILE_CANCEL')")
        assert p.input_value('#editor')==before and p.evaluate('recording.length===0')
        p.select_option('#lang',lang)
        p.once('dialog',lambda d:d.accept())
        load()
        p.wait_for_function("active===1 && !worker")
        assert not p.evaluate('lastError'),p.evaluate('lastError')
        assert 'XMAX=0.2um' in p.input_value('#editor')
        assert p.evaluate("result.plots[0].curves[0].symbol==='B'")
        p.once('dialog',lambda d:d.accept())
        p.evaluate("hydrate(JSON.stringify(projectState()))")
        p.wait_for_function("!worker && result && !lastError")
        p.click('[data-tab="0"]')
        p.wait_for_function('!worker')
        assert p.input_value('#editor')==before
        assert p.evaluate("recState().partial==='' && recState().log.some(r=>r[0]==='PROFILE_OPEN')")
print('1861–1870 experimental profiles with CR, D exponent, cancel and restore passed twice')
