from science import studio

with studio() as p:
    downloads=[]
    p.on('download',lambda f:downloads.append(f.suggested_filename))
    for lang in ['ru','en','zh']:
        for i in range(2):
            p.reload()
            p.wait_for_selector('#canvas svg')
            p.select_option('#lang',lang)
            key='trial'+lang+str(i)
            p.evaluate("key=>{files[key+'.mac']='PLOT';files[key+'.ma~']='old'}",key)
            p.click('#services')
            p.click('[data-action="macro"]')
            p.fill('#snippetName','   ')
            p.fill('#fragment','GRID')
            before=p.input_value('#editor')
            snapshot=lambda:p.evaluate('JSON.stringify(files)')
            old=snapshot()
            for button in ['saveSnippet','saveWinMacro','linkMacro']:
                p.click('#'+button)
                assert p.evaluate("!$('snippetName').validity.valid")
            assert not downloads and old==snapshot()
            p.fill('#snippetName',key+'.MAC')
            p.once('dialog',lambda d:d.dismiss())
            p.click('#linkMacro')
            assert p.input_value('#editor')==before and old==snapshot()
            assert p.input_value('#fragment')=='GRID'
            assert 'MAC_KEEP' in p.text_content('#recLog')
            p.click('#close')
            p.once('dialog',lambda d:d.accept())
            assert p.evaluate("hydrate(JSON.stringify(projectState()))")
            p.wait_for_function('!worker')
            p.click('#services')
            p.click('[data-action="macro"]')
            assert p.input_value('#fragment')=='GRID' and p.input_value('#snippetName')==key+'.MAC'
            p.once('dialog',lambda d:d.accept())
            p.click('#linkMacro')
            assert p.evaluate('docs[active].projectDirty')
            assert p.evaluate("key=>[files[key+'.mac'],files[key+'.ma~'],files[key+'.mac.2~']]",key)==['GRID','old','PLOT']
            assert key+'.MAC' in p.input_value('#editor')
print('Macro file names, cancel and backup passed twice per locale')
