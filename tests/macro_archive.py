"""Use the macro editor, step replay and debugger with real single-byte files."""
import json

from science import studio


def archive(name, text, encoding):
    return {'name': name, 'mimeType': 'application/octet-stream', 'buffer': text.encode(encoding)}


with studio() as p:
    p.set_default_timeout(30_000)
    p.on('dialog', lambda dialog: dialog.accept())
    downloads = []
    p.on('download', lambda item: downloads.append(item.suggested_filename))

    def service(action='macro'):
        p.click('#services')
        p.click(f'[data-action="{action}"]')

    def save(button):
        with p.expect_download() as result:
            p.click('#' + button)
        return result.value.path().read_bytes()

    def load(file):
        with p.expect_file_chooser() as picker:
            p.click('#loadSnippet')
        picker.value.set_files(file)
        p.wait_for_function("name=>$('snippetName').value===name", arg=file['name'])

    for language, policy, page, title, filename, warning in [
        ('ru', 'auto', 'cp1251', 'Опыт № 7', 'рост ё', 'Символ'),
        ('en', 'cp866', 'cp866', 'Пластина ё ║', 'слой 7', 'Character'),
        ('zh', 'cp1252', 'cp1252', 'Étalon – série µ', 'mesuré €1', '代码页'),
    ]:
        p.select_option('#lang', language)
        p.click('#project')
        p.select_option('#routeFileEncoding', policy)
        p.click('#close')
        service()
        assert p.input_value('#snippetEncoding') == policy
        assert p.input_value('#macroEncoding') == page
        original = p.input_value('#editor')
        name = f'archive-{language}.mac'
        title_row = f'TITLE TITLE="{title}"'
        plot_row = f'PLOT SCREEN=TRUE PLOTFIL="{filename}.plt"'
        # A CR alone does not end a Win386 comment. Keep the empty first line
        # through preview, project reload and cancel, including the textarea.
        source = f'\r\n* archive\rGRID DXSI=bad\r\n{title_row}\r\n{plot_row}\r\n'
        draft = f'\n* archive\n*GRID DXSI=bad\n{title_row}\n{plot_row}\n'
        load(archive(name, source, page))
        assert p.input_value('#fragment') == draft
        assert save('saveSnippet') == draft.encode('utf-8')
        expected = f'TITLE    TITLE="{title}" \r\nPLOT     SCREEN=TRUE PLOTFIL="{filename}.plt" \r\n'
        assert save('saveWinMacro') == expected.encode(page)
        assert downloads[-1] == name.replace('.mac', '.ice')
        assert p.text_content('#macroOutput') == expected

        p.click('#recPreview')
        p.click('#recStep')
        assert title in p.text_content('#recProgress') and filename not in p.text_content('#recProgress')
        p.evaluate("()=>hydrate(JSON.stringify(projectState()))")
        p.wait_for_function('!worker')
        service()
        assert p.input_value('#snippetName') == name and p.input_value('#macroEncoding') == page
        assert p.is_disabled('#macroEncoding')
        p.click('#recStep')
        assert filename in p.text_content('#recProgress') and p.is_disabled('#recStep')
        p.click('#recDiscard')
        assert p.input_value('#editor') == original
        assert p.input_value('#fragment') == draft and p.input_value('#snippetName') == name

        # UTF-8 output remains available even when a Win386 page cannot encode a title.
        chinese = '\n* note\nTITLE TITLE="硅"'
        p.fill('#fragment', chinese)
        count = len(downloads)
        for action in ['saveWinMacro', 'seeWinMacro', 'recPreview']:
            p.click('#' + action)
            error = p.text_content('#macroOutput')
            assert warning in error and f'{name} · 3 · {page.upper()} · U+7845' in error, error
            assert p.is_visible('#recPreview') and p.input_value('#fragment') == chinese
        assert len(downloads) == count
        assert save('saveSnippet') == chinese.encode('utf-8')
        p.click('#close')

        # The debugger exports expanded source records, without %g formatting.
        root = 'MACRO FILE=sample.mac\r\nGRID DXSI=20nm XMAX=1um\r\nSUBSTR ELEM=Boron CONC=1e15cm^-3\r\nPLOT'
        route_name = f'run-{language}.ice'
        p.set_input_files('#files', [
            archive(route_name, root, page),
            archive('sample.mac', title_row, page),
        ])
        p.wait_for_function("name=>fileName===name&&!worker", arg=route_name)
        assert p.evaluate('current?.title') == title, p.evaluate('[lastError, current?.title]')
        service('macroTrace')
        assert p.input_value('#macroEncoding') == page
        other = 'cp1251' if page == 'cp1252' else 'cp1252'
        p.select_option('#macroEncoding', other)
        p.click('#winExport')
        error = p.text_content('#winExportError')
        assert warning in error and f'sample.mac · 1 · {other.upper()}' in error, error
        p.select_option('#macroEncoding', page)
        assert not p.text_content('#winExportError')
        flat = root.replace('MACRO FILE=sample.mac', title_row).replace('20nm', '0.02um')
        assert save('winExport') == (flat + '\r\n').encode(page)
        p.click('#close')

        # Record a real edit and export from the comparison journal.
        p.click('#code')
        p.fill('#editor', 'GRID DXSI=.01um XMAX=1um\nPLOT')
        p.click('#visual')
        service()
        p.click('#record')
        p.click('#add')
        p.select_option('#cmd', 'TITLE')
        p.click('#insert')
        p.fill('#field0', title)
        p.click('#apply')
        service()
        p.click('#record')
        assert title in p.input_value('#fragment')
        p.click('#recAudit')
        assert p.get_attribute('#iceRecordingSummary', 'data-matches') == 'true'
        assert save('saveIceRecordingMacro') == f'TITLE    TITLE="{title}" \r\n'.encode(page)
        report = json.loads(save('sheetJSON'))
        assert report['conditions']['encoding'] == page
        assert report['conditions']['recordingSource'] == 'editor'
        assert report['replay'] == report['conditions']['observed']
        p.click('#close')
        print(language, page, 'macro editor, replay, debugger and recording journal passed', flush=True)

    service()
    p.select_option('#snippetEncoding', 'utf8')
    load(archive('modern.mac', 'TITLE TITLE="硅"', 'utf-8-sig'))
    legacy = archive('legacy.mac', 'TITLE TITLE="Пластина ё"', 'cp866')
    p.set_input_files('#snippetFile', legacy)
    p.wait_for_function("!$('macroOutput').hidden && $('macroOutput').textContent.includes('legacy.mac')")
    assert p.input_value('#snippetName') == 'modern.mac'
    assert p.input_value('#fragment') == 'TITLE TITLE="硅"'
    p.select_option('#snippetEncoding', 'cp866')
    load(legacy)
    assert save('saveWinMacro') == 'TITLE    TITLE="Пластина ё" \r\n'.encode('cp866')
    assert p.evaluate('routeFileEncoding') == 'cp1252'
    p.click('#recPreview')
    p.click('#recDiscard')
    assert p.input_value('#snippetEncoding') == p.input_value('#macroEncoding') == 'cp866'

    # One physical command can span two 72-byte writer rows. Step and commit
    # the whole title without inserting an unreviewed GRID or deposition.
    long_title = 'ё' * 57
    original = p.input_value('#editor')
    rows = [f'TITLE TITLE="{long_title}"', 'GRID DXSI=1e+um[S] XMAX=1e.3']
    rows += ['DEPOSIT OXTHI=20nm'] * 100
    p.fill('#fragment', '\n'.join(rows))
    p.click('#seeWinMacro')
    output = p.text_content('#macroOutput')
    assert output.startswith(f'TITLE    \r\n         TITLE={long_title} \r\nGRID     DXSI=1um[S] XMAX=1um \r\n')
    assert output.count('DEPOSIT  OXTHI=0.02um \r\n') == 100
    p.click('#recPreview')
    p.click('#recStep')
    progress = p.text_content('#recProgress')
    assert long_title in progress and 'GRID' not in progress
    p.click('#recCommit')
    assert long_title in p.input_value('#editor') and '1um[S]' not in p.input_value('#editor')
    p.click('#undo')
    assert p.input_value('#editor') == original
    service()
    p.select_option('#snippetEncoding', 'cp866')
    load(legacy)

    # Finish a simulated slow file read after an edit. The edit has priority.
    p.evaluate("""async()=>{
        const input=$('snippetFile'), transfer=new DataTransfer();
        transfer.items.add(new File([], 'late.mac'));
        input.files=transfer.files;
        let finish;
        input.files[0].arrayBuffer=()=>new Promise(resolve=>finish=resolve);
        const pending=input.onchange();
        $('fragment').value='PLOT';
        $('fragment').dispatchEvent(new Event('input'));
        finish(new TextEncoder().encode('END'));
        await pending;
    }""")
    assert p.input_value('#fragment') == 'PLOT' and p.input_value('#snippetName') == 'legacy.mac'

print('Macro editor and debugger: CP1251/866/1252, UTF-8, recovery, diagnostics and late reads passed in RU/EN/ZH')
