"""Folders survive cloud sync between devices: a device that signs in (or studied) after another device made folders
must keep those folders, not upload an empty list over them. Deleted folders stay deleted, and sets whose folder was
lost get a "Recovered folder". Old cloud settings that name a removed look (Charcoal, Dark, Light) move to Night / Match my device instead of switching the look back. Uses a fake Supabase in the page, so nothing goes to the real cloud."""
import asyncio, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "file://" + os.path.join(ROOT, "index.html")
FAILS = []
def check(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond: FAILS.append(msg)

# a tiny in-memory stand-in for the Supabase "docs" table
FAKE = """(cloud)=>{
  window.CLOUD = cloud;
  const q = rows => { const p = Promise.resolve({data: rows, error: null}); p.in = (k, ids) => Promise.resolve({data: rows.filter(r => ids.includes(r.id)), error: null}); return p; };
  sb = { from: () => ({
    select: () => q(Object.values(window.CLOUD)),
    upsert: async rows => { rows.forEach(r => window.CLOUD[r.id] = JSON.parse(JSON.stringify(r))); return {error: null}; },
  }) };
  user = { id: 'u1' };
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"])
        pg = await (await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True)).new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_function("()=>typeof route==='function'")

        # The cloud already has a set inside a folder, saved by the iPad an hour ago.
        cloud = await pg.evaluate("""()=>{const t=Date.now()-3600e3;
          const s=newSet({id:'s1',title:'Lecture 01',folder:'fA'});s.cards=[newCard('RIB','Routing table')];
          return {s1:{id:'s1',kind:'set',deleted:false,updated_at:t,data:s},
                  meta:{id:'meta',kind:'meta',deleted:false,updated_at:t,data:{folders:[{id:'fA',name:'INFR 2411U'}],folderDel:{},log:{},best:{},daily:{d:'',n:0,done:0},weekly:{w:'',n:0,done:0},stats:{},streak:{last:'',count:0},settings:{}}}}}""")

        # 1. a phone with no folders that has studied today signs in (its own meta is "newer" than the cloud's)
        await pg.evaluate("()=>{DB.sets=[];DB.folders=[];DB.folderDel={};DB.stats.answers=5;localStorage.removeItem('studydeck.sync');SY={};save()}")
        await pg.evaluate(FAKE, cloud)
        await pg.evaluate("sync()"); await pg.wait_for_function("()=>!inSync")
        r = await pg.evaluate("()=>({local:DB.folders.map(f=>f.name),cloud:CLOUD.meta.data.folders.map(f=>f.name),sets:DB.sets.length})")
        check(r["local"] == ["INFR 2411U"], f"the phone shows the folder made on the other device: {r['local']}")
        check(r["cloud"] == ["INFR 2411U"], f"the phone didn't overwrite the cloud's folders: {r['cloud']}")
        check(r["sets"] == 1, "the set came down too")

        # 2. the Library on the phone lists the folder chip
        await pg.evaluate("location.hash='#/library'"); await pg.wait_for_timeout(300)
        check("INFR 2411U" in await pg.inner_text("#libChips"), "the folder chip is in the phone Library")

        # 3. deleting a folder stays deleted, even though the other device's copy still has it
        await pg.evaluate("()=>{DB.folders=[];DB.folderDel.fA=Date.now();DB.sets[0].folder='';save()}")
        await pg.evaluate("sync()"); await pg.wait_for_function("()=>!inSync")
        merged = await pg.evaluate("()=>{mergeFolders({folders:[{id:'fA',name:'INFR 2411U'}],folderDel:{}},false);return DB.folders.length}")
        check(merged == 0, "a deleted folder doesn't come back from an older copy")
        check("fA" in (await pg.evaluate("CLOUD.meta.data.folderDel")), "the deletion was uploaded")

        # 4. a set pointing at a lost folder gets a Recovered folder; the real one replaces it when it shows up
        await pg.evaluate("()=>{DB.folders=[];DB.folderDel={};DB.sets[0].folder='fB';fixFolders()}")
        f = await pg.evaluate("DB.folders")
        check(len(f) == 1 and f[0]["id"] == "fB" and f[0]["name"] == "Recovered folder", f"placeholder for the lost folder: {f}")
        await pg.evaluate("mergeFolders({folders:[{id:'fB',name:'Stats'}],folderDel:{}},true)")
        f = await pg.evaluate("DB.folders")
        check(len(f) == 1 and f[0]["name"] == "Stats" and not f[0].get("lost"), f"the real folder name wins over the placeholder: {f}")

        # 5. a rename on the newer device wins
        await pg.evaluate("mergeFolders({folders:[{id:'fB',name:'Old name'}],folderDel:{}},true)")
        check(await pg.evaluate("DB.folders[0].name") == "Stats", "the newer side's folder name is kept")

        # 6. settings saved in the cloud before Night became the default (theme: charcoal) don't switch the look back
        await pg.evaluate("""()=>{DB.settings.theme='night';DB._metaM=0;SY={};
          const m=CLOUD.meta;m.updated_at=Date.now()+864e5;m.data.settings={theme:'charcoal',themeV2:1,themeV3:1,themeV4:1}}""")
        await pg.evaluate("sync()"); await pg.wait_for_function("()=>!inSync")
        t = await pg.evaluate("()=>[DB.settings.theme,document.documentElement.dataset.theme]")
        check(t == ["night", "night"], f"an old cloud copy that says Charcoal keeps the Night look: {t}")
        # the looks that were removed move over once: Dark → Night, Light → Match my device
        for old_t, want in [("dark", "night"), ("light", "system"), ("midnight", "midnight")]:
            await pg.evaluate(f"()=>{{DB._metaM=0;SY={{}};const m=CLOUD.meta;m.updated_at=Date.now()+864e5+Math.random()*1e3;m.data.settings={{theme:'{old_t}',themeV4:1}}}}")
            await pg.evaluate("sync()"); await pg.wait_for_function("()=>!inSync")
            got = await pg.evaluate("DB.settings.theme")
            check(got == want, f"an old cloud copy that says {old_t} becomes {want}: {got}")

        check(not errs, f"no page errors: {errs}")
        await b.close()
    print("\n" + ("ALL PASSED" if not FAILS else f"{len(FAILS)} FAILED"))
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
