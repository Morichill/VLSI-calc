"""Use the keyboard and pointer in a large, mixed-language project."""
from science import studio

with studio() as p:
    p.set_default_timeout(45000)
    p.evaluate("""() => {
        automatic=false;
        const routes=Array.from({length:5000},(_,i)=>({
          name:'part/'+(i+1)+'/run.ice',files:{},
          source:'GRID DXSI=.01 XMAX=1\\nSUBSTR ELEM=B CONC=1e15\\nPLOT',
          changed:i===218 || i===301
        }));
        routes[301].name='晶圆/ОТЖИГ <1> & "2".ice';
        hydrate(JSON.stringify({format:'VLSI-Studio',version:1,name:'Массив',routes,active:0}));
    }""")
    p.wait_for_function("!worker&&current")
    assert p.locator('#tabs [role=tab]').count() <= 31
    assert p.inner_text('#routePicker') == '1 / 5000'
    p.press('[data-tab="0"]','End')
    p.wait_for_function('active===4999&&!worker')
    assert p.get_attribute('[data-tab="4999"]','aria-posinset') == '5000'
    assert p.get_attribute('[data-tab="4999"]','aria-setsize') == '5000'
    assert p.evaluate("""() => {
        const strip=$('tabs').getBoundingClientRect();
        const active=document.querySelector('#tabs [aria-selected=true]').getBoundingClientRect();
        return active.left>=strip.left-1&&active.right<=strip.right+1;
    }""")
    p.press('[data-tab="4999"]','ArrowLeft')
    p.wait_for_function('active===4998&&!worker')
    p.keyboard.press('Control+Shift+f')
    p.wait_for_selector('#routeQuery')
    assert p.evaluate("document.activeElement.id==='routeQuery'")
    p.fill('#routeQuery','ничего')
    assert p.locator('#routeMatches [role=option]').count() == 0
    p.press('#routeQuery','Enter')
    assert p.is_visible('#routeQuery')
    p.fill('#routeQuery','')
    p.check('#routeDirtyOnly')
    assert p.locator('#routeMatches [role=option]').count() == 2
    p.fill('#routeQuery','отжиг 晶圆')
    assert '<1>' in p.inner_text('#routeMatches')
    p.press('#routeQuery','Enter')
    p.wait_for_function('active===301&&!worker')
    assert p.inner_text('#routePicker') == '302 / 5000'
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#routePicker')
        for width in [360, 820, 1440]:
            p.set_viewport_size({'width':width, 'height':760})
            assert p.evaluate("""() => {
                const modal = $('dialog');
                const box = modal.getBoundingClientRect();
                return modal.scrollWidth <= modal.clientWidth + 1 &&
                    ['routeNext','routeDirtyOnly','routeQuery'].every(id => {
                        const rect = $(id).getBoundingClientRect();
                        return rect.left >= box.left && rect.right <= box.right;
                    });
            }"""), (lang, width)
        p.fill('#routeQuery','part\\')
        p.click('#routeNext')
        assert p.inner_text('#routeCount').startswith('13–24')
        p.press('#routeQuery','PageUp')
        assert p.inner_text('#routeCount').startswith('1–12')
        p.fill('#routeQuery','#4500')
        p.click('#routeMatches [role=option]')
        p.wait_for_function('active===4499&&!worker')
        assert p.locator('#tabs [role=tab]').count()==31
        p.click('#routePicker')
        p.press('#routeQuery','Escape')
        p.wait_for_selector('#routeQuery',state='hidden')
    p.evaluate("""() => {
        window.initialTab=document.querySelector('[data-tab="4499"]');
        changed=true;
        renderTabs();
    }""")
    assert p.evaluate("initialTab===document.querySelector('[data-tab=\"4499\"]')&&initialTab.textContent.startsWith('●')")
    print('5000 routes, bounded tabs, keyboard focus, literal labels, filters, pages and three languages passed')
