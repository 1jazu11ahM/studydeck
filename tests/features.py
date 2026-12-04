"""Feature switches (js/features.js): turning each feature off hides its pages, buttons and links,
and turning it back on brings them back."""
import asyncio, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "file://" + os.path.join(ROOT, "index.html")
FAILS = []
def check(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond: FAILS.append(msg)

SEED = """(()=>{const s=newSet({title:'Feature set'});s.id='ft';s.exam=ymd(new Date(Date.now()+5*DAY));
 s.cards=[['TCP','Reliable transport'],['UDP','Fast transport'],['DNS','Names to addresses'],['ARP','IP to MAC']].map(p=>newCard(p[0],p[1]));
 DB.sets=DB.sets.filter(x=>x.id!=='ft');DB.sets.push(s);saveNow()})()"""
MODES = {"learn": "learn", "write": "write", "test": "test", "match": "match", "gravity": "gravity", "timedExam": "sim"}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"])
        pg = await (await b.new_context(viewport={"width": 1280, "height": 900})).new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_function("()=>typeof route==='function'")
        await pg.evaluate(SEED)
        async def go(h):
            await pg.evaluate(f"location.hash==='{h}'?route():location.hash='{h}'"); await pg.wait_for_timeout(120)
        async def setf(name, val):
            await pg.evaluate(f"FEATURES['{name}']={'true' if val else 'false'}")
        visible = lambda sel: pg.evaluate(f"[...document.querySelectorAll('{sel}')].some(e=>e.offsetParent!==null)")
        check(await pg.evaluate("Object.values(FEATURES).every(v=>v===true)"), "every feature is on by default")

        # study modes
        for f, route in MODES.items():
            await setf(f, False)
            await go(f"#/{route}/ft")
            check("couldn't find" in await pg.inner_text("#app"), f"{f} off: #/{route}/... doesn't open")
            await go("#/set/ft")
            await pg.evaluate("setMore=true"); await go("#/set/ft")
            check(await visible('#mlist a') and not await visible(f'#mlist a[href^="#/{route}/"]'), f"{f} off: not listed under Other ways to study")
            await setf(f, True)
            await go(f"#/{route}/ft")
            check("couldn't find" not in await pg.inner_text("#app"), f"{f} back on: opens again")
        await setf("match", False); await setf("gravity", False); await go("#/set/ft")
        check(not await visible('#mlist a[href^="#/match/"]') and not await visible('#mlist a[href^="#/gravity/"]'), "Match and Gravity off: not listed")
        await setf("match", True); await setf("gravity", True); await go("#/set/ft")
        check(await visible('#mlist a[href^="#/match/"]'), "Match and Gravity back on: listed again")
        await pg.evaluate("setMore=false")

        # AI
        await pg.evaluate("sb={functions:{invoke:async()=>({data:{},error:null})}};user={id:'u1',email:'x@y.z'};DB.settings.ai=true")
        check(await pg.evaluate("aiOn()"), "AI on: aiOn() is true when signed in")
        await setf("ai", False)
        check(not await pg.evaluate("aiOn()"), "ai off: no AI calls (aiOn() is false)")
        await go("#/settings")
        check(not await visible("#sAi") and not await visible("#sAiS"), "ai off: AI settings hidden")
        await setf("ai", True); await pg.evaluate("sb=null;user=null")

        # study sounds
        await setf("studySounds", False); await go("#/settings")
        check(not await visible("#ambBtn") and not await visible("#sAmb"), "studySounds off: headphones button and setting hidden")
        await setf("studySounds", True); await go("#/settings")
        check(await visible("#sAmb"), "studySounds back on: setting shown again")
        await go("#/flash/ft")
        check(await visible("#ambBtn"), "studySounds back on: headphones button shown while studying")
        await setf("studySounds", False); await go("#/flash/ft")
        check(not await visible("#ambBtn"), "studySounds off: no headphones button while studying")
        await setf("studySounds", True)

        # backgrounds
        await setf("backgrounds", False); await go("#/settings")
        check(not await visible('details[data-feature="backgrounds"]'), "backgrounds off: picker hidden")
        await setf("backgrounds", True)

        # weak spots
        await setf("weakSpots", False); await go("#/detective")
        check("couldn't find" in await pg.inner_text("#app"), "weakSpots off: report doesn't open")
        await go("#/settings")
        check(not await visible('a[href="#/detective"]'), "weakSpots off: link hidden")
        await setf("weakSpots", True)

        # exam plan
        check(await pg.evaluate("!!examPlan(getSet('ft'))"), "examPlan on: the set has a plan")
        await setf("examPlan", False)
        check(not await pg.evaluate("examPlan(getSet('ft'))"), "examPlan off: no plan")
        await go("#/set/ft"); await pg.click("#moreBtn"); await pg.wait_for_selector(".menu-list")
        check(not await visible('[data-m="exam"]'), "examPlan off: 'exam date' menu item hidden")
        check(await visible('[data-m="share"]'), "share link still offered")
        await pg.evaluate("closeModal()"); await setf("examPlan", True)

        # share links
        await setf("shareLinks", False)
        await go("#/set/ft"); await pg.click("#moreBtn"); await pg.wait_for_selector(".menu-list")
        check(not await visible('[data-m="share"]'), "shareLinks off: menu item hidden")
        await pg.evaluate("closeModal()")
        await go("#share=abc")
        check("couldn't find" in await pg.inner_text("#app"), "shareLinks off: share links don't open")
        await setf("shareLinks", True)

        check(not errs, f"no page errors: {errs[:2]}")
        await b.close()
    print("\nALL FEATURE CHECKS PASSED" if not FAILS else f"\n{len(FAILS)} FAILED")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
