from playwright.sync_api import sync_playwright
import subprocess,time,os
from pathlib import Path
server=subprocess.Popen(['node','server.mjs'],stdout=subprocess.DEVNULL)
os.makedirs(os.environ.get("SCREENSHOT_DIR","/mnt/data"),exist_ok=True)
try:
    time.sleep(.5)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
        errors=[]
        page.set_default_timeout(3000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        html=Path('dist/standalone.html').read_text().replace('<div id="root"></div>','<div id="root"></div><script>if(!window.testStorage){window.testStorage={};Object.defineProperty(window,"localStorage",{value:{getItem:k=>window.testStorage[k]||null,setItem:(k,v)=>window.testStorage[k]=v,removeItem:k=>delete window.testStorage[k]},configurable:true})}</script>')
        page.set_content(html)
        page.locator('h1').wait_for()
        page.screenshot(path=str(Path(os.environ.get('SCREENSHOT_DIR','/mnt/data'))/'chat-detective-landing.png'),full_page=True)
        page.get_by_role('button',name='Try a sample chat').click()
        page.get_by_role('heading',name='Open a New Case').wait_for()
        page.get_by_role('button',name='Investigate conversation').click()
        page.get_by_role('heading',name='Case Solved.').wait_for()
        assert page.locator('article.task').count()==4
        page.screenshot(path=str(Path(os.environ.get('SCREENSHOT_DIR','/mnt/data'))/'chat-detective-results.png'),full_page=True)
        page.locator('article.task').filter(has_text='DBMS Assignment 2').get_by_role('button',name='View evidence').click()
        assert page.get_by_role('heading',name='Revision history').is_visible()
        assert page.get_by_text('14 Dec 2026 · 23:59',exact=True).is_visible()
        page.get_by_role('button',name='Close evidence').click()
        page.locator('article.task').filter(has_text='DBMS Assignment 2').get_by_role('button',name='Complete').click()
        page.get_by_role('button',name='Open caseboard').click()
        page.get_by_role('heading',name='Your Caseboard').wait_for()
        page.set_content(html)
        page.get_by_role('heading',name='Your Caseboard').wait_for()
        assert page.locator('article.task.done').count()==1
        page.get_by_role('textbox',name='Search tasks').fill('java')
        assert page.locator('article.task').count()==1
        page.get_by_role('button',name='Reset').click()
        page.get_by_role('button',name='List',exact=False).click()
        assert page.locator('.task-list').count()>0
        page.get_by_role('button',name='Manual task').click()
        page.get_by_label('Task title').fill('Manual test task')
        page.get_by_role('dialog').get_by_label('Subject').fill('Mathematics')
        page.get_by_label('Deadline date').fill('2026-12-19')
        page.get_by_role('button',name='Save task').click()
        assert page.get_by_role('heading',name='Manual test task').is_visible()
        page.locator('article.task').filter(has_text='Manual test task').get_by_role('button',name='Edit').click()
        page.get_by_label('Task title').fill('Updated task')
        page.get_by_role('button',name='Save task').click()
        page.get_by_role('button',name='Delete Updated task').click()
        page.get_by_role('button',name='Confirm',exact=True).click()
        assert page.get_by_role('heading',name='Updated task').count()==0
        page.get_by_role('button',name='Calendar',exact=True).click()
        page.get_by_role('heading',name='Deadline Calendar').wait_for()
        # Navigate to sample month if local current month differs.
        for _ in range(12):
            if page.get_by_role('heading',name='December 2026',exact=True).is_visible():break
            page.get_by_role('button',name='Next month').click()
        page.get_by_role('button',name='17 December 2026, 1 tasks').click()
        assert page.get_by_role('heading',name='Java Lab Record').is_visible()
        with page.expect_download() as d:page.get_by_role('button',name='Export calendar').click()
        assert d.value.suggested_filename=='chat-detective.ics'
        page.get_by_role('button',name='Case archives').click()
        page.get_by_role('heading',name='December class chat').wait_for()
        page.get_by_role('button',name='New investigation').first.click()
        page.get_by_role('button',name='Upload file').click()
        page.locator('input[type=file]').set_input_files({'name':'chat.txt','mimeType':'text/plain','buffer':b'Professor: Submit Mathematics assignment by 18 December.'})
        page.get_by_role('button',name='Investigate conversation').click()
        page.get_by_role('heading',name='Case Solved.').wait_for()
        assert page.get_by_role('heading',name='Mathematics Assignment').is_visible()
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_timeout(400)
        print('width',page.evaluate('[document.documentElement.scrollWidth,window.innerWidth]'))
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),page.evaluate('[...document.querySelectorAll("*")].filter(e=>e.getBoundingClientRect().right>innerWidth+2).slice(0,15).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right])')
        page.get_by_role('button',name='Toggle navigation').click()
        page.get_by_role('button',name='Caseboard',exact=True).click()
        page.get_by_role('heading',name='Your Caseboard').wait_for()
        page.wait_for_timeout(400)
        print('width',page.evaluate('[document.documentElement.scrollWidth,window.innerWidth]'))
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),page.evaluate('[...document.querySelectorAll("*")].filter(e=>e.getBoundingClientRect().right>innerWidth+2).slice(0,15).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right])')
        page.screenshot(path=str(Path(os.environ.get('SCREENSHOT_DIR','/mnt/data'))/'chat-detective-mobile.png'),full_page=True)
        assert not errors,errors
        print('PASS: browser workflow, sample, evidence, persistence, search, view mode, manual creation, edit, delete, calendar export, archives, TXT upload, mobile navigation and no page errors.')
        browser.close()
finally:
    server.terminate()
