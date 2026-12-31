# Changes

One line per pull request, newest first, so any chat can see what other chats changed.
Format: `- YYYY-MM-DD #PR — what changed, in plain words`. Add your line in the same PR.

- 2026-12-31 #34 — Keep Supabase awake: reads the QuizCraft, Flip and Open String tables 4 times a day (once every 3 days was too little, so the project got paused in late December)
- 2026-12-10 #33 — Removed the bat button and its menu on phones (the menu only repeated the tab bar); phone top bar 12 px shorter; the sidebar keeps the logo
- 2026-12-10 #32 — The bat button (top-left on phones) opens a slide-in menu: Home/Library/Progress/Profile, recent sets, New set (it used to just link to Home, so it did nothing on Home)
- 2026-12-10 #31 — Home proportions: no duplicate due bubble on Start training, compact Daily goal, week chart 96→56 px (Goal line only with answers), 28 px section gaps; rows show just the term count; Continue learning says just "Resume"
- 2026-12-10 #30 — Library: progress ring instead of the stack icon, titles on up to two lines, only the term count on the right; calm grey folder headings, 'Show only' removed (folder chips do it)
- 2026-12-10 #29 — Three looks only: Night, Match my device (Night or its new Light colours), Midnight city (Night + animated city); Charcoal/Dark move to Night, Light to Match my device. app.css cleaned to one design (old themes and 310 never-winning lines gone, Night checked identical on 8 screen sizes); old app kept in archive/v7
- 2026-12-10 #28 — Fix: signing in no longer switches the look back to Charcoal (old cloud settings said theme: charcoal; they now move to Night once)
- 2026-12-10 #27 — Night look is the new default: #191919 background, light pill buttons, icon-only phone tab bar with a grey pill, 22 px titles, serif greeting, Hanken Grotesk + Source Serif 4 fonts (in fonts/); Charcoal & gold still in Profile → Theme
- 2026-12-04 #26 — Simpler screens: set page is a progress line + one study button + "Other ways to study"; Learn shows one progress line; no theme button in the top bar, headphones only while studying; daily goal says each number once; Library has New set + ⋯ (Select, Import); Profile basics on top, the rest under Advanced
- 2026-12-02 #25 — CSS clean-up: removed 95 unused style rules (~450 lines); new css_unused test stops leftovers building up; no visual change (checked with 120 before/after screenshots)
- 2026-12-02 #24 — Edit set: one ⋯ per card (Move up/down, Question card, Image, Delete) instead of five tiny icons; question cards show a badge
- 2026-12-02 #23 — Home and Progress say each number once: Daily goal shows what's left plus the weekly goal, This week has an empty state, Progress drops the duplicate goal rings
- 2026-12-02 #22 — Library: a folder shows one header card (name, counts, Start training, ⋯ with Active course toggle, Add sets, Rename, Delete); set rows drop "0%" for "in progress"
- 2026-12-02 #21 — Study focus mode on phones: while studying, the top bar and tab bar hide so the card gets the screen; options and study sounds are in the study bar's ⋯
- 2026-12-02 #20 — Study words: the Games tab is now Drills, and Match/Gravity say Start, Go again, Round over and Your best instead of play/game words
- 2026-12-02 #19 — Phone fixes: AI strictness no longer sticks out of its card, Start training line shortened ("10 to review · 20 new"); smoke test now fails if anything sticks out past a phone screen
- 2026-12-02 #18 — Labelled PRs now merge themselves: a sweep every 10 minutes tests and merges them (PRs from Claude never started the Tests workflow); flaky ai_tutor test fixed
- 2026-12-02 #17 — Updates show up on the next open: the offline helper always checks GitHub for new code instead of reusing the browser's copy for up to 10 minutes
- 2026-12-02 #16 — Library on phones: folder chips are one row you swipe sideways (fades at the edges, open folder scrolled into view) instead of stacking into rows; the folder studied or edited most recently comes first
- 2026-12-02 #15 — Folders no longer disappear on other devices after sync (a newer device used to upload an empty folder list); deleted folders stay deleted; sets whose folder was lost get a "Recovered folder"
- 2026-12-01 #14 — Folders get Start training: that folder's due cards, then its new cards (same daily limit and schedule as Home's Start training); replaces the folder's Review due button
- 2026-11-30 #13 — Restructured: index.html split into css/app.css and 17 files in js/, one statement per line (Prettier), CSS layers joined into one file, feature switches in js/features.js; looks and works exactly the same
- 2026-11-30 #12 — Removed XP, ranks, achievements, celebrations, daily quotes/reflection prompts, Learning Insight, the first-visit tour, Spell mode and read-aloud; daily/weekly goals kept; all Midnight backgrounds unlocked
- 2026-11-30 #11 — Changelog, bug report template, and CLAUDE.md rules for keeping notes up to date and checking Supabase logs
- 2026-11-30 #10 — Debugging tools: error log, version and "Copy debug info" in Profile → Help
- 2026-11-30 #9 — Tests run on every PR on GitHub; PRs labelled `automerge` merge themselves when all tests pass
- 2026-11-30 #8 — Faster tests: smoke test (~5 s), run_tests.py (all tests in one command), pressure test ~6 min → ~2 min
- 2026-11-30 #7 — CLAUDE.md: notes for Claude (permissions, layout, Supabase deploy, design rules, tests)
- 2026-11-30 #6 — Study system: one Start training session, answer style per set (Flip / Typed exact), multiple choice counts as Hard
- 2026-11-30 #5 — AI wrong options never repeat a word that's already visible on the card
- 2026-11-30 #4 — Removed Anki deck import
- 2026-11-30 #3 — Question cards go to the AI check as questions (no longer flagged for being questions)
- 2026-11-30 #2 — Library: select and delete one or many sets
- 2026-11-30 #1 — Question cards, and the flashcard upgrade prompt
