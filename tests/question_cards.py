"""Question cards ("Q: question | answer"): import, every study mode shows the question first, MC uses answers, editor toggle, export/share round trip."""
import asyncio, os
from playwright.async_api import async_playwright
FAILS=[]
def check(c,m): print(("ok   " if c else "FAIL ")+m); (None if c else FAILS.append(m))
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LINES="""OSPF | A link-state routing protocol that picks paths by cost, unlike RIP, which uses hop count.
RIP | A distance-vector routing protocol that picks paths by hop count, with a maximum of 15 hops.
Q: Why does OSPF converge faster than RIP? | Routers flood link-state updates right away and each runs SPF itself, instead of waiting for periodic neighbour tables.
Q: A host pings 8.8.8.8 but not google.com. What do you check first, and why? | DNS, because IP connectivity is already proven, so only name resolution is failing.
Q: What happens if two OSPF routers have different hello timers? | They never become neighbours, so no routes are exchanged between them.
Q: Why is a /30 used on point-to-point links? | It gives exactly 2 usable addresses, one per router, so no addresses are wasted.
When a host boots, it broadcasts a {{c1::DHCPDISCOVER}} message. |
q: lowercase prefix works too? | Yes."""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        ctx=await b.new_context(viewport={"width":1280,"height":900}); pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto("file://"+os.path.join(ROOT,"index.html")); await pg.wait_for_function("()=>typeof route==='function'")
        # 1. import
        r=await pg.evaluate("(t)=>parseBulk(t,'|','\\n').map(c=>({k:c.kind||'',t:c.term}))", LINES)
        qs=[x for x in r if x['k']=='q']
        check(len(qs)==5, f"5 lines become question cards: {len(qs)}")
        check(all(not x['t'].lower().startswith('q:') for x in qs), "the Q: prefix is removed from the question")
        check(r[0]['k']=='' and r[6]['k']=='', "term cards and cloze lines are untouched")
        sid=await pg.evaluate("""(t)=>{const r=parseBulk(t,'|','\\n');const s=newSet({title:'Routing'});
          s.cards=r.flatMap(c=>isCloze(c.term)?buildCloze(c.term,c.def):[c]);DB.sets.push(s);save();return s.id}""", LINES)
        # 2. qa(): question always shown, even when the set answers with the term
        res=await pg.evaluate("""(sid)=>{const s=getSet(sid);s.opts.answer='term';return s.cards.filter(c=>c.kind==='q').map(c=>{const q=qa(s,c);return [q.pSide,q.aSide,q.prompt===c.term,q.answer===c.def]})}""", sid)
        check(all(x==['term','def',True,True] for x in res), f"answer-with-term setting never asks for the question: {res[:2]}")
        res=await pg.evaluate("""(sid)=>{const s=getSet(sid);s.opts.answer='both';let ok=true;for(let k=0;k<30;k++)for(const c of s.cards.filter(c=>c.kind==='q'))if(qa(s,c).aSide!=='def')ok=false;return ok}""", sid)
        check(res, "answer-with-both never flips a question card")
        s=await pg.evaluate("""(sid)=>{const s=getSet(sid),c=s.cards.find(c=>c.kind==='q'),q=qa(s,c);return [qHint(q,true),qHint(q,false)]}""", sid)
        check(s==['Choose the best answer','Explain your answer'], f"question hint text: {s}")
        # 3. multiple choice: options are answers, mostly from other question cards
        opts=await pg.evaluate("""(sid)=>{const s=getSet(sid),c=s.cards.find(c=>c.term.startsWith('A host pings')),q=qa(s,c);return mcOptions(s,c,q)}""", sid)
        defs=await pg.evaluate("(sid)=>getSet(sid).cards.filter(c=>c.kind==='q').map(c=>c.def)", sid)
        check(len(opts)==4 and all(o in defs for o in opts), f"MC options are other question cards' answers: {[o[:25] for o in opts]}")
        # 4. AI check includes question cards, sent as questions (not term cards) so a full question isn't flagged
        pay=await pg.evaluate("""(sid)=>{const s=getSet(sid),c=s.cards.find(c=>c.kind==='q');return [wrEligible(c),wrPayload(c).kind]}""", sid)
        check(pay==[True,'question'], f"question cards get AI-made wrong options: {pay}")
        # 5. Gravity skips question cards (you can't race-type an explanation)
        await pg.evaluate(f"location.hash='#/gravity/{sid}'"); await pg.wait_for_timeout(400)
        # 6. flashcards: front is the question even when the set starts with the definition
        await pg.evaluate(f"(()=>{{const s=getSet('{sid}');s.opts.front='def';s.cards=s.cards.filter(c=>c.kind==='q');save()}})()")
        await pg.evaluate(f"location.hash='#/flash/{sid}'"); await pg.wait_for_timeout(700)
        front=await pg.evaluate("document.querySelector('#fc .face.front')?.innerText||''")
        check('?' in front and front.startswith('Question'), f"flashcard front shows the question: {front[:60]!r}")
        # 7. write and learn render without errors
        for mode in ['write','learn','test','match']:
            await pg.evaluate(f"location.hash='#/{mode}/{sid}'"); await pg.wait_for_timeout(600)
        await pg.screenshot(path="/tmp/q_match.png")
        await pg.evaluate(f"location.hash='#/write/{sid}'"); await pg.wait_for_timeout(600)
        w=await pg.evaluate("document.querySelector('#app')?.innerText||''")
        check('?' in w, "Write shows a question as the prompt")
        await pg.screenshot(path="/tmp/q_write.png")
        # 8. export and share keep the Q: prefix, and re-import gives question cards again
        txt=await pg.evaluate(f"getSet('{sid}').cards.map(c=>qTerm(c)+'\\t'+c.def).join('\\n')")
        back=await pg.evaluate("(t)=>parseBulk(t,'\\t','\\n').filter(c=>c.kind==='q').length", txt)
        check(back==5, f"exported .txt re-imports as 5 question cards: {back}")
        # 9. editor: Q toggle, labels, swap skips question cards
        await pg.evaluate(f"location.hash='#/edit/{sid}'"); await pg.wait_for_timeout(700)
        lab=await pg.evaluate("[...document.querySelectorAll('.erow small')].slice(0,2).map(x=>x.textContent)")
        check(lab==['QUESTION','ANSWER'], f"editor labels a question card: {lab}")
        await pg.click(".erow [data-act=menu]"); await pg.click(".menu-list [data-m=q]"); await pg.wait_for_timeout(100)
        lab=await pg.evaluate("[...document.querySelectorAll('.erow small')].slice(0,2).map(x=>x.textContent)")
        check(lab==['TERM','DEFINITION'], f"Q toggle turns it into a term card: {lab}")
        await pg.click(".erow [data-act=menu]"); await pg.click(".menu-list [data-m=q]"); await pg.wait_for_timeout(100)
        await pg.click("#swapBtn"); await pg.wait_for_timeout(100)
        first=await pg.evaluate("document.querySelector('.erow textarea[data-f=term]').value")
        check(first.endswith('?'), f"Swap leaves question cards alone: {first[:40]!r}")
        await pg.screenshot(path="/tmp/q_edit.png")
        check(not errs, f"no page errors: {errs}")
        await b.close()
    print("\nALL PASSED" if not FAILS else f"\n{len(FAILS)} FAILED")
asyncio.run(main())
