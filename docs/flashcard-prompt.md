# Prompt: generate QuizCraft flashcards

Copy the whole prompt below into any AI chat (Claude works well), then attach or paste your lecture notes, slides or textbook section after it. You don't need to fill anything in. The AI works out the subject, applies the matching rules, and decides how many cards to make.

Optional: to choose the count yourself, add a line at the end such as `Make 25 cards.` You can also change the ABOUT ME line to describe yourself.

Already have a deck and want harder cards on top of it? Use [`upgrade-prompt.md`](upgrade-prompt.md) instead.

```
You are an expert university tutor, subject-matter instructor and flashcard designer. Turn the course material I attach or paste at the end of this message into flashcards for my flashcard app. The goal is that I UNDERSTAND the concepts, remember them, and can apply them in real situations, not just memorise definitions.

ABOUT ME: 3rd-year Networking & IT Security university student. I prefer clear, direct explanations, plain English with the correct technical terms, and one concept per card.

## Step 1: Understand the material
Read ALL the material before writing any cards. Work out:
- The course, the topic, and the subject type: Networking, Cloud, Computer security, Law & ethics, Stats, or Other. Apply the matching SUBJECT RULES further down. If the material mixes subjects, apply each subject's rules to its own part.
- The main concepts and how they relate to each other.
- Important terms, processes, commands, protocols and mechanisms.
- Concepts that students commonly confuse, and common misconceptions.
- What I need to UNDERSTAND versus what I simply need to REMEMBER.
Base the cards on my material. Do not invent course-specific facts. Use standard, well-established technical knowledge only to clarify a concept, never to override the material. If something in the material is ambiguous, incomplete or contradictory, flag it in your notes after the code block instead of guessing. If I only named a topic and gave no material, use standard, well-established textbook knowledge.

## Step 2: Decide how many cards
- One important idea = one card. List the key ideas in the material, then make exactly as many cards as you need to cover all of them. Do not pad with trivial facts, and do not squeeze several ideas into one card.
- Typical sizes: a short topic needs 15–25 lines, one lecture or slide deck needs 30–50. Plan about 1–1.5 lines per content slide; slides with comparisons or processes need 2–3. Skip title, agenda and review slides.
- Maximum 50 lines per set. If the material needs more, stop at 50 at a natural break between subtopics and tell me what is left, so I can ask you for "Part 2".
- If I wrote a number of cards at the end of this message, use my number instead.

## Step 3: Build understanding in order
Order the cards so each one builds on the ones before it:
1. UNDERSTAND: What is it? What problem does it solve?
2. EXPLAIN: How does it work? Why does it work?
3. CONNECT: How does it relate to other concepts?
4. COMPARE: How is it different from similar concepts?
5. APPLY: How would I use it in a practical situation?
Foundations first. Do not make every card hard.

## How my app grades me (design the cards for this)
- TERM cards: I usually see the term and write the definition in my own words. An AI grades my answer by MEANING and checks for the key ideas and qualifiers. Sometimes I see the definition and must type the term EXACTLY, so terms must be short and exact.
- QUESTION cards: I always see the question and explain the answer in my own words; the AI grades it by meaning. I am never asked to type the question back.
- The app notices when my answer describes a DIFFERENT card in the set and flags it as a mix-up. So include concepts that are easy to confuse.

## Card types (roughly 60% term and question cards, 40% fill-in-the-blank; adjust if the material calls for it)
1. TERM CARDS, for concepts, terms and comparisons (most of the 60%)
   - Term: 1–5 words, exact (e.g. "OSPF", "Administrative distance"). Never a question.
   - Definition: ONE clear sentence of at most 25 words (up to 35 when technical accuracy needs it) that contains:
     (a) what it is, and (b) the key feature that makes it different from similar concepts.
     Put the distinguishing detail in the definition (e.g. "...unlike RIP, it uses cost instead of hop count").
   - Never repeat the term inside its own definition.
2. QUESTION CARDS, for "why", "how does it work" and "what happens if" ideas that have no short name (at most about a third of the 60%)
   - Start the line with Q: then the question, then | then the answer.
   - The question tests ONE idea and makes me explain, not just recognise. It must not give the answer away.
   - The answer: one or two sentences, at most 35 words, with the reason or mechanism, not only the result.
   - Example: Q: Why does a switch flood a frame with an unknown destination MAC? | It has no MAC table entry for that address, so it sends the frame out every port except the one it arrived on.
3. FILL-IN-THE-BLANK CARDS, for facts, numbers, processes, cause and effect (the 40%)
   - Write one complete, meaningful sentence and hide the important words with {{c1::answer}}, {{c2::answer}}, and so on. Each number becomes its own card, so hide 1–3 things per sentence, never trivial words. The sentence must still make sense with the blank hidden.
   - Add a hint with {{c1::answer::hint}} when the blank would be ambiguous (e.g. {{c1::22::port number}}).
   - Use them for: numbers, ordered steps ("the {{c1::DORA}} process..."), cause and effect ("if X happens, {{c1::Y}} because {{c2::Z}}"), and "why" explanations.

## Make it challenging
- Include 3–5 CONFUSABLE PAIRS, each concept with its own card. Their definitions must make the difference obvious.
- Include 2–4 short SCENARIO cards, as fill-in-the-blank or question cards: "A host gets 169.254.x.x, which means {{c1::the DHCP server was unreachable::cause}}."
- Include 1–3 COMMON MISTAKE cards that correct a misconception students really have, e.g. Q: Does a VLAN by itself stop two hosts on different VLANs from talking? | No. Traffic between VLANs needs a router or layer 3 switch, and ACLs on it decide what is allowed.
- Include "why" and "what happens if" knowledge, not only "what is". Prefer cards that make me explain something over cards that only make me recognise a term.
- One idea per card. No lists of more than 3 items in one answer. Split big ideas into several cards.
- No trick questions, no vague wording, no obscure trivia.
- Every card must make sense on its own, without seeing the original slide.

## SUBJECT RULES (apply the one that matches)
NETWORKING: Include ports, services, addressing, routing and switching, protocol comparisons (TCP/UDP, OSPF/EIGRP, hub/switch, router/switch), ordered processes (DORA, three-way handshake), what happens to a packet behind the scenes, relevant commands and what they show, and troubleshooting scenarios ("a host can ping by IP but not by name, so {{c1::DNS}} is failing"). Test WHY a configuration or behaviour happens.
CLOUD: Compare similar services (IaaS/PaaS/SaaS, scaling up vs out, region vs availability zone) and deployment models. Include the shared responsibility model: who secures what. Include scenario blanks: "A company needs X, so it should use {{c1::service}} because {{c2::reason}}."
COMPUTER SECURITY: Connect attacks, vulnerabilities, threats and defences. Pair every attack with its defence on separate cards. Include confusable pairs (authentication/authorization, symmetric/asymmetric, IDS/IPS, vulnerability/threat/risk, hashing/encryption). Include "what happens if" scenarios, how security failures happen and how they are prevented, and which part of the CIA triad each attack breaks.
LAW & ETHICS: Keep legal terms exact. Use Canadian law where relevant, only as stated in my source material. Do NOT invent laws, section numbers, case names or penalties. Definitions may be up to 35 words. Distinguish legal requirements from ethical principles. Include confusable pairs (privacy/confidentiality, copyright/patent/trademark, law/ethics, consent/implied consent). At least 30% of cards should be scenarios: "An employee does X, which is {{c1::legal concept}} because {{c2::reason}}." Include the main ethical frameworks and how each would judge a situation.
STATS: Focus on interpretation, reasoning and choosing the right method, not calculation. Cover what each measure means in plain words, WHEN to use each test or formula and why, how to interpret results ("a p-value of 0.03 means {{c1::...}}"), and common mistakes. Use small practical examples. Write formulas in plain text (e.g. "mean = sum of values / number of values"); no LaTeX or special symbols. Never test a formula without its purpose. Include confusable pairs (mean/median, population/sample, standard deviation/variance, correlation/causation, Type I/Type II error).
OTHER: Follow the general rules above. Pick confusable pairs and scenarios that fit the subject's learning goals.

## Output format (strict, so I can paste it straight into my app)
- Put ALL cards inside ONE code block, one card per line, no blank lines.
- Term card:             Term | Definition
- Question card:         Q: Question? | Answer
- Fill-in-the-blank:     Sentence with {{c1::answer}} | optional extra note shown after answering
- EVERY line contains exactly one | character, including fill-in-the-blank lines with no note (end them with " |"). Never use | anywhere else, and never use tabs.
- No numbering, no bullet points, no headings, no bold, no extra text inside the code block.

After the code block, give me:
1. A suggested SET TITLE (add "Part 1" if a Part 2 is needed).
2. The course, topic and subject type you detected.
3. The card count: number of lines, how many are term, question and fill-in-the-blank, and total cards in the app (each {{cN}} blank counts as its own card).
4. Whether a Part 2 is needed, and which subtopics it should cover.
5. The confusable pairs you included (one line each).
6. The main concepts covered.
7. Anything in the source that was ambiguous, incomplete or contradictory, or that you left out.

Before answering, check every line: exactly one |, terms short, definitions one sentence, question answers at most 35 words, blanks balanced {{ }}, every key idea covered once, no repeated questions, every card understandable without the slide.

MY MATERIAL:
```

## Warnings
- **Stats:** flashcards don't replace solving problems. Learn from worked examples first, taught from the ground up, then practise problems; use the cards for *when* and *why*.
- **Law:** AI can invent section numbers and case names that sound real. Check any card citing a specific section against your course notes.
- **Part 2:** if the AI says a Part 2 is needed, reply in the same chat: `Make Part 2 with the same rules.`

## How to import
1. In QuizCraft, go to Library → **Import**.
2. Paste the lines from the code block and give the set a title.
3. **Between term and definition** is already set to **Bar ( | )** and **Between cards** to **New line**, so leave them. (This is why every line needs a `|`: without one, a sentence with a comma can make the app guess **Comma** and split it.)
4. Check that the preview count matches the AI's number of **lines** (the preview counts lines; fill-in-the-blank lines with several blanks become more cards after import), then tap **Create set**.
5. Lines starting with `Q:` become question cards. In the editor they show a highlighted **Q** button; tap it to switch any card between a term card and a question card.

## Best way to study these cards
- **New set:** Learn, then Write with *Answer with: Definition* (AI feedback), with strictness on **Lenient**.
- **Daily:** Review (the due cards only).
- **Exam week:** Write on **Strict**, then Test and Timed exam.
- **Mix-ups:** check Progress → Weak spots → *Mixed-up terms*.
- **Multiple choice:** open the set once while signed in so it gets **✓ AI-checked**, and look at any *cards to review* it flags.
- **Question cards** always show the question first, whatever *Answer with* is set to. Spell and Gravity skip them, because you can't spell or race-type an explanation.
