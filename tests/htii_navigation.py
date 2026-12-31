"""Verify that the original OXIDI stop survives worker messages, translation and error history."""
from science import studio


with studio() as page:
    page.set_default_timeout(45000)
    page.set_input_files('#files', 'examples/training/htii-comparison.vlsi')
    page.wait_for_function('docs.length === 2 && !worker && !!current')
    assert page.evaluate('!lastError && active === 0 && result.plots.length > 0')
    control = page.evaluate('current.curves[0].y[0]')
    page.keyboard.press('Control+Shift+f')
    page.fill('#routeQuery', 'P-on-B')
    page.press('#routeQuery', 'Enter')
    page.wait_for_function('!worker && !!lastError')
    assert page.evaluate('lastError') == '4|MODEL|OXIDI|negativeSolution', page.evaluate('lastError')
    for language, phrase in [('ru', 'отрицательные значения'), ('en', 'negative values'), ('zh', '负值')]:
        page.select_option('#lang', language)
        error = page.locator('#error')
        assert error.is_visible() and phrase in error.inner_text(), error.inner_text()
        error.click()
        assert phrase in page.inner_text('#content')
        assert page.inner_text('#errorSource').count('OXIDIZE TEMP=1000') == 1
        page.click('#goError')
        assert page.evaluate("document.activeElement.id === 'editor'")
        assert page.evaluate("$('editor').value.slice(0, $('editor').selectionStart).split('\\n').length") == 4
    page.click('[data-tab="0"]')
    page.wait_for_function('active === 0 && !worker && !!current && !lastError')
    assert page.evaluate('current.curves[0].y[0]') == control
    assert page.is_hidden('#error')
print('OXIDI message, history, source line and successful replay passed in RU/EN/ZH')
