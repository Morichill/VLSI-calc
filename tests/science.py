"""Offline fixtures for interactive scientific tools."""
from pathlib import Path
from contextlib import contextmanager
import sys
from playwright.sync_api import sync_playwright

@contextmanager
def studio():
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else "chrome")
        p=b.new_page(viewport={"width":1440,"height":920},offline=True)
        errors=[]
        p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
        p.set_default_timeout(15000)
        p.goto(Path("ICECREM.html").resolve().as_uri())
        p.wait_for_selector("#canvas svg")
        try:
            yield p
            assert not errors, errors
        finally:
            b.close()
