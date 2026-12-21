"""Offline UI round trips, SVG renderer and native project import."""
import json
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#research')
        p.click('#exchangeLab')
        for i in range(20):
            p.select_option('#exchange_mode',str(i))
            assert p.is_enabled('#exAccept'),(lang,i,p.inner_text('#exPreview'))
            assert not p.is_visible('#exData')
            p.click('#exAccept')
            assert json.loads(p.input_value('#exData'))
            with p.expect_download() as d:p.click('#exSave')
            data=d.value.path().read_bytes()
            assert data and p.inner_text('#exState')
            if i==4:
                view=p.context.browser.new_page(offline=True)
                view.set_content(data.decode())
                assert view.locator('svg rect').evaluate_all('(rs)=>rs.reduce((a,r)=>a+r.getBBox().width*r.getBBox().height,0)')==5
                view.close()
            if i==15:route=data
            p.set_input_files('#exFile',dict(name=d.value.suggested_filename,mimeType='application/octet-stream',buffer=data))
            p.wait_for_selector('#exData',state='hidden')
            assert p.is_enabled('#exAccept')
        p.set_input_files('#exFile',dict(name='bad.ipynb',mimeType='application/json',buffer=b'{}'))
        p.wait_for_selector('#exAccept:disabled')
        p.click('#close')
    p.set_input_files('#files',dict(name='route.vlsi',mimeType='application/json',buffer=route))
    p.wait_for_selector('[data-tab="0"]:has-text("Sample")')
print('20 profiles in RU EN ZH, native project and SVG verified')
