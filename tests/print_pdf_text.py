"""Verify physical text page bounds, row order and clipping in the desktop PDF template."""
from io import BytesIO
import json
import subprocess
import sys

from playwright.sync_api import sync_playwright
from pypdf import PdfReader


CASES = r"""
const api=require('./src/winPrint');
const {printPdfHtml}=require('./desktop/printPdf.cjs');
const cases=[];
for(const size of ['A4','A3','Letter','Tractor']){
 for(const dir of ['portrait','landscape']){
  for(const [dpi,margin,rows] of [[96,30,200],[1200,0,3]]){
   const layout=api.layout({size,dir,margin,font:30},rows,dpi);
   const body=Array.from({length:rows-1},(_,i)=>
    String(i+1).padStart(3,'0')+'  БГУ № '+ 'X'.repeat(65)+' END');
   const native=api(body.join('\n'),rows*layout.stepDots,layout.stepDots);
   const queue=api.queue(native,1,native.pages.length,2,false);
   const pages=queue.map(q=>q.page.map(row=>row[2]));
   cases.push({size,dir,dpi,layout,pages,html:printPdfHtml({...layout,pages:queue.map(api.pageText)})});
  }
 }
}
console.log(JSON.stringify(cases));
"""


def verify():
    cases = json.loads(subprocess.check_output(['node','-e',CASES], encoding='utf8'))
    worst_mm = 0.0
    page_count = rows_count = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
        page = browser.new_page(offline=True)
        for case in cases:
            page.set_content(case['html'],wait_until='load')
            document = PdfReader(BytesIO(page.pdf(prefer_css_page_size=True)))
            assert len(document.pages)==len(case['pages']), (case['size'], case['dir'], case['dpi'])
            for sheet, rows in zip(document.pages,case['pages'],strict=True):
                width, height = (float(sheet.mediabox.width)*25.4/72, float(sheet.mediabox.height)*25.4/72)
                layout=case['layout']
                error = max(abs(width-layout['width']),abs(height-layout['height']))
                worst_mm=max(worst_mm,error)
                assert error<.8,(case['size'], case['dir'], width, height)
                actual=' '.join(sheet.extract_text().split())
                expected=' '.join(' '.join(rows).split())
                assert actual==expected,(case['size'], case['dir'], case['dpi'],actual[:90],expected[:90])
                page_count+=1
                rows_count+=len(rows)-1
        browser.close()
    print(len(cases),'text PDF jobs,',page_count,'sheets,',rows_count,'rows, maximum media box error',round(worst_mm,3),'mm')


if __name__=='__main__':
    verify()
