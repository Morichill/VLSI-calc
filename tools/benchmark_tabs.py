"""Time the document strip separately from simulation and folder reading."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('html', nargs='?', default='ICECREM.html', type=Path)
    parser.add_argument('--browser', default='chrome')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.browser)
        page = browser.new_page(viewport={'width': 1360, 'height': 850}, offline=True)
        page.goto(args.html.resolve().as_uri())
        page.wait_for_function("typeof current!=='undefined' && current && !worker", timeout=60000)
        for count in (25, 500, 5000):
            values = page.evaluate("""n=>{
              automatic=false;
              docs=Array.from({length:n},(_,i)=>({name:'lab/'+i+'/route.ice',source:'PLOT',files:{}}));
              const updates=[],switches=[];
              function measure(dest){
                const start=performance.now();
                renderTabs();
                void document.getElementById('tabs').offsetHeight;
                dest.push(performance.now()-start);
              }
              for(let i=0;i<11;i++){
                active=(i*173)%n;fileName=docs[active].name;
                changed=false;measure(switches);
                changed=true;measure(updates);
              }
              function median(times){return +times.sort((a,b)=>a-b)[5].toFixed(2)}
              return {routes:n,buttons:document.querySelectorAll('#tabs [data-tab]').length,
                switchMs:median(switches),editMs:median(updates)};
            }""", count)
            print(json.dumps({'chromium':browser.version, **values}), flush=True)
        browser.close()


if __name__ == '__main__':
    main()
