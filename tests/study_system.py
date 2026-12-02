"""Study system: answer style per set (Flip / Typed exact), Start training (due from every course + new cards from
active courses with a daily default and 'Learn more'), multiple choice counted as Hard, folder Start training,
and Training flashcards starting with unstudied cards."""
import asyncio, os
from playwright.async_api import async_playwright
FAILS=[]
def check(c,m): print(("ok   " if c else "FAIL ")+m); (None if c else FAILS.append(m))
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SETUP = """()=>{
  DB.sets=[];DB.folders=[];DB.newLog=null;DB.settings.newPerDay=3;
  const net={id:'fNet',name:'Networking – Concepts',active:true},cmd={id:'fCmd',name:'Networking – Commands',active:true},stats={id:'fStat',name:'Stats',active:false};
  DB.folders.push(net,cmd,stats);
  const mk=(title,folder,lines,style)=>{const s=newSet({title,folder});s.opts.style=style||'flip';
    s.cards=lines.map(([t,d])=>asQ(newCard(t,d)));DB.sets.push(s);return s};
  const l2=mk('Lecture 02 - Addressing','fNet',[['IPv6 length','128 bits'],['IPv4 length','32 bits']]);
  const l1=mk('Lecture 01 - Routing','fNet',[['RIB','Routing table'],['AD','Trust of a route source'],['NLRI','Reachability info']]);
  const c1=mk('OSPF commands','fCmd',[['Q: Command to see OSPF neighbours?','show ip ospf neighbor'],['Q: Command to start EIGRP for AS 100?','router eigrp 100']],'typed');
  const st=mk('S1 Stats','fStat',[['Mean','Average of the values']]);
  // one stats card already studied and due now: due reviews come from every course, active or not
  const sc=st.cards[0];sc.right=1;sc.due=Date.now()-1000;sc.box=1;
  save();return {l1:l1.id,l2:l2.id,c1:c1.id,st:st.id};
}"""

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        ctx=await b.new_context(viewport={"width":1280,"height":900}); pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto("file://"+os.path.join(ROOT,"index.html")); await pg.wait_for_function("()=>typeof route==='function'")
        ids=await pg.evaluate(SETUP)

        # 1. the training session: due card from an inactive course first, then 3 new cards in course order
        t=await pg.evaluate("()=>{const s=trainSet();return {n:s.cards.length,due:s.nDue,nw:s.nNew,first:s.cards[0].term,news:s.cards.slice(1).map(c=>c.term)}}")
        check(t['due']==1 and t['first']=='Mean', f"due reviews come from every course, even inactive ones: {t}")
        check(t['nw']==3 and t['news']==['RIB','AD','NLRI'], f"new cards follow folder order, then set name (Lecture 01 before 02), then card order, capped at the daily default: {t['news']}")
        tt=await pg.evaluate("trainTarget()")
        check(tt['href']=='#/train' and '1 to review' in tt['sub'] and '3 new' in tt['sub'], f"Start training opens the training session, not Learn: {tt}")

        # 2. no folder active: new cards come from recent sets instead of nothing
        n=await pg.evaluate("()=>{const a=DB.folders.map(f=>f.active);DB.folders.forEach(f=>f.active=false);const k=newPool().length;DB.folders.forEach((f,i)=>f.active=a[i]);return k}")
        check(n==7, f"with no active folder, every unstudied card (7 of 8) is eligible: {n}")

        # 3. run the session: flip cards are rated, typed cards are answered exactly
        await pg.evaluate("location.hash='#/train'"); await pg.wait_for_timeout(500)
        check(await pg.evaluate("!!document.querySelector('#fc')"), "session starts with a flip card")
        for _ in range(4):
            await pg.keyboard.press("Space"); await pg.wait_for_timeout(120); await pg.keyboard.press("3"); await pg.wait_for_timeout(350)
        done=await pg.evaluate("document.querySelector('.done-box')?.innerText||''")
        check("Learn" in done and "more new cards" in done, f"finished session offers to learn more new cards: {done[:120]!r}")
        log=await pg.evaluate("newToday()")
        check(len(log['ids'])==3, f"3 new cards counted for today: {log}")
        await pg.click("#dMore"); await pg.wait_for_timeout(600)
        check(await pg.evaluate("location.hash")=="#/train" and await pg.evaluate("newToday().bonus")==3, "Learn more raises today's allowance once and goes back to #/train")
        # remaining new: Lecture 02 (2 flip) + commands (2 typed) -> first 3
        cards=await pg.evaluate("trainSet().cards.map(c=>c.term)")
        check(cards[:2]==['IPv6 length','IPv4 length'], f"the next new cards continue in course order: {cards}")
        for _ in range(2):
            await pg.keyboard.press("Space"); await pg.wait_for_timeout(120); await pg.keyboard.press("3"); await pg.wait_for_timeout(350)
        check(await pg.evaluate("!!document.querySelector('.qcard .wa')"), "a card from a Typed set is answered by typing")
        await pg.fill(".qcard .wa","show ip ospf neigh"); await pg.press(".qcard .wa","Enter"); await pg.wait_for_timeout(300)
        fb=await pg.evaluate("document.querySelector('.qcard .fb')?.innerText||''")
        check("Not quite" in fb, f"typed sets are exact: an abbreviation is wrong: {fb[:60]!r}")
        await pg.click(".qcard .fb .cont"); await pg.wait_for_timeout(400)
        check(await pg.evaluate("!!document.querySelector('.done-box')"), "session ends after the typed card")
        lg=await pg.evaluate(f"getSet('{ids['c1']}').cards.find(c=>c.def==='show ip ospf neighbor').wrong")
        check(lg==1, f"the wrong typed answer was recorded: {lg}")

        # 4. exact grading rules
        r=await pg.evaluate("""()=>[exactGrade('Show  IP ospf Neighbor','show ip ospf neighbor'),exactGrade('router eigrp 100','router eigrp <AS>'),
          exactGrade('ip hello interval eigrp 100 2','ip hello-interval eigrp 100 2'),exactGrade('router eigrp','router eigrp <AS>')]""")
        check(r==['correct','correct','wrong','wrong'], f"exact grading ignores case and spacing, accepts <placeholders>, rejects other differences: {r}")

        # 5. multiple choice: a correct pick counts as Hard
        g=await pg.evaluate(f"""()=>{{const s=getSet('{ids['st']}');const c=newCard('Median','Middle value');s.cards.push(c);
          ['Mode','Range','Variance'].forEach(t=>s.cards.push(newCard(t,t+' def')));const st=document.createElement('div');document.body.appendChild(st);
          presentQ(st,s,c,{{prompt:'Middle value',answer:'Median',pSide:'def',aSide:'term'}},'mc',()=>{{}});
          [...st.querySelectorAll('.choice')].find(b=>b.innerText.includes('Median')).click();st.remove();return c.lastG}}""")
        check(g==2, f"a correct multiple-choice answer counts as Hard (grade 2): {g}")

        # 6. folder page: active toggle + review due (the stats card was reviewed above, so make it due again)
        await pg.evaluate(f"(()=>{{const c=getSet('{ids['st']}').cards[0];c.due=Date.now()-1000;save()}})()")
        await pg.evaluate("location.hash='#/folder/fStat'"); await pg.wait_for_timeout(400)
        btn=await pg.evaluate("document.querySelector('#fTrain')?.getAttribute('href')||''")
        check(btn=="#/train/fStat", f"folder shows Start training for the folder: {btn}")
        await pg.click("#fMore"); await pg.click("#fActive"); await pg.wait_for_timeout(100)
        check(await pg.evaluate("DB.folders.find(f=>f.id==='fStat').active===true"), "Active course toggle saves on the folder")
        await pg.evaluate("location.hash='#/review/fdue-fStat'"); await pg.wait_for_timeout(400)
        check(await pg.evaluate("!!document.querySelector('#fc')"), "folder review links (#/review/fdue-...) still open its due cards")

        # 7. Training flashcards in a set start with unstudied cards
        order=await pg.evaluate(f"""()=>{{const s=getSet('{ids['l2']}');s.cards.unshift(Object.assign(newCard('Studied','x'),{{right:2,due:Date.now()+9e9,box:2}}));
          s.cards.push(newCard('Fresh','y'));s.opts.track=true;save();return s.cards.map(c=>c.term)}}""")
        await pg.evaluate(f"location.hash='#/flash/{ids['l2']}'"); await pg.wait_for_timeout(500)
        first=await pg.evaluate("document.querySelector('#fc .face.front .ftxt')?.innerText||''")
        check(first=="Fresh", f"Training starts with an unstudied card, not card one ({order[0]!r}): {first!r}")

        # 8. import and editor set the answer style; settings has new cards per day
        await pg.evaluate("location.hash='#/import'"); await pg.wait_for_timeout(300)
        await pg.fill("#iTitle","EIGRP commands"); await pg.select_option("#iStyle","typed")
        await pg.fill("#bText","Q: Command to set the EIGRP router ID? | eigrp router-id <id>"); await pg.wait_for_timeout(200)
        await pg.click("#iGo"); await pg.wait_for_timeout(400)
        sty=await pg.evaluate("DB.sets.find(s=>s.title==='EIGRP commands')?.opts.style")
        check(sty=="typed", f"import creates a Typed set: {sty}")
        sid=await pg.evaluate("DB.sets.find(s=>s.title==='EIGRP commands').id")
        await pg.evaluate(f"location.hash='#/edit/{sid}'"); await pg.wait_for_timeout(300)
        check(await pg.evaluate("document.querySelector('#eStyle').value")=="typed", "editor shows the answer style")
        await pg.select_option("#eStyle","flip"); await pg.click("#saveBtn"); await pg.wait_for_timeout(300)
        check(await pg.evaluate(f"getSet('{sid}').opts.style")=="flip", "editor saves the answer style")
        await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_timeout(300)
        await pg.fill("#sNew","35"); await pg.dispatch_event("#sNew","change")
        check(await pg.evaluate("DB.settings.newPerDay")==35, "settings change new cards per day")

        # 9. nothing left: the empty training page, and Home's button
        await pg.evaluate("DB.sets.forEach(s=>s.cards.forEach(c=>{c.right=1;c.due=Date.now()+9e9;c.box=3}));save()")
        await pg.evaluate("location.hash='#/train'"); await pg.wait_for_timeout(300)
        check("All caught up" in await pg.evaluate("document.body.innerText"), "empty training says all caught up")
        check(not errs, f"no page errors: {errs}")
        await b.close()
    print("\nALL PASSED" if not FAILS else f"\n{len(FAILS)} FAILED")
asyncio.run(main())
