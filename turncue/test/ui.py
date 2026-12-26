"""Local release tests, offline file artifacts only. python -m pip install playwright.
CHROME can point at an installed Chromium. ffmpeg is used to generate color bars.
No browser identities, actual personal video, or provider credentials are needed."""
import os, tempfile, subprocess, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('QA_DIR',str(base/'qa-output')))
out.mkdir(exist_ok=True,parents=True)
def fixtures(ctx):
 # Serve files through the test harness only. No HTTP server or external traffic.
 def handle(route):
  name=route.request.url.split('/')[-1]
  if name in ['reviewed.html','sample.html','practice.html']:
   path=out/name
  else:
   path=base/'dist'/route.request.url.split('.test/')[-1]
  if path.is_file() and (path.parent in [base/'dist',base/'dist/assets',out]):
   route.fulfill(path=path)
  else: route.abort()
 ctx.route("https://turncue.test/**",handle)
def load(p):
 fixtures(p.context)
 p.goto("https://turncue.test/index.html")
 p.evaluate('document.fonts.ready')
 p.locator('#toggle').wait_for()
def size(p,w,h):
 p.set_viewport_size(dict(width=w,height=h))
 p.evaluate('document.fonts.ready')
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,h)
def screenshot(p,name):
 p.screenshot(path=str(out/(name+'.png')),full_page=True)
def audit(p,name):
 p.add_script_tag(path=str(base/'node_modules/axe-core/axe.min.js'))
 v=p.evaluate('''async()=> (await axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(x=>[x.id,x.nodes.map(n=>[n.target,n.failureSummary])])''')
 print(name,'WCAG checks',len(v),json.dumps(v)[:1500],flush=True)
 return v
def record(p,errors):
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda c:errors.append(c.text[:230]) if c.type=='error' else None)
 p.on('dialog',lambda d:d.accept())
def export(p,name):
 p.click('#save')
 if p.query_selector('#release'):p.check('#release')
 with p.expect_download() as d:p.click('#toHTML')
 d.value.save_as(out/(name+'.html'))
 with p.expect_download() as v:p.click('#toVTT')
 v.value.save_as(out/(name+'.vtt'))
 p.click('.close')
def do_test():
 with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),headless=True)
  ctx=browser.new_context(viewport={'width':1440,'height':910},accept_downloads=True,offline=True,bypass_csp=False)
  p=ctx.new_page();p.set_default_timeout(5500)
  errors=[];record(p,errors)
  load(p)
  for w,h in [(1440,910),(390,844),(320,680),(768,900),(1024,768),(1280,800)]:
   size(p,w,h)
   if w in [1440,390]:screenshot(p,'lesson'+str(w))
  print('layouts',flush=True)
  p.click('[data-step="4"]');p.locator('#scrub').press('End')
  p.wait_for_function("document.querySelector('#scrub').value==='1000'")
  screenshot(p,'jet')
  p.click('#studio');screenshot(p,'studio')
  export(p,'sample')
  p.click('#new');screenshot(p,'new')
  p.select_option('select[name=mode]','json')
  for w,h in [(390,844),(1280,800)]:size(p,w,h)
  p.fill('input[name=title]','A visual test <lesson>')
  for field,video in [('demo','testsrc2'),('signer','smptebars')]:
   dest=Path(td)/(field+'.mp4')
   subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i',video+'=size=320x180:rate=24:duration=3','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],check=True)
   p.set_input_files('input[name='+field+']',dest)
  data={'status':'completed','segments':[{'start':0,'end':.68,'text':'One test.'},{'start':.88,'end':1.55,'text':'Two test.'},{'start':2,'end':3,'text':'Three test.'}]}
  p.set_input_files('input[name=result]',{'name':'fixture.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
  p.click('#make')
  try:p.wait_for_selector("#maker",state="detached",timeout=14000)
  except Exception:
   print('Failure',p.locator('.msg').text_content(),errors);raise
  assert p.locator('.cut').count()==3
  p.click('#split');assert p.locator('.cut').count()==4
  p.click('#undo');assert p.locator('.cut').count()==3
  p.click('#merge');assert p.locator('.cut').count()==2
  p.click('#undo')
  p.click('#save');assert 'Confirm' in p.locator('#state').text_content()
  p.fill('#words','Review </script><img src=x onerror=alert(1)> & approve.')
  p.click('#approve');p.click('#approve');p.click('#approve')
  screenshot(p,'review')
  assert '3 / 3' in p.locator('#reviewed').inner_text()
  export(p,'reviewed')
  for fn in ['sample','reviewed']:
   content=(out/(fn+'.html')).read_text()
   assert 's8k_' not in content and 'api.sign-speak.com' not in content
   f=ctx.new_page();record(f,errors);f.set_default_timeout(5000)
   watched=[]
   f.on('request',lambda z:watched.append(z.url) if z.url.startswith('http') and z.resource_type!='document' else None)
   f.goto("https://turncue.test/"+fn+".html")
   assert f.locator('#studio').count()==0
   if fn=='reviewed':
    assert '<img src=x' in f.inner_text('#cue') and not f.query_selector('img')
    f.click('#toggle')
    expect(f.locator('#tag')).to_have_text('Demonstration')
    assert f.locator('#sign').is_hidden()
    assert f.evaluate("document.querySelector('#sign').paused")
    expect(f.locator('#scrub')).to_have_value('1000')
    assert f.inner_text('#stepCount')=='Step 1 of 3'
    f.click('#forward')
    assert f.inner_text('#stepCount')=='Step 2 of 3'
   else:
    f.click('#toggle')
    expect(f.locator('#scrub')).not_to_have_value('0')
   assert not watched,watched
   f.close()
  print('Offline exports and playback OK. Browser errors:',errors[:6],flush=True)
  assert not errors
  p=browser.new_context(viewport={'width':1280,'height':800},bypass_csp=True,offline=True).new_page()
  load(p)
  issues=audit(p,'lesson')
  p.click('#practiceLink')
  p.wait_for_selector('#ready',timeout=25000)
  p.check('#ready')
  p.click('#toggle')
  expect(p.locator('#handoff')).to_be_visible(timeout=7000)
  expect(p.locator('#tag')).to_have_text('Card')
  p.keyboard.press('a')
  expect(p.locator('#tag')).to_have_text('Demonstration')
  expect(p.locator('#handoff')).to_be_hidden()
  p.keyboard.press('s')
  expect(p.locator('#tag')).to_have_text('Card')
  p.click('#studio')
  p.wait_for_selector('.cut')
  assert p.locator('.cut').count()==5
  assert 'Text card' in p.inner_text('.lane:first-child')
  issues.extend(audit(p,'practice'))
  screenshot(p,'practice')
  p.locator('.endtime').last.fill('3.8')
  p.locator('.endtime').last.press('Tab')
  expect(p.locator('.endtime').last).to_have_value('3.8')
  p.click('#undo')
  for _ in range(5):p.click('#approve')
  export(p,'practice')
  p.goto('https://turncue.test/practice.html')
  assert 'Card' in p.inner_text('#tag')
  p.click('#toggle')
  expect(p.locator('#tag')).to_have_text('Demonstration',timeout=7000)
  p.goto('https://turncue.test/index.html')
  p.click('#studio');issues.extend(audit(p,'studio'))
  p.click('#new');issues.extend(audit(p,'maker'))
  browser.close()
  assert not issues,issues
if __name__=='__main__':do_test()

