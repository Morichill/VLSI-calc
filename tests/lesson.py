from science import studio
import json

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#course')
        p.click('#lessonLab')
        for i in range(20):
            p.select_option('#lesson_mode',str(i))
            assert p.is_disabled('#lsRun') and not p.locator('#lsAnswer').count()
            p.select_option('#lsForecast','1')
            p.click('#lsRun')
            assert p.locator('#lsWork svg polyline').count()==1
            p.fill('#lsAnswer','0')
            p.click('#lsCheck')
            assert '±' in p.inner_text('#lsMark') and p.is_disabled('#lsReport')
            p.fill('#lsConclusion','Δ </pre><script>throw 1</script>')
            assert p.is_enabled('#lsReport')
        with p.expect_download() as out:p.click('#lsReport')
        report=out.value.path().read_text(encoding='utf8')
        assert '<script>' not in report and '&lt;script&gt;' in report and 'VLSI-lesson/1' in report
        assert report.count('<li>')==4 and '<svg' in report
        p.fill('#lsAnswer','123')
        assert p.is_disabled('#lsReport')
        p.select_option('#lesson_grid','32')
        p.fill('#lesson_variant','713')
        p.locator('#lesson_variant').blur()
        with p.expect_download() as out:p.click('#lsProject')
        raw=out.value.path().read_bytes()
        assert json.loads(raw)['variant']==713
        p.select_option('#lesson_mode','0')
        p.set_input_files('#lsOpen',dict(name='p.json',mimeType='application/json',buffer=raw))
        p.wait_for_function("document.querySelector('#lesson_mode').value==='19'")
        p.set_input_files('#lsOpen',dict(name='p.json',mimeType='application/json',buffer=b'{}'))
        p.wait_for_selector('#sheetError:not(:empty)')
        p.click('#close')
print('60 offline lessons, reports and starter projects passed')
