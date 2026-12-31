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
