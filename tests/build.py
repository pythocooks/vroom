"""Check the deployed page against the commit under test."""
import shutil
import subprocess
import sys

from playwright.sync_api import sync_playwright

sha = subprocess.check_output(['git','rev-parse','HEAD'], text=True).strip()
url = sys.argv[1]
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('chromium'))
    for w,h in [(1280,720),(390,690),(844,390)]:
        page = browser.new_page(viewport={'width':w,'height':h},has_touch=w<1000,is_mobile=w<1000)
        page.goto(url)
        label = page.locator('footer .build')
        label.wait_for(timeout=8000)
        print(w,h,label.inner_text())
        assert label.inner_text() == 'Build '+sha[:6]
        assert page.evaluate('document.compatMode') == 'CSS1Compat'
        assert page.evaluate("""rev=>[...document.scripts].every(s=>s.src.endsWith('?v='+rev))""",sha)
        box = label.bounding_box()
        assert box['x']>=0 and box['y']+box['height']<=h
        page.get_by_text('Single race',exact=True).click()
        page.get_by_text('‹ Back',exact=True).click()
        assert label.inner_text() == 'Build '+sha[:6]
        page.close()
