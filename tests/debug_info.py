"""Debugging tools: errors are recorded on the device, Profile shows the version and error count,
"Copy debug info" copies version + device + errors, and Clear empties the log."""
import asyncio, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "file://" + os.path.join(ROOT, "index.html")
FAILS = []
def check(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond: FAILS.append(msg)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 900})
        await ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        pg = await ctx.new_page()
        await pg.goto(URL)
        await pg.wait_for_function("()=>typeof DB!=='undefined'&&typeof route==='function'")
        await pg.wait_for_timeout(1300)  # let the first-visit tour (0.7 s) and progress check (1.2 s) fire before we start
        await pg.evaluate("if(typeof endTour==='function')endTour();localStorage.removeItem(ERRLOG_KEY)")

        # 1. errors of every kind land in the log
        await pg.evaluate("""()=>{setTimeout(()=>{null.boom},0);Promise.reject(new Error('lost promise'));console.error('logged by the app')}""")
        await pg.wait_for_timeout(200)
        log = await pg.evaluate("errorLog()")
        kinds = sorted(e["kind"] for e in log)
        check(kinds == ["console", "error", "promise"], f"uncaught errors, rejected promises and console.error are recorded: {kinds}")
        check(any("boom" in e["msg"] for e in log), "the error message is kept")

        # 2. the log never grows past 30
        await pg.evaluate("for(let i=0;i<50;i++)logError('test','n'+i)")
        n = await pg.evaluate("errorLog().length")
        check(n == 30, f"only the last 30 errors are kept: {n}")
        check(await pg.evaluate("errorLog().at(-1).msg") == "n49", "the newest error is last")

        # 3. Profile shows the version and the error count
        await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_selector("#sDebug")
        txt = await pg.inner_text("#app")
        check("Updated " in txt and "unknown" not in txt.split("Updated ")[1][:12], f"version is shown: {txt.split('Version')[1][:40]!r}")
        check("30 errors recorded" in txt, "error count is shown")

        # 4. Copy debug info
        await pg.click("#sDebug"); await pg.wait_for_timeout(200)
        clip = await pg.evaluate("navigator.clipboard.readText()")
        check(clip.startswith("QuizCraft debug info") and "Version: updated" in clip and "n49" in clip and "Screen:" in clip,
              f"copied text has the version, device and errors: {clip[:80]!r}")

        # 5. Clear
        await pg.click("#sErrClr"); await pg.wait_for_selector("#sDebug")
        check(await pg.evaluate("errorLog().length") == 0 and "No errors recorded" in await pg.inner_text("#app"), "Clear empties the log")
        await b.close()
    print("\nALL DEBUG CHECKS PASSED" if not FAILS else f"\n{len(FAILS)} FAILED")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
