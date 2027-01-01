"""Verify that File > Open sizes a grid using the same exponents as DLMESS."""
from science import studio

with studio() as page:
    for i, (header, row, end, depth, symbol) in enumerate([
        ('Active PHOS', '2.5-1 1.25+15', '1e30 0', .25, 'P'),
        ('ARS', '2*0.2', '0 1e30', .2, 'As'),
        ('Ga', '3.75D-1, 2e15', '1e30 1e30', .375, 'Ga'),
    ], 1):
        data='\r'.join(['Profile','Temperature','','0',header,'0 1e15',row,end,''])
        page.set_input_files('#files',dict(name='test.ref',mimeType='text/plain',
                                           buffer=data.encode()))
        page.wait_for_function('n=>active===n && !worker',arg=i)
        assert not page.evaluate('lastError'),page.evaluate('lastError')
        assert f'XMAX={depth}um' in page.input_value('#editor')
        assert page.evaluate('result.plots[0].curves[0].symbol')==symbol
        assert page.evaluate('files["test.ref"]')==data
print('DLMESS profile opening with short exponents, D syntax and repetition passed')


def profile(counts):
    rows = ['Experiment', 'Time', '', '0']
    for i, count in enumerate(counts):
        rows += ['B' if i % 2 == 0 else 'P', '']
        rows.extend(f'{n / 200} 1e15' for n in range(count))
        rows.append('1e30 1e30')
    return '\r\n'.join(rows)


with studio() as page:
    page.set_default_timeout(45000)
    page.click('#code')
    page.evaluate('automatic=false')
    page.fill('#editor', 'GRID DXSI=.05um XMAX=2um\nSUBSTR ELEM=B CONC=1e15\nPARAMS REFFIL=input.ref\nPLOT')

    def run_reference(counts):
        page.evaluate("data=>{files['input.ref']=data}", profile(counts))
        page.click('#run')
        page.wait_for_function('!worker && (!!lastError || !!result)')

    for counts, code, number, phrases in [
        ([311, 90], 'REFPOINTS', 408, ['400 точек', '400 points', '400 个数据点']),
        ([2] * 11, 'REFCURVES', 45, ['10 объявлений', '10 element', '10 个元素']),
    ]:
        run_reference(counts)
        error = page.evaluate('lastError')
        assert code in error and f'input.ref #{number}' in error, error
        for language, phrase in zip(['ru', 'en', 'zh'], phrases):
            page.select_option('#lang', language)
            info = page.inner_text('#error')
            assert phrase in info and f'input.ref #{number}' in info, info

    run_reference([311, 89])
    assert not page.evaluate('lastError'), page.evaluate('lastError')
    assert page.evaluate('result.plots[0].refs.map(c=>c.x.length)') == [311, 89]
print('Reference file limits, logical record numbers and recovery passed in RU/EN/ZH')
