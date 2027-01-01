"""Exercise the dependency browser. An optional --baseline reports timings on the same host."""
import argparse
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright


SETUP = r"""() => {
 automatic=false;
 const lines=[],shared='Пример 硅 😃 ';
 files=Object.create(null);
 for(let i=0;i<2500;i++){
  const path='lab'+i+'/profile.ref';
  lines.push('STAT-R FILE="'+path+'"');
  if(i<2499)files[path]=shared+i;
  files['unlinked/file-'+i+'.dat']=shared+i;
 }
 files['<img src=x onerror=alert()>.dat']='test';
 $('editor').value=lines.join('\n');
 fileName='test.ice';
}"""

MEASURE = """() => {
 const begin=performance.now();
 projectDialog();
 const visible=$('deps').offsetHeight;
 const elapsed=performance.now()-begin, nodes=$('deps').querySelectorAll('*').length;
 $('dialog').close();
 return {elapsed,nodes,visible};
}"""


def exercise(browser, path, baseline=False, shot=None):
    page=browser.new_page(viewport={'width': 1280, 'height': 850}, offline=True)
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(path.resolve().as_uri())
    page.wait_for_function("typeof current!=='undefined' && current && !worker")
    page.evaluate(SETUP)
    results=[page.evaluate(MEASURE) for _ in range(6)]
    assert all(r['visible'] for r in results)
    print(path.name, '5,001 dependencies and attachments, 1 warm-up + 5 trials, median ms',
          round(median(r['elapsed'] for r in results[1:]), 2), 'descendants', results[-1]['nodes'], flush=True)
    if not baseline:
        for language in ('ru','en','zh'):
            page.select_option('#lang', language)
            page.click('#project')
            assert page.locator('#deps li').count() == 50
            assert page.locator('#refChoices option').count() <= 50
            assert page.inner_text('#depCount') == '1–50 / 5001'
            if language=='ru' and shot:
                page.locator('#dialog').screenshot(path=shot)
            page.click('#depNext')
            assert page.inner_text('#depCount') == '51–100 / 5001'
            page.press('#depQuery','PageUp')
            assert page.inner_text('#depCount') == '1–50 / 5001'
            page.fill('#depQuery',r'LAB232\ PROFILE')
            assert 'lab232/profile.ref' in page.inner_text('#deps')
            assert page.locator('#deps li').count() == 1
            page.check('#depIssues')
            assert page.locator('#deps li').count() == 0
            page.fill('#depQuery','')
            assert 'lab2499/profile.ref' in page.inner_text('#deps .lost')
            page.uncheck('#depIssues')
            page.fill('#depQuery','<img')
            assert page.locator('#deps img').count() == 0
            assert '<img src=x' in page.inner_text('#deps')
            page.fill('#refPath','unknown')
            assert page.is_disabled('#rebind')
            page.fill('#refPath','lab2499/')
            assert page.is_enabled('#rebind')
            assert page.evaluate("()=> $('dialog').scrollWidth <= $('dialog').clientWidth")
            page.click('#close')
    assert not errors, errors[:2]
    page.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('channel',nargs='?',default='chrome')
    parser.add_argument('--baseline',type=Path)
    parser.add_argument('--shot')
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=args.channel)
        if args.baseline:
            exercise(browser,args.baseline,baseline=True)
        exercise(browser,Path('ICECREM.html'),shot=args.shot)
        browser.close()
        print('Paged dependencies, folder selection, literal search and missing files passed in RU/EN/ZH')
