"""Folder training (#/train/<folder id>): due cards then new cards from that folder only, sharing the daily
new-card allowance and the cards' one schedule with the main Start training."""
import asyncio, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "file://" + os.path.join(ROOT, "index.html")
FAILS = []
def check(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond: FAILS.append(msg)

SETUP = """()=>{
  DB.sets=[];DB.folders=[];DB.newLog=null;DB.settings.newPerDay=3;
  DB.folders.push({id:'fA',name:'INFR 2411U',active:true},{id:'fB',name:'Stats',active:true});
  const mk=(title,folder,lines)=>{const s=newSet({title,folder});s.cards=lines.map(([t,d])=>newCard(t,d));DB.sets.push(s);return s};
  const a=mk('Routing','fA',[['RIB','Routing table'],['AD','Trust of a route'],['OSPF','Link-state protocol'],['EIGRP','Advanced distance vector'],['BGP','Path vector']]);
  const b=mk('Basics','fB',[['Mean','Average'],['Median','Middle value'],['Mode','Most common']]);
  const due=c=>{c.right=1;c.box=1;c.due=Date.now()-1000};
  due(a.cards[0]);due(a.cards[1]);due(b.cards[0]);   // A: 2 due + 3 new · B: 1 due + 2 new
  save();return {a:a.id,b:b.id};
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"])
        pg = await (await b.new_context(viewport={"width": 1280, "height": 900})).new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_function("()=>typeof route==='function'")
        await pg.evaluate(SETUP)

        # 1. the session for folder A has only folder A's cards: due first, then new (capped by the daily allowance)
        t = await pg.evaluate("()=>{const s=trainSet('fA');return {id:s.id,n:s.cards.length,due:s.nDue,nw:s.nNew,terms:s.cards.map(c=>c.term)}}")
        check(t["id"] == "ftrain-fA" and t["due"] == 2 and t["nw"] == 3, f"folder A: 2 due + 3 new: {t}")
        check(set(t["terms"][:2]) == {"RIB", "AD"} and t["terms"][2:] == ["OSPF", "EIGRP", "BGP"], f"due cards first, then new in set order: {t['terms']}")
        check(not any(x in t["terms"] for x in ["Mean", "Median", "Mode"]), "no cards from other folders")

        # 2. the folder page shows Start training with the total
        await pg.evaluate("location.hash='#/folder/fA'"); await pg.wait_for_selector("#fTrain")
        txt = await pg.inner_text("#fTrain"); href = await pg.get_attribute("#fTrain", "href")
        check(txt.strip() == "Start training (5)" and href == "#/train/fA", f"folder button: {txt!r} → {href}")
        check(not await pg.evaluate("!!document.querySelector('#fDue')"), "the old Review due button is replaced")

        # 3. run the session: rate every card 'knew it'
        await pg.click("#fTrain"); await pg.wait_for_selector("#fc")
        check("INFR 2411U" in await pg.inner_text("#app"), "the session is titled with the folder name")
        for _ in range(5):
            await pg.keyboard.press("Space"); await pg.wait_for_timeout(120); await pg.keyboard.press("3"); await pg.wait_for_timeout(350)
        check(await pg.evaluate("!!document.querySelector('.done-box')"), "the session finishes")

        # 4. it counted for everything else: same schedule, same daily allowance
        s = await pg.evaluate("()=>({log:newToday().ids.length,left:newLeft(),mainDue:dueSet().cards.map(c=>c.term),mainNew:trainSet().nNew,mainCards:trainSet().cards.map(c=>c.term)})")
        check(s["log"] == 3 and s["left"] == 0, f"3 new cards used today's allowance of 3: {s}")
        check(s["mainDue"] == ["Mean"], f"folder A's reviewed cards are no longer due in the main training: {s['mainDue']}")
        check(s["mainNew"] == 0 and s["mainCards"] == ["Mean"], f"main Start training now has only folder B's due card, no new cards: {s['mainCards']}")

        # 5. Learn more for the folder stays in the folder
        await pg.evaluate("location.hash='#/train/fB'"); await pg.wait_for_timeout(400)
        check(await pg.evaluate("!!document.querySelector('#fc')"), "folder B session opens with its due card")
        await pg.evaluate("location.hash='#/train/fA'"); await pg.wait_for_timeout(400)
        app = await pg.inner_text("#app")
        check("All caught up" in app and "Back to folder" in app, f"folder A is caught up and offers Back to folder: {app[:120]!r}")
        await pg.evaluate("location.hash='#/train/fB:more'"); await pg.wait_for_timeout(400)
        q = await pg.evaluate("()=>({hash:location.hash,bonus:newToday().bonus,terms:trainSet('fB').cards.map(c=>c.term)})")
        check(q["hash"] == "#/train/fB" and q["bonus"] == 3 and q["terms"][-2:] == ["Median", "Mode"], f"Learn more for folder B adds its new cards: {q}")

        # 6. back from a folder session goes to the folder; unknown folders aren't found
        await pg.evaluate("location.hash='#/set/ftrain-fB'"); await pg.wait_for_timeout(300)
        check(await pg.evaluate("location.hash") == "#/folder/fB", "back goes to the folder")
        await pg.evaluate("location.hash='#/train/nope'"); await pg.wait_for_timeout(300)
        check("couldn't find" in await pg.inner_text("#app"), "a missing folder shows 'We couldn't find that'")

        # 7. switch off: the folder shows Review due again and #/train/<folder> doesn't open
        await pg.evaluate("FEATURES.folderTraining=false;location.hash='#/folder/fB'"); await pg.wait_for_timeout(300)
        check(await pg.evaluate("!!document.querySelector('#fDue')&&!document.querySelector('#fTrain')"), "switched off: folder shows Review due")
        await pg.evaluate("location.hash='#/train/fB'"); await pg.wait_for_timeout(300)
        check("couldn't find" in await pg.inner_text("#app"), "switched off: folder training doesn't open")

        check(not errs, f"no page errors: {errs[:2]}")
        await b.close()
    print("\nALL FOLDER TRAINING CHECKS PASSED" if not FAILS else f"\n{len(FAILS)} FAILED")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
