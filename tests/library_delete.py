"""Library: select one or many sets and delete them (All view, folder view, search), with confirm + cancel."""
import asyncio, os
from playwright.async_api import async_playwright
FAILS=[]
def check(c,m): print(("ok   " if c else "FAIL ")+m); (None if c else FAILS.append(m))
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        for vw in ({"width":1280,"height":900},{"width":390,"height":844}):
          ctx=await b.new_context(viewport=vw); pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
          await pg.goto("file://"+os.path.join(ROOT,"index.html")); await pg.wait_for_function("()=>typeof route==='function'")
          await pg.evaluate("""()=>{const f={id:'f1',name:'Net'};DB.folders.push(f);for(let i=1;i<=5;i++){const s=newSet({title:'Set '+i});s.id='s'+i;if(i<=2)s.folder='f1';s.cards=[newCard()];DB.sets.push(s)}save()}""")
          n0=await pg.evaluate("DB.sets.length")
          await pg.evaluate("location.hash='#/library'"); await pg.wait_for_timeout(500)
          await pg.click("#libMore"); await pg.click(".menu-list [data-m=select]"); await pg.wait_for_timeout(200)
          check(await pg.is_visible("#selBar"), f"{vw['width']}: selection bar appears")
          check(await pg.eval_on_selector("#selBar [data-a=del]","b=>b.disabled"), "delete is disabled with nothing selected")
          # clicking a row selects instead of opening
          await pg.click(".lrow[data-sid=s3]"); await pg.wait_for_timeout(150)
          check((await pg.evaluate("location.hash"))=="#/library", "row click doesn't navigate in select mode")
          check(await pg.eval_on_selector(".lrow[data-sid=s3]","r=>r.classList.contains('sel')"), "row shows as selected")
          # single delete, cancel first
          await pg.click("#selBar [data-a=del]"); await pg.wait_for_timeout(200); await pg.click("#mC"); await pg.wait_for_timeout(250)
          check((await pg.evaluate("DB.sets.length"))==n0, "cancel keeps the set")
          await pg.click("#selBar [data-a=del]"); await pg.wait_for_timeout(200); await pg.click("#mO"); await pg.wait_for_timeout(400)
          check((await pg.evaluate("DB.sets.some(x=>x.id==='s3')"))==False and (await pg.evaluate("DB.sets.length"))==n0-1, "single set deleted")
          check(not await pg.is_visible("#selBar"), "select mode ends after deleting")
          check((await pg.evaluate("JSON.parse(localStorage.getItem(KEY)).sets.some(x=>x.id==='s3')"))==False, "deletion is saved")
          # multi delete inside folder with select all
          await pg.evaluate("location.hash='#/folder/f1'"); await pg.wait_for_timeout(500)
          await pg.click("#libMore"); await pg.click(".menu-list [data-m=select]"); await pg.click("#selBar [data-a=all]"); await pg.wait_for_timeout(150)
          check((await pg.text_content("#selBar .n"))=="2 selected", "select all in folder picks its 2 sets")
          await pg.click("#selBar [data-a=del]"); await pg.wait_for_timeout(200)
          check("Delete 2 sets" in (await pg.text_content("#mO")), "confirm button names the count")
          await pg.click("#mO"); await pg.wait_for_timeout(400)
          check((await pg.evaluate("DB.sets.filter(x=>['s1','s2'].includes(x.id)).length"))==0, "both folder sets deleted")
          check((await pg.evaluate("DB.folders.some(f=>f.id==='f1')")), "folder itself is kept")
          # search + Escape exits, navigation removes bar
          await pg.evaluate("location.hash='#/library'"); await pg.wait_for_timeout(500)
          await pg.click("#libMore"); await pg.click(".menu-list [data-m=select]"); await pg.fill("#libQ","Set 4"); await pg.wait_for_timeout(400)
          await pg.click(".lrow[data-sid=s4]"); await pg.wait_for_timeout(100)
          check((await pg.text_content("#selBar .n"))=="1 selected", "selection works on search results")
          await pg.keyboard.press("Escape"); await pg.wait_for_timeout(150)
          check(not await pg.is_visible("#selBar"), "Escape leaves select mode")
          await pg.click("#libMore"); await pg.click(".menu-list [data-m=select]"); await pg.click("#libSelect"); await pg.wait_for_timeout(150)
          check(not await pg.is_visible("#selBar") and await pg.is_visible("#libNew"), "Done leaves select mode")
          await pg.click("#libMore"); await pg.click(".menu-list [data-m=select]"); await pg.evaluate("location.hash='#/'"); await pg.wait_for_timeout(400)
          check((await pg.query_selector("#selBar")) is None, "leaving the Library removes the bar")
          await pg.evaluate("location.hash='#/library'"); await pg.wait_for_timeout(400)
          await pg.click(".lrow[data-sid=s5]"); await pg.wait_for_timeout(400)
          check((await pg.evaluate("location.hash"))=="#/set/s5", "rows open sets normally outside select mode")
          if vw["width"]==390:
              await pg.evaluate("location.hash='#/library'"); await pg.wait_for_timeout(500); await pg.click("#libMore"); await pg.click(".menu-list [data-m=select]"); await pg.click(".lrow[data-sid=s4]"); await pg.wait_for_timeout(300)
              await pg.screenshot(path="/tmp/lib_mobile.png")
          else:
              await pg.evaluate("location.hash='#/library'"); await pg.wait_for_timeout(500); await pg.click("#libMore"); await pg.click(".menu-list [data-m=select]"); await pg.click(".lrow[data-sid=s4]"); await pg.wait_for_timeout(300)
              await pg.screenshot(path="/tmp/lib_desk.png")
          check(not errs, f"no page errors: {errs}")
          await ctx.close()
        await b.close()
    print("\n"+("ALL PASS" if not FAILS else f"{len(FAILS)} FAILED"))
asyncio.run(main())
