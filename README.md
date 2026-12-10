# QuizCraft

A free flashcard and study app, a Quizlet alternative, built with plain HTML, CSS and JavaScript (no build step): `index.html`, `css/app.css` and the files in `js/`. It runs in any browser, works offline, and can sync across devices with a free account. There's also an iPhone app.

**Live:** https://1jazu11ahm.github.io/studydeck/

## How it's organised

Four pages. On computers and tablets there's a slim sidebar on the left (labels on wide screens, icons only on narrower ones), with study sounds at the bottom while you study. On phones there's a compact bar at the top and a tab bar at the bottom; while you study, both hide (focus mode) and the study bar's ⋯ holds the options and study sounds.

- **Home (dashboard):** two columns on wide screens, one on phones.
  - **Main:** the date and a greeting; one **Start training** button that picks what to study next (due reviews first, then the set you're learning) and shows how many cards are due; **This week** (days studied, correct answers, streak, and a 7-day chart where hovering or focusing a day shows its numbers); **Continue learning**, your recent sets with their mastery percentage. The set you studied last reopens the mode you were in.
  - **Side:** **Daily goal**: a ring with today's correct answers out of 25, and one line with what's left and the weekly goal.
- **Menu (phone):** tap the bat button in the top-left corner for your pages, your recent sets and New set.
- **Library:** all sets and folders (each set shows a small progress ring and its size; tap a folder chip to open the folder), search across every term, a **New set** button, and a ⋯ menu with **Select sets** (to delete several) and **Import**. Each folder (course) has **Start training** for just that folder's due and new cards (it shares the daily new-card limit), and an **Active course** switch for where Home's Start training takes new cards from.
- **Progress:** a mastery donut, daily and weekly goal rings, an activity grid, and anything that needs attention.
- **Profile:** the basics on top (name, theme, study sounds, AI feedback, new cards per day, backup and restore). Everything else (AI strictness, memory target, highlighting, haptics, version, debug info, backgrounds, keyboard shortcuts) is folded under **Advanced**.
- **Set page:** the title, one progress line (mastered out of total), one big study button, and **Other ways to study**, which opens the full list of study modes. Then the terms.

## Study modes

| Mode | What it does |
|---|---|
| Flashcards | Flip, shuffle and autoplay. Swipe on phones. Training mode lets you rate each card Again, Hard, Good or Easy, and each button shows when you'll see the card next. |
| Learn | Adaptive rounds: multiple choice first, then typing, until you get every card right twice. |
| Review | Spaced repetition: only the cards that are due. |
| Write | Type the answers. Small typos in long answers are forgiven. Answers under 6 letters must be exact. |
| Test | True/false, multiple choice, matching and written questions, with a score. |
| Timed exam | Beat the clock, no hints. |
| Match | Pair terms and definitions against the clock. |
| Gravity | Type the answer before the asteroid lands. |

**How scheduling works:** QuizCraft uses **FSRS**, the same scheduler modern Anki uses. For every card it tracks how strong the memory is (stability) and how hard the card is for you (difficulty), then schedules the next review for the day you'd have about a 90% chance of still remembering it. Getting a card right on time spreads reviews out (roughly 3, 11, 35, 100 and 270 days). Missing one brings it back the same day. You can change the 90% target in Profile → Memory target: higher means more reviews and less forgetting. The set page shows how many cards are mastered.

## AI feedback on typed answers

When you write a definition in your own words (Write or Learn, *Answer with: Definition*) and it doesn't match the card exactly, QuizCraft can ask Claude to check the **meaning**. You get a verdict (correct, partly right or wrong) with a score, what you got right, what was missing, and a full model answer. Correct counts as Good, partly right as Hard and wrong as Again. **I disagree** overrules the AI.

- It only runs when you're signed in, and it can be switched off in Profile → AI feedback on typed answers.
- The Claude key never touches the website. It lives in a Supabase Edge Function ([`supabase/functions/grade`](supabase/functions/grade/index.ts)) as the secret `ANTHROPIC_API_KEY`. The function checks that you're signed in, optionally only allows the emails in `ALLOWED_EMAILS`, and limits use to `DAILY_LIMIT` checks a day (200 by default).
- **Try again:** after a wrong or partly right answer, rewrite it from memory with the answer hidden. It's practice only and doesn't change the schedule.
- **Explain more:** a plain explanation, an everyday analogy, an example, why it matters and a memory trick. It's saved on the card, so it's free the next time.
- **Mix-ups:** if your answer describes another card in the set, it says which one, and the pair shows up under *Mixed-up terms* in Weak spots.
- **Mistake memory:** the next time you answer that card, you see what you said last time, or "You fixed last time's mistake".
- **Strictness:** Lenient, Normal or Strict (exam standard), in Profile.
- Exact answers and one-word answers are still checked instantly, without the AI.
- If the function isn't set up or can't be reached, the normal check is used.

## Harder multiple choice (AI-checked sets)

Multiple-choice and true/false questions (Learn, Test, Timed exam) use wrong options that look like the right answer, so you can't guess by spotting the odd one out.

- **Without AI:** wrong options are other answers in the set of the same kind: a number for a number, an IP address for an IP address, a short phrase for a short phrase, preferring ones of similar length and topic. When a set doesn't have enough, believable numbers or addresses are made up (for example 4 or 1 next to 2, or 172.31.255.0 next to 172.31.255.255).
- **With AI (signed in, AI switched on):** the first time you open a set, Claude reads every card once and writes 3 wrong options for each, based on real student mistakes (forgetting to subtract 2 hosts, mixing up TCP and UDP, the right idea at the wrong layer). It writes wrong definitions, wrong terms and wrong fill-ins, and checks they are all definitely wrong. They're saved on the card (they sync), so it costs one AI call per set, and after an edit only the changed cards are checked again.
- **Cards to review:** the same check flags cards only when it's sure they are factually wrong, have more than one right answer for the blank, can't be understood, or contain their own term in the definition. They show on the set page with **Edit set** and **Ignore**.
- The check uses a stronger model (`DISTRACT_MODEL`, default `claude-sonnet-5-5`) because it runs once per set; if that model isn't available it falls back to `ANTHROPIC_MODEL`.
- The set page shows **✓ AI-checked** with a **Re-check** link. If the AI can't be reached, the smart options without AI are used.
- This uses the `distract` mode of the same Edge Function, so redeploy `supabase/functions/grade` after updating.

## Card types

- **Basic:** a term and a definition, with an optional picture.
- **Question:** a question and an answer, for "why", "how" and "what happens if" ideas that have no short name. Import a line as `Q: Why does OSPF converge faster than RIP? | Routers flood link-state updates right away…`, or tap the **Q** button on a card in the editor. Every mode shows the question first, whatever *Answer with* is set to, so you're never asked to type a question back; multiple-choice options are other answers in the set. Spell and Gravity skip question cards. Export and share links keep the `Q:` prefix.
- **Fill in the blank (cloze):** write a sentence, select the words to hide and tap **Hide words**, or type Anki's format directly: `The {{c1::aorta}} carries blood from the {{c2::left ventricle::chamber}}.` Each number becomes its own card. The text after a second `::` is a hint shown in the blank.
- **Image with tapes (image occlusion):** add a picture, such as a labelled heart diagram, and draw gold tapes over the labels. Each tape becomes a card: the target tape shows a **?**, and you peel it to check. The other tapes stay on, and you can tap them to peek. Name a tape to also use it in Learn, Write and Test. Pictures are stored on the device in the browser's image storage, so they don't use up the 5 MB text limit, and they sync when you're signed in.

## Features

- **Sets:** terms, definitions, images, stars, folders, duplicate, print, and links between related cards in other sets.
- **Import:** paste text (tab, comma, dash or custom separators), a Quizlet export, or a .txt/.csv file.
- **Make cards with AI:** [`docs/flashcard-prompt.md`](docs/flashcard-prompt.md) is a ready-made prompt that makes an AI chat write cards in QuizCraft's import format (term, question and fill-in-the-blank cards, ordered from foundations to application, with confusable pairs, scenarios and common mistakes). Paste it with your notes and nothing else: the AI detects the subject (networking, cloud, security, law & ethics, stats or other), applies its rules and decides how many cards to make. Once you know a set, [`docs/upgrade-prompt.md`](docs/upgrade-prompt.md) adds 10–15 harder cards on top (reasoning, trade-offs, cause and effect, troubleshooting) without touching your existing cards: copy the set as text, paste it after the prompt, then add the AI's lines with **Import (paste)** in the set editor.
- **Share:** a link that contains the whole set. Export to TXT, CSV or JSON, and back up or restore everything.
- **Exam plan:** set an exam date (in the set's ⋯ menu) to get a daily mastery target.
- **Goals:** a daily goal of 25 correct answers and a weekly goal of 150.
- **Weak spots:** a report across every set, plus a practice session for the cards you keep missing.
- **Keyboard shortcuts** on computers and **haptics** on phones.
- **Study sounds:** real recordings of rain, a fireplace and a café, plus thunder and a soft hum, each with its own slider. Five ready-made mixes (Rainy night, Fireside, Coffee shop, Cozy café, Deep focus), and you can save up to six of your own. They fade in and out, download only when first played (about 2 MB in total) and then work offline. They're off by default; turn them on in Profile → Study sounds, or with the headphones button that shows while you study. Recordings are public domain; see [`sounds/CREDITS.md`](sounds/CREDITS.md).
- **Themes:** Night (default), Match my device (Night, or Night's light version when your phone or computer is in light mode), or Midnight city (Night with the animated city behind it, with several backgrounds to pick from in Profile).

## Getting started

New visitors get one starter set, **How memory works**: 10 study-science terms that also explain how QuizCraft schedules reviews. Charts appear after the first study day. Re-add the starter set from Profile → Help.

## Saving and cloud sync

- **Saved in the browser first.** Every answer is stored on the device instantly, so the app opens fast and works offline.
- **Synced with an account.** Sign in from Profile (Google or email) and your sets, progress, folders, settings and daily study log sync through Supabase's free plan. If the same set is changed on two devices, the newer change wins. Progress such as XP and achievements is merged, never lost.
- **Backups.** Profile → Export saves everything to a .json file.
- Safari on iPhone can clear website storage after about 7 days without a visit, so sign in or use the iPhone app if you study on a phone.

Technical details:

- Database: one `docs` table protected by Row Level Security, so each user can only read and write their own rows.
- `.github/workflows/keep-supabase-awake.yml` pings the database every 3 days, because Supabase pauses free projects after 7 days without activity.
- The publishable key in `index.html` is meant to be public. Never put the **secret / service_role** key in this repo.

## iPhone app

`ios/` holds a small native SwiftUI app that loads the live site, so website updates appear without reinstalling. It adds:

- Google sign-in through Apple's secure sign-in sheet
- Study sounds that play in silent mode
- Haptics through the Taptic Engine
- A launch screen and app icon
- Exports through the share sheet
- An offline screen, pull to refresh, and swipe back

**Install:**

1. Download `QuizCraft.ipa` from the [`ios-latest` release](https://github.com/1jazu11ahM/studydeck/releases/tag/ios-latest).
2. Drag it into Sideloadly on Windows and sign in with your Apple ID.
3. On the iPhone: Settings → General → VPN & Device Management → trust your Apple ID.

With a free Apple ID the app must be re-installed every 7 days; your data stays.

**Builds:** every change under `ios/` runs **Build iPhone app** in GitHub Actions, which publishes a new unsigned `.ipa` to that release. If GitHub's Mac machines are busy, run the workflow by hand from the Actions tab and pick another runner (`macos-15`, `macos-26`).

Without the app, you can still install the website from Safari: Share → **Add to Home Screen**. It opens full screen and works offline.

## Testing

`tests/pressure_learning.py` runs about 115 checks across every study mode, on a simulated phone (taps and swipes) and a desktop (keyboard). It covers:

- Grading, multiple-choice options and FSRS scheduling
- Streaks, goals, the exam plan and the study log
- Odd sets: one card, shared answers, long text, Dari and empty sets
- Double taps and leaving mid-session
- Fonts and keyboard hints

It needs Python, Playwright and Chrome. Run every test at once with `python3 tests/run_tests.py`, or the 5-second check with `python3 tests/smoke.py`.

## Design versions

Every earlier design is kept, and all of them read the same saved data, so you can switch freely. Profile links to the most recent ones.

| Version | Where | What it was |
|---|---|---|
| Current | `/` | Night design (dark, pill buttons, icon-only tab bar), with Light and Midnight city versions |
| v7 | [`archive/v7/`](archive/v7/) | Just before the Dec 2026 cleanup: Night plus the older Charcoal & gold, Dark and indigo Light themes |
| v6 | [`archive/v6/`](archive/v6/) | FSRS scheduling, fill-in-the-blank cards, image tapes, Anki import and AI feedback, with the top navigation bar |
| v5 | [`archive/v5/`](archive/v5/) | Calm layout with charts, standard fonts and touch-friendly study screens (before FSRS and the new card types) |
| v4 | [`archive/v4/`](archive/v4/) | First chart layout (before the font, sound and button changes) |
| v3 | [`archive/v3/`](archive/v3/) | Apple-style pass: system font, swipe-to-rate, bottom sheets, goal ring, installable app |
| v2 | [`archive/v2/`](archive/v2/) | First minimal redesign: Home / Library / Progress / Profile, Charcoal theme |
| v1 | [`archive/v1/`](archive/v1/) | The original Batman-themed design |

To make an older design the main one again, copy its `archive/vN/index.html` over `index.html`. Older versions don't understand fill-in-the-blank or image-tape cards, so those show up blank there.

## Host your own copy on GitHub Pages

1. Create a public repo on GitHub.
2. Upload `index.html`, `manifest.webmanifest`, `sw.js`, `auth-ios.html` and the `css/`, `js/`, `icons/` and `sounds/` folders.
3. Settings → Pages → Source: *Deploy from a branch* → Branch: `main` / root → Save.
4. The site is live at `https://<your-username>.github.io/<repo>/` within a minute or two.

Cloud sync needs your own free Supabase project: in `js/sync.js`, search for `SB_URL` and replace the project URL and publishable key with yours.
