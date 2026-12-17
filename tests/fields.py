from science import studio
import json
with studio() as p:
    p.click('#fieldMap')
    p.fill('#isoSet','0,1e17')
    p.check('#fluxArrows')
    p.check('#ePaths')
    p.check('#log1p')
    p.fill('#gridMax','4e17')
    p.press('#gridMax','Tab')
    for cls in ['isoLine','fluxArrow','electricPath']:
        assert p.locator('.'+cls).count(),cls
    first=p.locator('.isoLine').first.get_attribute('d')
    p.select_option('#gridIndex','1')
    assert p.locator('.isoLine').first.get_attribute('data-level')=='0'
    assert first and p.locator('.isoLine').first.get_attribute('d')!=first
    assert p.locator('[fill="url(#missingField)"]').count()
    assert '▶' in p.text_content('#fieldImage')
    with p.expect_download() as dl:p.click('#gridSvg')
    assert 'class="isoLine"' in dl.value.path().read_text(encoding='utf8')
    p.select_option('#gridSource','ice')
    assert p.locator('#gridIndex option').count()==4
    assert p.is_disabled('#fluxArrows')
    def load(c):
        p.set_input_files('#gridFile',dict(name='field.json',mimeType='application/json',buffer=json.dumps(dict(x=[0,1,2],y=[0,1],c=c)).encode()))
    load([[1],[0]])
    p.wait_for_function("document.querySelector('#gridMessage').innerText.includes('Проверьте')")
    load([[1,3,None],[3,5,7]])
    p.wait_for_function("document.querySelector('#gridSource').value==='file'")
    assert p.evaluate("gridSample(lastField.grids[0],.5,.5)") == 3
    assert p.evaluate("gridSample(lastField.grids[0],1.5,.5)") is None
    assert p.evaluate("gridTrace(lastField.grids[0],[[0,0],[0,1],[2,1]]).at(-1)[0]")==3
    for x,y in [(110,90),(200,270),(315,180)]:
        p.evaluate("""([x,y])=>{const s=document.querySelector('#fieldImage'),pt=new DOMPoint(x,y).matrixTransform(s.getScreenCTM());
        s.dispatchEvent(new MouseEvent('click',{clientX:pt.x,clientY:pt.y}))}""",[x,y])
    assert '1.00e0' in p.inner_text('#vertex')
    assert p.locator('#traceChart path').count()==2
    with p.expect_download() as dl:p.click('#gridCSV')
    assert dl.value.path().read_text().startswith('s_um')
    assert 'NaN' not in p.inner_html('#fieldView')
print("Fields 0151–0160 passed")
