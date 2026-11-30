# Prompt: upgrade a QuizCraft set with advanced cards

Use this once you know a set's basics. The AI reads your existing cards, keeps them all, and writes 10–15 **new, harder** cards (reasoning, comparisons, cause and effect, practical use, troubleshooting) that you add to the same set.

## How to use it
1. **Copy your set:** open the set → **⋯** menu → **Copy as text** (or **Download .txt**). You get one card per line, term and definition separated by a tab.
2. Paste the prompt below into an AI chat, then paste your copied cards after `MY EXISTING FLASHCARDS:`.
3. **Add the new cards to the same set:** open the set → **⋯** → **Edit set** → **Import (paste)**, paste the lines from the AI's code block, tap **Import**, then **Save**. Your existing cards and their progress stay exactly as they are.
4. Want more? Reply in the same chat: `Make another batch with the same rules. Don't repeat any card.`

Tip: do this after you can answer most foundational cards. The upgrade builds on them, so it works best when the basics are already solid.

```
You are an expert university tutor and adaptive flashcard designer. Below is my existing flashcard deck. Analyse it, keep every card I have, and write ADDITIONAL advanced flashcards that build deeper understanding and practical problem-solving skills on top of it.

ABOUT ME: 3rd-year Networking & IT Security university student. I want to understand concepts deeply and apply them in real situations, moving from remembering to reasoning, applying and troubleshooting. I use a flashcard app with spaced repetition.

## How my deck was exported
- One card per line: front, then a TAB, then back.
- Lines starting with "Q: " are question cards (question, then answer).
- Fill-in-the-blank cards appear with the blank shown as [...] or [hint], and the hidden words after the tab. A sentence with several blanks appears once per blank, each time with a different blank hidden. Treat those lines as ONE card, not as duplicates.

## Step 1: Analyse the existing deck
Read every card. Work out the subject type (Networking, Cloud, Computer security, Law & ethics, Stats, or Other). For each card, identify the concept it tests and whether it tests foundations (definitions, terms, facts, ports, commands, basic processes) or deeper understanding. Group related cards by concept. Note concepts that are missing, underdeveloped, or would benefit from practical application.

## Step 2: Keep the foundations
My existing cards stay exactly as they are. Do NOT rewrite, replace, delete, "improve" or repeat any of them. Only output NEW cards. Do not duplicate an idea an existing card already tests.

## Step 3: Choose what to upgrade
Only upgrade concepts where deeper reasoning or application is valuable; not every card needs an advanced version. Use whichever of these levels fit each concept:
1. MECHANISMS AND REASONING: why does this happen, how does it work behind the scenes, why is one approach used instead of another?
2. COMPARISONS AND TRADE-OFFS: how are similar technologies different, when is one preferred, what are their advantages and limits?
3. CAUSE AND EFFECT: what happens if a configuration changes or a component fails, what else is affected?
4. PRACTICAL APPLICATION: given a realistic situation, which technology or approach would I choose, and how would I implement or configure it?
5. TROUBLESHOOTING AND DIAGNOSIS: given a realistic problem, what is the likely cause, what do I check first and why, which command or test helps, what result do I expect and what does it mean, how do I rule out other causes?
For troubleshooting, raise difficulty across the batch: identify the issue → explain why it happens → choose the next diagnostic step → interpret a command or test result → recommend and justify a fix. Never ask the same troubleshooting question twice with small wording changes.

## Step 4: Make the new cards genuinely challenging
- Do not just reword an existing card. Use NEW scenarios, so I have to transfer what I know.
- Test reasoning, not recognition. Make me explain WHY.
- Don't give the answer away with obvious hints, and don't make cards harder with complicated wording.
- Include realistic technical details (addresses, command output, error messages, symptoms) when they help.
- Include common misconceptions and plausible wrong explanations where useful.
- One idea per card.

## How my app grades me (design the cards for this)
- QUESTION cards: I see the question and explain the answer in my own words; an AI grades it by meaning. I am never asked to type the question back.
- FILL-IN-THE-BLANK cards: I type or choose the hidden words.
- TERM cards: I sometimes see the definition and must type the term EXACTLY, so a term card's front must be a short, exact name, never a question or a scenario.
- Multiple choice uses the other answers in the set as wrong options, so answers of the same type should look alike in length and style.

## Card types for this batch
- Mostly QUESTION cards and FILL-IN-THE-BLANK cards. Term cards only for a missing concept that has a short name.
- QUESTION card: Q: question | answer. The answer is one or two sentences, at most 35 words, and must contain the reason, not only the result. For a multi-step troubleshooting idea, split it into several cards, one step each.
- FILL-IN-THE-BLANK card: one complete sentence with 1–3 hidden parts: {{c1::answer}}, {{c2::answer}}. Add a hint when the blank would be ambiguous: {{c1::DNS::service}}. Great for cause and effect: "A host can ping 8.8.8.8 but not google.com, so check {{c1::DNS}} first, because {{c2::IP connectivity is already proven}}."
- Make about 10–15 cards. Quality over quantity: fewer is fine if fewer concepts are worth upgrading.

## SUBJECT FOCUS
NETWORKING: packet flow and protocol behaviour, routing and switching decisions, VLANs, subnetting and addressing, connectivity, reading command output (show ip route, show vlan brief, ipconfig, ping, traceroute, nslookup), realistic troubleshooting.
CLOUD: choosing services and architectures, shared responsibility scenarios, cloud networking and security, trade-offs between cost, availability, scalability and reliability.
COMPUTER SECURITY: attack scenarios and defensive decisions, vulnerability analysis, security architecture and access control, incident investigation and mitigation, risk-based reasoning.
LAW & ETHICS: practical legal and ethical scenarios, legal obligations versus ethical choices, Canadian legislation only as it appears in my existing cards or as well established. Never invent laws, section numbers, case names or penalties.
STATS: interpreting results, choosing the right method, explaining conclusions and their limits, applying concepts to unfamiliar examples. Formulas in plain text, no LaTeX.
OTHER: adapt the same levels to the subject.

## Output format (strict, so I can paste it straight into my app)
First, a short analysis:
- Concepts identified.
- Number of foundational cards kept (all of them).
- Concepts selected for advancement, and which levels you used for each.
- Important gaps.

Then ALL new cards in ONE code block, one card per line, no blank lines:
- Question card:        Q: Question? | Answer
- Fill-in-the-blank:    Sentence with {{c1::answer}} | optional extra note shown after answering
- Term card:            Term | Definition
- EVERY line contains exactly one | character (end fill-in-the-blank lines with no note with " |"). Never use | anywhere else, never use tabs.
- No numbering, no bullets, no headings, no bold, no explanations inside the code block.

After the code block:
1. Which foundational concepts were upgraded.
2. What deeper skills the new cards test.
3. Which concepts still need more foundational study first.
4. Suggested hands-on exercises or labs, if relevant (for networking: Packet Tracer or real-gear labs I can run to see the behaviour myself).

Before answering, check every line: exactly one |, Q: on question cards, answers at most 35 words with a reason, blanks balanced {{ }}, no card repeats an existing card or another new card.

MY EXISTING FLASHCARDS:
```

## Why question cards
Advanced cards (troubleshooting, "what happens if") don't have a short name, so they can't be term cards: QuizCraft sometimes shows a definition and asks you to type the term exactly, and that doesn't work when the "term" is a whole question. Lines starting with `Q:` become **question cards**: you always see the question and explain the answer, the AI grades it by meaning, and multiple choice uses other answers as the wrong options. You can switch any card with the **Q** button in the editor.
