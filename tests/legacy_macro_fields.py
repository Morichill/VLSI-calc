"""Change a Win386 field written without '=' and keep the original layout."""
from science import studio

source = ('TITLE\n\n* TITLE "ignored"\n\tTITLE "old lot"\n'
          'GRID DXSI=.01um XMAX=1um\nSUBSTR ELEM "Boron" CONC=1e15cm^-3\n'
          'PLOT\n PLOTFIL "old lot.plt" SCREEN=TRUE')

with studio() as p:
    p.set_default_timeout(30_000)
    p.click('#code')
    for language, value in [('ru', 'Пластина ё'), ('en', 'new lot'), ('zh', '硅 样品')]:
        p.select_option('#lang', language)
        p.fill('#editor', source)
        assert p.evaluate('findIssues()') == []
        assert p.locator('#highlight .cmd').count() == 4
        assert p.locator('#highlight .key').count() == 7
        assert p.evaluate('blocks().map(o=>[o.line,o.end])') == [[0, 3], [4, 4], [5, 5], [6, 7]]
        p.click('.TITLE')
        assert p.input_value('#field0') == 'old lot'
        p.fill('#field0', value)
        p.click('#apply')
        edited = source.replace('"old lot"', f'"{value}"')
        assert p.input_value('#editor') == edited
        p.click('#formatCode')
        formatted = p.input_value('#editor')
        assert formatted.startswith('TITLE\n\n* TITLE "ignored"\n')
        assert f'TITLE="{value}"' in formatted
        assert 'ELEM="Boron"' in formatted and 'PLOTFIL="old lot.plt"' in formatted
        assert p.evaluate('findIssues()') == []
        p.click('#undo')
        assert p.input_value('#editor') == edited
        p.fill('#editor', 'GRID "label" DXSI=.01um XMAX=1um\nTITLE TITLE ""\nPLOT')
        assert p.evaluate('blocks().map(o=>o.p)') == [{'DXSI': '.01um', 'XMAX': '1um'}, {'TITLE': ''}, {}]
        p.click('#formatCode')
        assert p.input_value('#editor').startswith('GRID "label" DXSI=.01um XMAX=1um\n')
        p.fill('#editor', 'GRID DXSI=.01um\nTITLE "label"')
        assert p.evaluate('findIssues().map(i=>[i.line,i.token,i.error])') == [[1, 'TITLE', 'KEY']]

    p.fill('#editor', 'TITLE title "old lot"\nPLOT\n plotfil "old lot.plt"')
    p.click('#services')
    p.click('[data-action="macroTrace"]')
    assert p.locator('[data-trace]').count() == 2
    with p.expect_download() as save:
        p.click('#winExport')
    assert save.value.path().read_bytes() == b'TITLE TITLE "old lot"\r\nPLOT\r\n PLOTFIL "old lot.plt"\r\n'

print('Win386 implied quotes, command arguments, field edit, formatting and undo passed in RU/EN/ZH')
