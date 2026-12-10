"""Smoke test (about 20 s): open every page and study mode on a phone and a desktop, and fail on any JavaScript error
or blank page. Run it after every change: `python3 tests/smoke.py`.
When you add or remove a page or study mode, update PAGES / SET_PAGES below."""
import asyncio, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "file://" + os.path.join(ROOT, "index.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")

# pages that don't need a set, and pages that open one set (#/<page>/<set id>)
PAGES = ["", "library", "import", "progress", "settings", "new", "search/cell", "train"]
SET_PAGES = ["set", "edit", "flash", "review", "learn", "write", "test", "match", "gravity", "sim"]

SEED = """(()=>{
  const s=newSet({title:'Smoke set'});s.id='smoke';
  s.cards=[['Cell','Basic unit of life'],['Nucleus','Holds DNA'],['Ribosome','Makes proteins'],['Golgi','Packages proteins']].map(p=>newCard(p[0],p[1]));
  DB.sets=DB.sets.filter(x=>x.id!=='smoke');DB.sets.push(s);
  saveNow();
})()"""

OVERFLOW = """()=>{const W=innerWidth,clips=e=>{for(let p=e.parentElement;p&&p.id!=='app';p=p.parentElement){if(getComputedStyle(p).overflowX!=='visible')return true}return false};
  return [...document.querySelectorAll('#app *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&r.right>W+1&&!clips(e)})
    .slice(0,3).map(e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\\s+/)[0]:'')+' +'+Math.round(e.getBoundingClientRect().right-W)+'px')}"""

FAILS = []

async def run(b, mobile):
    tag = "PHONE" if mobile else "DESKTOP"
    opts = dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True) if mobile else dict(viewport={"width": 1280, "height": 900})
    ctx = await b.new_context(**opts); pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and not m.location.get("url", "").startswith("http") and errs.append("console: " + m.text))
    await pg.goto(URL)
    await pg.wait_for_function("()=>typeof DB!=='undefined'&&typeof route==='function'")
    if errs: FAILS.append(f"[{tag}] while the app was starting: {errs[:2]}")  # e.g. code that runs before its file has loaded
    await pg.evaluate(SEED)
    on = await pg.evaluate("v=>v.filter(x=>typeof routeOn!=='function'||routeOn(x.split('/')[0]))", PAGES + SET_PAGES)  # skip features switched off in js/features.js
    for h in [x for x in PAGES if x in on] + [f"{p}/smoke" for p in SET_PAGES if p in on]:
        n = len(errs)
        await pg.evaluate(f"location.hash='#/{h}'")
        try:
            await pg.wait_for_function("()=>document.getElementById('app')?.innerText.trim().length>0", timeout=3000)
            await pg.wait_for_timeout(150)  # let the page finish drawing
        except Exception:
            FAILS.append(f"[{tag}] #/{h}: page stayed blank")
        if "couldn't find" in await pg.inner_text("#app"):
            FAILS.append(f"[{tag}] #/{h}: shows the 'We couldn't find that' page")
        if len(errs) > n:
            FAILS.append(f"[{tag}] #/{h}: {errs[n:][:2]}")
        if mobile:  # nothing may stick out past the right edge of a phone screen (scrolling rows like the folder chips are fine)
            out = await pg.evaluate(OVERFLOW)
            if out: FAILS.append(f"[{tag}] #/{h}: sticks out past the screen edge: {out}")
        print(f"{'ok  ' if len(errs) == n else 'FAIL'} [{tag}] #/{h}", flush=True)
    # the other two looks: Light (Match my device, phone in light mode) and Midnight city
    await pg.emulate_media(color_scheme="light")
    for th, want in [("system", "theme=light scene=no"), ("midnight", "theme=night scene=yes")]:
        await pg.evaluate(f"()=>{{DB.settings.theme='{th}';applyTheme();location.hash='#/set/smoke'}}"); await pg.wait_for_timeout(150)
        got = await pg.evaluate("()=>{const h=document.documentElement,sc=getComputedStyle(document.getElementById('scene')).display;return 'theme='+h.dataset.theme+' scene='+(('scene' in h.dataset)&&sc!=='none'?'yes':'no')}")
        if got != want: FAILS.append(f"[{tag}] theme {th}: expected {want}, got {got}")
        print(f"{'ok  ' if got == want else 'FAIL'} [{tag}] theme {th}: {got}", flush=True)
    await pg.evaluate("()=>{DB.settings.theme='night';applyTheme()}")
    # the bat button (top-left on phones) opens the menu; picking something in it closes it
    if tag == "PHONE":
        await pg.evaluate("location.hash='#/library'"); await pg.wait_for_timeout(150)
        await pg.click("#menuBtn"); await pg.wait_for_timeout(400)
        shown = await pg.evaluate("()=>{const d=document.getElementById('drawer');return !d.hidden&&d.getBoundingClientRect().width>0&&d.querySelector('.dpanel').getBoundingClientRect().left>=-1&&d.querySelectorAll('.dnav a').length}")
        await pg.click("#drawer .dnav a[href='#/progress']"); await pg.wait_for_timeout(400)
        after = await pg.evaluate("[location.hash, document.getElementById('drawer').hidden]")
        ok = shown == 4 and after == ["#/progress", True]
        if not ok: FAILS.append(f"[{tag}] menu: opened={shown} after picking Progress={after}")
        print(f"{'ok  ' if ok else 'FAIL'} [{tag}] menu opens from the bat button and closes after picking a page", flush=True)
    logged = await pg.evaluate("typeof errorLog==='function'?errorLog().map(e=>e.kind+': '+e.msg):[]")
    if logged: FAILS.append(f"[{tag}] the app's own error log has entries: {logged[:3]}")
    await ctx.close()

def check_offline_list():
    """sw.js must list every css/js file that index.html loads, so the app works offline."""
    import re
    html = open(os.path.join(ROOT, "index.html")).read(); sw = open(os.path.join(ROOT, "sw.js")).read()
    for f in re.findall(r'(?:href|src)="((?:css|js)/[^"]+)"', html):
        if "'./" + f + "'" not in sw: FAILS.append(f"sw.js SHELL is missing ./{f} (add it and bump CACHE)")

async def main():
    check_offline_list()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        await asyncio.gather(run(b, True), run(b, False))
        await b.close()
    print("\n".join(FAILS) if FAILS else "\nALL SMOKE CHECKS PASSED")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
