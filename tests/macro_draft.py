"""A macro draft belongs to its route and survives dialog close and project reload."""
import json

from science import studio


with studio() as p:
    p.set_default_timeout(30_000)
    p.on('dialog', lambda dialog: dialog.accept())

    def open_macro():
        p.click('#services')
        p.click('[data-action="macro"]')

    def check_fields(draft):
        assert p.input_value('#snippetName') == draft['name']
        assert p.input_value('#fragment') == draft['text']
        assert p.input_value('#snippetEncoding') == draft['readAs']
        assert p.input_value('#macroEncoding') == draft['encoding']

    draft = dict(name='опыт 7.mac', text='\n* TITLE "ignored"\nTITLE TITLE "Пластина ё"\n\n',
                 readAs='cp866', encoding='cp1251')
    original = p.input_value('#editor')
    open_macro()
    p.fill('#fragment', draft['text'])
    assert p.evaluate('docs[active].macroDirty && pendingProjectChanges()')
    p.fill('#snippetName', draft['name'])
    p.select_option('#snippetEncoding', draft['readAs'])
    p.select_option('#macroEncoding', draft['encoding'])
    assert p.evaluate('recState().draft') == draft
    p.click('#close')
    open_macro()
    check_fields(draft)
    assert p.input_value('#editor') == original
    p.click('#close')

    p.click('#project')
    p.fill('#projectName', 'archive-draft')
    with p.expect_download() as save:
        p.click('#writeProject')
    raw = save.value.path().read_bytes()
    doc = json.loads(raw)
    assert doc['routes'][doc['active']]['session']['draft'] == draft
    p.wait_for_function('!savingProject && !docs[active].macroDirty')
    p.reload()
    p.wait_for_selector('#canvas svg')
    p.set_input_files('#files', {'name': 'draft.vlsi', 'mimeType': 'application/json', 'buffer': raw})
    p.wait_for_function("projectName==='archive-draft' && !worker")
    open_macro()
    check_fields(draft)
    p.click('#recPreview')
    p.click('#recStep')
    p.click('#recDiscard')
    check_fields(draft)
    assert p.input_value('#editor') == original
    p.fill('#fragment', '')
    p.click('#close')
    open_macro()
    assert p.input_value('#fragment') == ''
    p.click('#close')
    assert p.evaluate("readSession({retry:{name:'old.mac',text:'PLOT'}}).draft") == dict(name='old.mac', text='PLOT')
    assert p.evaluate("draft=>readSession({previewSource:draft}).draft", draft) == draft
    assert p.evaluate("readSession({draft:{name:'bad.mac',text:[],encoding:'cp866'}}).draft") is None
    damaged = dict(draft, readAs='wrong', encoding=['cp1252'])
    assert p.evaluate("draft=>readSession({draft}).draft", damaged) == dict(name=draft['name'], text=draft['text'])

    for language, hint in [('ru', 'Завершите'), ('en', 'Stop recording'), ('zh', '停止录制')]:
        p.select_option('#lang', language)
        open_macro()
        p.fill('#fragment', draft['text'])
        p.click('#record')
        for paused in [False, True]:
            if paused:
                assert p.evaluate("hydrate(JSON.stringify(projectState()))")
                p.wait_for_function('!worker')
            open_macro()
            assert p.is_visible('#recResume') == paused
            assert hint in p.text_content('#recReadOnly')
            assert not p.is_editable('#fragment') and not p.is_editable('#snippetName')
            assert all(p.is_disabled('#'+button) for button in ['rangeMacro', 'loadSnippet', 'snippetFile'])
        p.click('#recCancel')
        assert p.is_editable('#fragment') and p.input_value('#fragment') == draft['text']
        manual = 'IMPLANT ELEM=Boron ENERGY=75keV DOSE=1e13cm^-2'
        p.fill('#fragment', manual)
        p.click('#record')
        open_macro()
        p.click('#record')
        check_fields(dict(draft, text=manual))
        assert p.evaluate('recState().draft.text') == manual
        p.click('#close')

print('Macro draft, VLSI reload, legacy sessions and protected recording in RU/EN/ZH passed')
