"""Offline control tests. Needs Python Playwright and a Chromium executable."""
from pathlib import Path
import os, base64, subprocess
from playwright.sync_api import sync_playwright

source = Path(__file__).resolve().parents[1] / 'leon-cinema.user.js'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('LC_CHROME') or None)
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    page.set_default_timeout(3500)
    errors = []
    page.on('pageerror', lambda e: errors.append(e.message))
    page.on('dialog', lambda d: d.accept())
    page.route('**/*', lambda r: r.fulfill(content_type='text/html', body="""
    <body style="margin:0;height:3000px">
    <button style="position:fixed;left:0;top:0;width:60px;height:60px" onclick="hits++" onpointerdown="hits++">Click</button>
    <ytd-watch-flexy theater><div id="movie_player" style="position:relative;width:640px;height:360px;margin:auto">
    <div class="html5-video-container"><video class="html5-main-video" muted></video></div>
    </div><div id="below">Description</div></ytd-watch-flexy></body>"""))
    page.goto('https://www.youtube.com/watch?v=fixture')
    page.evaluate("""()=>{
      window.hits=0;window.config={center:true,size:80,mode:'Ambient',idleDelay:500};
      window.GM_getValue=(k,f)=>config[k]??f;window.GM_setValue=(k,v)=>config[k]=structuredClone(v);
      window.v=document.querySelector('video');v.loop=true;
    }""")
    clip = subprocess.check_output(['ffmpeg','-loglevel','error','-f','lavfi','-i',
        'color=c=orange:size=640x360:rate=15','-t','10','-c:v','libvpx','-f','webm','pipe:1'])
    page.evaluate("src=>{v.src=src}",'data:video/webm;base64,' + base64.b64encode(clip).decode())
    page.add_script_tag(path=source)
    page.evaluate("""()=>{window.s=document.querySelector('#leon-cinema').shadowRoot;
    window.mask=s.querySelector('#veil');window.p=document.querySelector('#movie_player');v.play()}""")
    wait = page.wait_for_function
    wait("p.hasAttribute('lc-center') && mask.firstChild.style.backgroundColor.startsWith('rgb')")
    page.mouse.move(10, 80)
    wait("getComputedStyle(mask).cursor==='none'")
    page.mouse.move(12, 81)
    wait("getComputedStyle(mask).cursor!=='none'")
    page.mouse.click(10, 10)
    wait("mask.style.visibility==='hidden'")
    assert page.evaluate('hits') == 0
    page.keyboard.press('Alt+l')
    page.keyboard.press('Alt+h')
    def button(name):
        page.get_by_role('button', name=name, exact=True).click()
    def expand(name):
        el = page.locator('summary:visible').filter(has_text=name)
        if not el.evaluate('e=>e.parentElement.open'):
            el.click()
    for mode in ['Solid','Ambient','Edge glow','Smart scene','Sunset','Ocean','Forest','Space','Fire']:
        page.get_by_role('combobox', name='Lighting mode').select_option(mode)
        assert page.evaluate('config.mode') == mode
    button('Cinema')
    page.get_by_role('checkbox', name='Windowed fullscreen').check()
    assert page.evaluate('config.center && config.windowed')
    page.get_by_role('checkbox', name='Windowed fullscreen').uncheck()
    expand('Black bands')
    page.get_by_role('checkbox', name='Manual cropping').check()
    page.get_by_role('checkbox', name='Automatic detection').check()
    assert not page.evaluate('config.cropBars')
    for w,h in [(480,320),(820,1030),(2048,1224)]:
        page.set_viewport_size({'width':w,'height':h})
        wait("Math.abs(p.offsetWidth - Math.min(innerWidth,innerHeight*16/9)*.8)<1")
        assert page.evaluate("s.querySelector('#panel').offsetHeight<=innerHeight-16")
    button('Playback')
    button('1.5×')
    wait('v.playbackRate===1.5')
    button('1×')
    expand('A–B loop')
    page.evaluate('v.currentTime=1')
    button('Set A')
    page.evaluate('v.currentTime=6')
    button('Set B')
    assert page.evaluate('v.currentTime<3')
    page.evaluate('v.currentTime=7')
    wait('v.currentTime<3')
    button('Stop')
    button('Clear')
    button('Profiles')
    expand('Create profile')
    page.get_by_placeholder('Profile name').fill('Fixture')
    button('Save current settings')
    button('Update')
    assert page.evaluate("config.leonCinemaProfilesV1[0].settings.mode==='Fire'")
    expand('Recovery')
    button('Reset all settings')
    wait('config.size===88')
    button('Profiles')
    expand('Recovery')
    button('Restore previous settings')
    wait('config.size===80')
    button('Profiles')
    button('Load')
    button('Delete')
    wait('config.leonCinemaProfilesV1.length===0')
    page.keyboard.press('Escape')
    if not page.evaluate("p.hasAttribute('lc-active')"):
        page.keyboard.press('Alt+l')
    page.mouse.move(1024,600)
    page.mouse.wheel(0,100)
    wait("v.volume===.95")
    page.keyboard.down('Shift')
    page.mouse.wheel(0,-100)
    page.keyboard.up('Shift')
    wait("v.playbackRate===1.1")
    page.evaluate("scrollTo(0,350)")
    wait("!p.hasAttribute('lc-active')")
    page.evaluate("scrollTo(0,0)")
    wait("p.hasAttribute('lc-active')")
    page.evaluate("v.pause()")
    wait("!p.hasAttribute('lc-active')")
    page.evaluate("v.play()")
    wait("p.hasAttribute('lc-active')")
    # Returning from comments while paused must not suppress the next play.
    page.evaluate('v.pause()')
    wait("!p.hasAttribute('lc-active')")
    page.keyboard.press('Alt+l')
    page.evaluate('scrollTo(0,350)')
    wait("!p.hasAttribute('lc-active')")
    page.evaluate('scrollTo(0,0)')
    page.wait_for_timeout(80)
    page.evaluate('v.play()')
    wait("p.hasAttribute('lc-active')")
    # Simulate YouTube leaving its inline video size stale after a switch.
    page.evaluate("v.style.width='500px'; v.style.height='300px'")
    page.keyboard.press('Alt+l')
    wait("p.hasAttribute('lc-fit') && v.offsetWidth===640 && v.offsetHeight===360")
    page.evaluate("v.style.width='640px'; v.style.height='360px'")
    wait("!p.hasAttribute('lc-fit')")
    page.keyboard.press('Alt+l')
    for _ in range(3):
        page.evaluate('p.requestFullscreen()')
        wait("!!document.fullscreenElement && !p.hasAttribute('lc-active')")
        page.evaluate('document.exitFullscreen()')
        wait("!document.fullscreenElement && p.hasAttribute('lc-active')")
    page.evaluate("history.pushState({},'', '/'); document.dispatchEvent(new Event('yt-navigate-finish'))")
    wait("s.querySelector('#dock').hidden && !document.documentElement.hasAttribute('lc-framed')")
    assert not errors, errors
    print('PASS: lighting, framing, resize, cursor, click protection, profiles, recovery, wheel, scroll and playback')
    browser.close()
