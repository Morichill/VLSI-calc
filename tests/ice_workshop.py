from science import studio
with studio() as p:
    p.click('#code')
    p.click('#services')
    p.click('[data-action="compat"]')
    p.click('#iceBench')
    for i in range(20):
        p.select_option('#icePair',str(i))
        assert 'EXE ✓' in p.inner_text('#iceStatus')
        assert p.locator('#iceInspection mark').count()>0,i
        p.click('#iceTest')
        assert p.is_enabled('#iceInsert'),i
        p.click('#iceGood')
        assert p.locator('#iceInspection mark').count()==0
    p.set_input_files('#iceFile',dict(name='test.ice',mimeType='text/plain',buffer='TITLE TITLE="Пример"\r\n'.encode('cp866')))
    p.select_option('#icePage','CP866')
    p.wait_for_function("document.querySelector('#iceDraft').value.includes('Пример')")
    p.click('#iceTest')
    p.click('#iceInsert')
    assert 'Пример' in p.input_value('#editor')
print('1501–1700 · previews, spans, transfer and CP866 passed')
