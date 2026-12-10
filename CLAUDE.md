# CLAUDE.md — QuizCraft

Notes for Claude. Read this before changing anything in this repo.

## Who this is for

QuizCraft is Ijaz's own flashcard app (a Quizlet alternative). He owns this repo.

- Call him Ijaz. Write in plain, simple English and explain what changed and why in a few lines. He is learning to code, so no jargon without a short explanation.
- He wants changes done, not plans. Don't ask "should I?" for normal work.

## Permissions (given by Ijaz)

You have Ijaz's permission to do all of this **without asking first**:

- Edit any file, commit, push branches and open pull requests.
- Deploy the `grade` Edge Function to Supabase after its PR is merged (see below).

**Merging:** don't merge PRs yourself (Claude's safety checks block it). Instead, add the `automerge` label to every PR you open:
`gh api repos/1jazu11ahM/studydeck/issues/<n>/labels -f "labels[]=automerge"`.
The **Tests** GitHub Action (`.github/workflows/tests.yml`) runs every test on the PR and merges it by itself only if all of them pass. PRs opened or labelled from Claude's token don't start that workflow, so **`automerge-sweep.yml`** checks every 10 minutes for labelled PRs, tests the oldest one and merges it (a failed commit is skipped until you push again). You can also start it at once: `gh workflow run automerge-sweep.yml --repo 1jazu11ahM/studydeck`. After a merge it rebuilds the website (and the iPhone app if `ios/` changed). If tests fail, the PR stays open: fix it and push again. Ijaz can remove the label to hold a PR, or merge by hand. Always end with the PR link.

Still ask first before you:

- Force-push, rewrite history on `main`, or delete branches other than your own.
- Change the Supabase database (tables, migrations, SQL that writes data), sign-in settings, or secrets.
- Delete user data, or remove a feature Ijaz didn't ask to remove.
- Change anything outside this repo and the `grade` function.

## How to make a change

0. Read the top of `CHANGES.md` to see what other chats changed recently.
1. Start from the newest `main`: `git fetch --depth=20 origin main && git checkout -B <short-branch-name> origin/main`.
2. Make the change. Keep each pull request about one thing.
3. Run only the tests for the parts you touched (table below). Fix what you broke.
4. **Keep the notes current, in the same PR:**
   - Add one line at the top of `CHANGES.md` (`- YYYY-MM-DD #PR — what changed`; open the PR first to get its number, then push the line).
   - If you moved or renamed files, added/removed a page, study mode, test or workflow, or changed how something works, update this `CLAUDE.md` (and `README.md` for user-facing features, `PAGES`/`SET_PAGES` in `tests/smoke.py` for pages).
5. Commit, push the branch, and open a PR with the GitHub REST API (`gh api repos/1jazu11ahM/studydeck/pulls ...`; GraphQL/`gh pr create` is blocked in Claude sessions).
6. Add the `automerge` label (above), then tell Ijaz in a few lines: what changed, and the PR link.
7. If `supabase/functions/grade/index.ts` changed: wait until the PR is merged (`gh api repos/1jazu11ahM/studydeck/pulls/<n> --jq .merged`; tests take ~2 min), then deploy it (next section). Deploying before the merge would put untested code live.

GitHub Pages updates the live site a minute or two after the merge. The iPhone app loads the live site, so it updates too.

## Supabase (AI backend)

- Project ref: `qwhdrdbryslzpjoewvli`. One Edge Function: `grade` (AI grading, explanations, AI-written wrong options and card checks). Modes: `grade`, `explain`, `distract`.
- Source of truth: `supabase/functions/grade/index.ts`. The live function must always match `main`.
- **Deploy** with the Supabase connector's `deploy_edge_function`: name `grade`, entrypoint `index.ts`, the file's full contents, and **`verify_jwt: false`** (the function checks the signed-in user itself; turning this on breaks it).
- If the Supabase connector isn't available in the session, send Ijaz the full file. He pastes it into Supabase → Edge Functions → grade → Code and clicks Deploy.
- Secrets live in Supabase (`ANTHROPIC_API_KEY`, `ALLOWED_EMAILS`, `DAILY_LIMIT`, optional `ANTHROPIC_MODEL`, `DISTRACT_MODEL`). Never print, change or put them in code.
- The website's `SB_URL` and publishable key in `js/sync.js` are public by design. That's fine.

## Where things are

- **No build step.** `index.html` is a short HTML shell that loads `css/app.css` and the files in `js/` with plain `<script src>` tags, **in order** (shared global scope, `'use strict'` at the top of each file). Code that runs at startup can only use names from its own file or earlier files; functions called later (on clicks, timers, routes) can live anywhere. `tests/smoke.py` fails if anything breaks at startup.
- `js/` — one file per area, in load order:
  | File | What's in it |
  |---|---|
  | `features.js` | **Feature switches** (`FEATURES`): set one to `false` to hide a study mode or extra. `featureOn(x)`, `routeOn(route)`, and `data-feature="x"` on any element |
  | `core.js` | error log, helpers (`$`, `esc`, `ymd`, …), storage (`DB`, `save`), media store |
  | `core.js` (training) | `trainSet(fid)`, `newPool(fid)`, `isTraining(s)`: Start training on Home (`#/train`) and on a folder (`#/train/<folder id>`, virtual set id `ftrain-<id>`) |
| `learning.js` | FSRS scheduling, daily/weekly goals, set progress and streaks, grading answers (`record`) |
  | `ui.js` | toasts, modals, icons, bulk import, AI check (harder multiple choice), share links |
  | `router.js` | `route()`, page depth/nav, `STUDY_MODES`, `notFound()` |
  | `home-library-progress.js` | Home dashboard, Library, Progress |
  | `sets.js` | folder page, set page ("Other ways to study" list, ⋯ menu), editor |
  | `study-flashcards.js` | study shell, Flashcards and Review |
  | `ai-feedback.js` | shared question renderer, AI feedback on typed answers, Explain more |
  | `modes.js` | Learn, Write, Test, Match, Gravity |
  | `backgrounds.js` | Midnight backgrounds picker |
  | `study-sounds.js` | study sounds (headphones button) |
  | `timed-exam.js` | Timed exam (`#/sim`) and exam plan |
  | `weak-spots.js` | Weak spots report (`#/detective`) |
  | `import-share.js` | Import page, shared-set preview |
  | `settings.js` | Profile page |
  | `sync.js` | Supabase sign-in and cloud sync (`SB_URL` is here) |
  | `boot.js` | Midnight skyline, theme, startup (`route()` is called last) |
- `css/app.css` — all styles, **one design: Night** (cleaned up Dec 10, 2026: old themes and every style line that never won were removed; checked element-by-element against the old file on 8 screen sizes). Sections, top to bottom: Basics → Layout → Details → Phone feel → Home/Library/Progress → Tablet and desktop → **Night** (colours as named settings `--bg`, `--card`, `--text`, … and the final look) → **Light** (only swaps those settings) → **Midnight city** (the background). Later rules win over earlier ones, so add new styles at the end or next to the rule you're changing. `:root .x` is just `.x` with a bit more priority (it replaced the old theme names so nothing changed rank). Use the colour settings instead of typing colours, or Light mode won't follow. When you remove a feature, delete its CSS too (`tests/css_unused.py` checks).
- Formatting: Prettier (`.prettierrc.json`). After editing, run `npx -y prettier@3 --write "js/*.js" css/app.css`.
- `sw.js` — offline support. The page and `css/`/`js/` files are network-first, so updates show up right away. **When you add, rename or remove a file in `css/` or `js/`, add it to `SHELL` and bump `CACHE`** (`smoke.py` fails if `SHELL` is missing a file).
- `supabase/functions/grade/index.ts` — the AI backend (above).
- `.github/workflows/` — `tests.yml` (tests + automerge on PRs), `automerge-sweep.yml` (every 10 min: tests and merges labelled PRs that tests.yml didn't pick up), `build-ios.yml` (iPhone app), `keep-supabase-awake.yml`.
- `ios/` — small SwiftUI wrapper that loads the live site. Changing anything under `ios/` triggers the **Build iPhone app** GitHub Action.
- `archive/` — old design versions kept so Ijaz can go back (`v7` = the app just before the Dec 10 cleanup, with Charcoal & gold, Dark and old Light; self-contained, fonts from `../../fonts/`). **Don't edit or delete.**
- `docs/` — AI prompts for making cards. `sounds/`, `icons/`, `fonts/` — assets.
- `README.md` — user-facing feature list. Update it when you add or remove a feature.
- `CHANGES.md` — one line per PR, newest first.
- `docs/bug-report.md`, `.github/ISSUE_TEMPLATE/bug.yml` — bug report template (chat) and form (GitHub).

## Design rules (from Ijaz)

- Apple-like, minimalist, with a subtle Batman feel. **Default look is Night** (Dec 10, 2026): `#191919` background, `#1f1f1f` cards with 24 px corners, light `#efefef` pill for the main action, grey `#2a2a2a` pills, clay `#cb7c5e` accent, 22 px bold page titles, 16 px rows with an icon and the detail on the right, serif greeting, icon-only phone tab bar with a grey pill behind the open tab. Sizes were measured from screenshots of a dark chat app Ijaz likes. **Only three looks** (Profile → Theme, Dec 10, 2026): `night`; `system` = Night, or its Light colours while the device is in light mode (`data-theme="light"`, main button turns dark); `midnight` = Night with the animated city behind it (`data-scene`). See `applyTheme()` in `js/boot.js`. Older saved choices move over once with `fixTheme()` in `js/core.js` (also run by `sync.js` on cloud settings): Charcoal & gold, Dark → Night; Light → Match my device. The old themes live on in `archive/v7/`.
- Fonts (Night): Hanken Grotesk (sans) and Source Serif 4 (serif), free (SIL Open Font License), stored in `fonts/` so they work offline (listed in `sw.js` `SHELL`).
- Study vocabulary, not gaming words ("I'm here to study, not to play games").
- Removed on purpose (Nov 30, 2026), don't bring back: XP, ranks, achievements, celebrations (confetti/bats, pop-up banners), daily quotes and reflection prompts, Learning Insight, the first-visit tour, Spell mode, read-aloud. Daily/weekly goals stay; every Midnight background is unlocked.
- Study sounds are off by default (an option, no prompt). Standard fonts on study screens.
- Simple and uncluttered (Dec 4, 2026): one obvious next step per screen, everything else one tap away under ⋯ or a fold-away row. Set page = progress line + one study button + "Other ways to study"; Learn shows one progress line; no theme button in the top bar (theme is in Profile); no logo or menu button on phones (removed Dec 10, 2026: it only repeated the tab bar), the phone top bar only shows the page name on scroll and study sounds while studying; headphones only while studying; Library = New set + ⋯ (Select, Import); Profile basics on top, the rest under **Advanced** (`#adv`, tests click `#adv summary`). Don't add new buttons to top bars or new always-visible sections without asking.
- Website and iPhone app stay in step.

## Tests

Browser tests with Python + Playwright (Chrome at `/usr/bin/google-chrome`). The AI is stubbed, so tests never call the real AI.

- **After every change:** `python3 tests/smoke.py` (about 5 s). It opens every page and study mode on a phone and a desktop and fails on any JavaScript error (including at startup), blank page, "We couldn't find that" page, entry in the app's error log, or file missing from `sw.js`. If you add or remove a page or study mode, update `PAGES` / `SET_PAGES` in it.
- **Before opening a PR:** run the tests for what you touched, e.g. `python3 tests/run_tests.py smoke mc_options`.
- **Everything:** `python3 tests/run_tests.py` runs all tests (one per CPU core at a time, slowest first) and prints one PASS/FAIL table, with the last lines of any failing test. Each test has a 300 s limit (`TIME_LIMIT`), so nothing can hang forever. About 2.5 minutes on 2 cores.

| Test | Covers |
|---|---|
| `smoke.py` | every page and study mode opens without errors; Light and Midnight city switch on |
| `debug_info.py` | error log, version, Copy debug info |
| `folder_training.py` | Start training on a folder: only that folder's cards, shared daily limit and schedule, Learn more, back to folder |
| `folder_sync.py` | folders survive cloud sync between devices (fake Supabase): no overwriting with an empty list, deletions stay, Recovered folder; old cloud settings naming a removed look move to Night / Match my device |
| `css_unused.py` | no style rules left for classes/ids nothing uses (delete the rule when you remove a feature) |
| `features.py` | every feature switch in `js/features.js` hides and restores its pages, buttons and links |
| `ai_feedback.py` | AI feedback on typed answers |
| `ai_tutor.py` | try again, explain more, mix-ups, mistake memory, strictness |
| `library_delete.py` | selecting and deleting sets in the library |
| `mc_options.py` | harder multiple choice, AI wrong options, "cards to review" |
| `question_cards.py` | question cards in every mode, editor, export/share |
| `study_sounds.py` | study sounds |
| `study_system.py` | Start training, answer style per set (Flip / Typed exact), multiple choice counted as Hard, folder header (Start training, Active course in ⋯) |
| `pressure_learning.py` | every study mode on phone + desktop, scheduling, goals (the slow one, ~2 min) |

## Debugging

- **When Ijaz reports a bug, ask for his debug info first** (Profile → Help → Debug info → Copy). It has the app version, device, current page and the last 30 errors the app recorded on his device, including failed AI calls. In code: `logError(kind,msg,extra)`, `errorLog()`, `debugInfo()` (top of `js/core.js`).
- **Bugs in AI features** (grading, explain, insights, AI wrong options): check the `grade` function's logs first with the Supabase connector (`query_logs`, project `qwhdrdbryslzpjoewvli`), and compare the live function with the repo (`get_edge_function`). The function prints `anthropic <status> <body>` when the AI call fails.
- Ijaz can describe bugs with `docs/bug-report.md` (in chat) or the **Bug report** issue form on GitHub. Fix the cause, then add a test that would have caught it.
- "Version" is when the live `index.html` was last updated (from GitHub Pages), so you can tell whether his device has a fix yet.

Test hooks in the app (only tests set these): `window.QC_TEST_SPEED` makes Gravity asteroids fall faster.
