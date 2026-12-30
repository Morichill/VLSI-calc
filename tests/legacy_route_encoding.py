"""Test original code-page inputs through the normal route and attachment import."""
from science import studio


def route(title, encoding, name):
    text = 'TITLE TITLE="'+title+'"\r\nGRID DXSI=.02um XMAX=2um\r\nSUBSTR ELEM=Boron CONC=1e15\r\nPLOT\r\n'
    return {'name': name, 'mimeType': 'application/octet-stream', 'buffer': text.encode(encoding)}


with studio() as page:
    page.click('#code')
    cases = [
        ('Пластина №7', 'cp1251', 'auto'),
        ('Образец 硅', 'utf-8-sig', 'auto'),
        ('Отжиг ё ║', 'cp866', 'cp866'),
        ('Étalon – série µ', 'cp1252', 'cp1252'),
    ]
    for index,(title,encoding,policy) in enumerate(cases):
        if policy!='auto':
            page.click('#project')
            page.select_option('#routeFileEncoding',policy)
            page.click('#close')
        page.set_input_files('#files', route(title,encoding,f'legacy-{index}.ice'))
        page.wait_for_function("(title)=>current?.title===title&&!worker",arg=title)
        assert title in page.input_value('#editor')

    # Keep a separate legacy macro attachment with original characters.
    page.click('#project')
    page.select_option('#routeFileEncoding','cp1251')
    page.set_input_files('#dataInput', {'name':'recipe.mac','mimeType':'application/octet-stream',
        'buffer':'* Отжиг №7\r\nPRINT ALL=TRUE\r\n'.encode('cp1251')})
    page.wait_for_function("files['recipe.mac']?.includes('Отжиг №7')")
    assert page.evaluate("files['recipe.mac']") == '* Отжиг №7\r\nPRINT ALL=TRUE\r\n'
    page.click('#close')
    original = ('TITLE TITLE="До опыта"\r\n* Служебная строка\rTITLE TITLE="скрытый"\r'
                'GRID DXSI=bad\r\nGRID DXSI=.02um XMAX=2um\r\nSUBSTR ELEM=Boron CONC=1e15\r\nPLOT\r\n')
    page.set_input_files('#files', {'name':'old-returns.ice','mimeType':'application/octet-stream',
        'buffer':original.encode('cp1251')})
    page.wait_for_function("current?.title==='До опыта'&&!worker")
    assert '*TITLE TITLE="скрытый"\n*GRID DXSI=bad\n' in page.input_value('#editor')

print('UTF-8/BOM, automatic CP1251, selected CP866/CP1252, macro attachment and legacy CR comments passed')
