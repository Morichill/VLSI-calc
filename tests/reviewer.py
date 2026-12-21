"""Keyboard-only entry, live review and offline exchange on a laptop."""
from science import studio
import json

ids='editor fb editBias beam_U margin matList layerScale stepSi wafer_diameter quantity epiCvd_T columns_width misfitNet_f vary0 goalVal measureImport_data labBase labBook_notes rvFormat projectName'.split()
with studio() as p:
    p.set_viewport_size({'width':1366,'height':768})
    key=p.keyboard.press
    focus=lambda:p.evaluate('document.activeElement.id')
    def panel():
        key('F2')
        p.wait_for_selector('#rvTool')
        assert focus()=='rvTool',focus()
        assert p.locator('#rvDialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    def tab(target):
        for j in range(20):
            if focus()==target:return
            key('Tab')
        raise AssertionError((target,focus()))
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.emulate_media(forced_colors='active')
        for i,id in enumerate(ids):
            if i==1:
                p.reload()
                p.wait_for_selector('#canvas svg')
                p.select_option('#lang',lang)
            print(lang,i,id,flush=True)
            panel()
            key('Home')
            for _ in range(i):key('ArrowDown')
            assert p.input_value('#rvTool')==str(i)
            assert p.inner_text('#rvHint')
            if not i:
                tab('rvGloss')
                key('Home')
                hints=[p.inner_text('#rvHint')]
                for _ in range(2):
                    key('ArrowDown')
                    hints.append(p.inner_text('#rvHint'))
                assert len(set(hints))==3
            tab('rvGo')
            key('Enter')
            p.wait_for_timeout(80)
            assert focus()==id,(focus(),p.locator('#rvError').all_text_contents())
            assert p.locator('#'+id).get_attribute('aria-description')
            assert p.locator('#'+id).evaluate('e=>{const b=e.getBoundingClientRect();return b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1}'),p.locator('#'+id).bounding_box()
            assert p.locator('#rvLive').get_attribute('role')=='status'
            panel()
            assert not p.is_disabled('#rvSave')
            tab('rvExample')
            with p.expect_download() as out:key('Enter')
            example=json.loads(out.value.path().read_bytes())
            assert example['format']=='VLSI-Studio' and 'GRID' in example['routes'][0]['source']
            tab('rvSave')
            key('Enter')
            assert p.inner_text('#rvError') and p.locator('#rvError').get_attribute('role')=='alert'
            key('Shift+Tab')
            p.keyboard.insert_text('Student '+id)
            key('Tab');key('Enter')
            assert p.input_value('#rvObject')==id
            tab('rvNote')
            p.keyboard.insert_text('Δ <b>1</b>')
            key('Tab');key('Enter')
            assert p.inner_text('#rvNotes').endswith('Δ <b>1</b>') and not p.locator('#rvNotes b').count()
            tab('rvExport')
            with p.expect_download() as out:key('Enter')
            data=out.value.path().read_bytes()
            v=json.loads(data)
            assert v['notes'][0]==dict(object=id,version=v['version'],text='Δ <b>1</b>')
            key('Escape')
            p.wait_for_selector('#rvDialog',state='detached')
            assert focus()==id,focus()
            el=p.locator('#'+id)
            if el.evaluate('e=>e.tagName')=='SELECT':
                key('End')
                if el.input_value()==v['fields'][id]:key('Home')
            elif el.get_attribute('type')=='checkbox':key('Space')
            else:
                key('Control+End')
                p.keyboard.insert_text('1')
            panel()
            assert p.locator('#rvDiff article').count(),(id,v['fields'][id][:50],el.input_value()[:50])
            assert p.locator('#rvDiff pre').first.inner_text().startswith('− ')
            if i==19:
                p.fill('#rvName','Teacher')
                p.click('#rvSave')
                p.select_option('#rvOther',index=1)
                assert p.locator('#rvDiff article').count()
            key('Escape')
            p.wait_for_selector('#rvDialog',state='detached')
            if p.locator('#dialog').is_visible():key('Escape')
        p.reload()
        p.wait_for_selector('#canvas svg')
        panel()
        p.set_input_files('#rvFile',dict(name='review.json',mimeType='application/json',buffer=data))
        p.wait_for_selector('#rvNotes li')
        assert p.inner_text('#rvNotes').endswith('Δ <b>1</b>')
        p.set_input_files('#rvFile',dict(name='review.json',mimeType='application/json',buffer=b'{}'))
        p.wait_for_selector('#rvError:not(:empty)')
        key('Escape')
        p.reload()
        p.wait_for_selector('#canvas svg')
print('60 offline keyboard review scenarios passed')
