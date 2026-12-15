# Remus · Handover 10 (written 15 Dec 2026 by the Remus · Handover 9 session)

For the next Claude Code session on `septumusrex69/Remus`. Read `CLAUDE.md`, then this file. **You are the Remus ·
Handover 10 session**: say so on every reply and commit (`Remus H10: ...`), and write Handover 11 at the top before
you finish.

## Start here (15 Dec 2026, end of Remus · Handover 9)

**LIVE (Stephan: "Push to main", 15 Dec):** `main` fast-forwarded c36b50d -> 2648a5f, i.e. the H8 Raptor batch
(0043-0051) AND the QS costing below. Production deploy READY. Work from branch `claude/qs-costing`.

**QS COSTING (built this session).** Stephan showed a friend's quantity-surveyor workbook (ContraQS, "House
Grobbelaar", R9.72m) and said "You can build everything in." Four pieces, arithmetic in `src/lib/qsCosting.ts`
(+ `qsCosting.test.ts`):
1. **Rate build-up** on a quote line (line menu -> "Rate build-up"): labour / materials / plant / subcontractor per
   unit; the cost per unit becomes their sum and is locked. The Totals card's internal split now comes from
   `costSplit` (build-up where present, else the line's kind) and shows Plant when there is any.
2. **Preliminaries** (line menu -> "Preliminary"): fixed, per month of the job (quantity = job months from the plan,
   working days / 21.67, locked), or a % of the rest of the quote's cost (cost locked, quantity 1). The editor prices
   with `applyPrelims` and saves that priced list.
3. **Buying in ordering units**: on a material line's "Buy at" row, waste % and "sold in N <unit> <load/bag>"; it
   shows "Buy 21 × load". The shopping list (`shoppingList.ts` buyLabel/buyCount) counts packs; with a pack size the
   store price is taken as one pack's price.
4. **Progress claims**: project page tab "Progress claims" (money people only, `projects/ClaimsTab.tsx`). Each claim
   copies the quote's lines (plus management fee, discount and approved variations) with % done to date; it asks for
   done-to-date less the claim before, less retention, plus VAT; "Make invoice" writes a draft invoice and links it.
   Lines across claims match by section + wording (`claimKey`), because saving a quote gives its lines new ids.

**DATABASE: migration `0052_qs_costing.sql` APPLIED to live 15 Dec (Stephan: "push everything to main").** (Was: Applying it to the live database was blocked in the
session pending Stephan's say-so. It is additive only (9 nullable columns on quote_items, a check constraint, two new
tables with invoices' policies). Until it is applied: the Progress claims tab errors, and saving a quote line that
uses build-up / preliminary / waste / pack fails (lines that use none save as before, since `qsColumns` only sends
fields in use).)

**Also this session:** quote lines made easier to read (where-to-buy and build-up fold to one line; tap to edit in a
labelled panel); Totals card has **Markup (all lines)**: shows the shared markup or "mixed", typing sets every line
(replaced the ghost "Set markup" button and its browser prompt). Defaults stay in Settings -> Quotes & Invoices.

**What the client sees** (Stephan 15 Dec: "a really detailed versus a semi-detailed versus a super simple
quotation"): Totals card -> "The client sees": Every line / Grouped / Totals only (`quotes.client_detail`, in 0052;
existing quotes 'detailed', new ones 'grouped'). Rules in `api/_lib/quoteClientLines.ts`, copied to
`src/lib/quoteClientLines.ts` with a parity test. Grouped = per section one "Materials" line listing the materials
(no item prices) + one "Labour and installation" line (labour + subcontractors); single lines and site costs as they
are. Used by the PDF, the print view and the signing page. The email's section summary was already per section.

**Quote PDF redesigned** (Stephan: "make it look really great ... put the photos in"): `api/_lib/quotePdf.ts`. Logo +
QUOTATION/number/dates; the first quote photo is a full-width cover with the job name on a dark band (no photo: a
stone title block); "Prepared for" / "From" cards; orange-bar section headings; stone band per section with its
total; total on a charcoal band, deposit in orange; other photos in a 2-up grid, all cropped to the same shape;
timeline; banking + acceptance cards; footer on every page. Look at it without a database:
`npx tsx scripts/qa/render-quote-pdf.ts out.pdf grouped photo1.jpg ...`. The in-app print view was not restyled.

**Draft with Claude** (`api/quotes/draft.ts`, `api/_lib/quoteDraft.ts`, `quotes/QuoteDraftModal.tsx`): an empty quote
offers "Ask Claude to draft it" / "Build it myself"; the line-items header has "Draft with Claude". Sonnet 5.5 reads
the quote's photos (first 6, shrunk) + the brief, returns sections/lines with cost before markup; labour fixed
price, never hours/days; lines are added unsaved with the company markup, plus Claude's "check these" points.
With lines already on the quote the same dialog is "Change with Claude": a dictate button, an instruction ("add a
towel rail"), Claude returns the whole quote after the change; unchanged lines keep markup/buy-at/build-up, site-cost
lines are left alone. PDF and print view hide the company VAT number when Settings says not VAT registered.
Cost rows go to ai_usage as feature find_prices with note "quote draft ..." (the feature check allows only two
values; add 'quote_draft' in a later approved migration). Not run against real Claude in the session.

**Project picker** (`components/ProjectSelect.tsx`, Stephan: "only the current projects that are running"): lists
active jobs; the last choice "Show other jobs" adds planned / on hold / finished. Used by slips, returns, diary,
events, products.

Checks: `tsc -b`, all 45 test files (322 tests), `vite build`, oxlint (no errors). **Not looked at in a browser**
(needs the migration and a sign-in): check the quote editor rows at 390 / 820 / 1280 wide, and a claim end to end.

Raptor not checked this session (nothing in Raptor does QS costing; this was built new, in Remus's existing quote
editor and record-tab patterns).

# Remus · Handover 9 (written 4 Nov 2026 by the Remus · Handover 8 session)

For the next Claude Code session on `septumusrex69/Remus`. Read `CLAUDE.md` (the standing rules), then this file, then do
the Raptor check ("Start of every session: check Raptor first", further down) **before** waiting for Stephan's
instructions. **You are the Remus · Handover 9 session**: say so on every reply and commit (`Remus H9: ...`), and write
Handover 10 at the top of this file before you finish.

## Start here (4 Nov 2026, end of Remus · Handover 8)

**LIVE (Stephan: "go live", 5 Nov):** https://remus-xi.vercel.app -- `main` fast-forwarded fd4f242 -> ed09238, i.e.
everything of Handover 7 and 8 below, INCLUDING the cheap Haiku slip reader: Stephan said go live before running the
slip test, so the test page /slip-test is kept live for him to run when the slips are ready (remove it after, see 1).
**Work from branch `claude/new-session-z0vgkh`** (same commit as main). **Database: migrations up to 0042 are applied live**
(0036 returns, 0037 photo of the day, 0038 Big Boss, 0039 overhead kinds, 0040 budget steps, 0041 mail archive, 0042
portal passwords + phase 2), all additive. So the preview works against the live database, and **going live is only a
fast-forward of `main`** to this branch (check main has nothing it lacks, confirm the production deploy is READY).

**Waiting on Stephan:**
1. The slip test (Handover 7) still decides whether the cheap reader stays (it is live already); if Haiku passes, remove the test (slipReaderBaseline.ts, compare.ts, /slip-test,
   SlipTestPage, the vercel.json entry; empty slip_reader_trials with a DELETE).
2. Approve a month at /photo-days, and look over the 15 new photographs (chosen by description, never seen here).
3. The client portal can only be tried end to end on the live site (the service key is Production-only): after go-live,
   invite a test client, set a password, accept a test quote.
4. Still open from before: Supabase auth URLs + turn off sign-ups (invite/reset links fail until set), Resend DNS,
   P-0005 at R 0, clearing the demo data (`demo_rows`), contour heroes 11-18, photo picks, Platinum corner ticks.
5. Later (Stephan, 3 Nov): "every company can use Remus" (multi-company); widening who approves changes beyond the
   Big Boss.

**Settled 3 Nov:** Big Boss = Stephan only (built). Crew message: dropped ("forget about that"). Duplicate quote: left
as it is. Raptor's unread mail: already fixed in Raptor (S11 catchUpReadFlags + \Seen on first sight) -- nothing to do.
Sign-in openings stay in Remus.

**Gotcha (cost an hour on 3 Nov):** the Supabase connector stops on ANY `drop` -- even `drop trigger if exists` and even
the word inside a comment -- and waits for a confirmation nobody can give; the call times out and the tool is barred
for the rest of the turn. Strip comments before sending and guard creates with `if not exists` checks instead.

## Remus · Handover 8 (2 Nov 2026)

Working branch `claude/new-session-z0vgkh` (fast-forwarded to `claude/slip-reader-haiku`, so it carries the Handover 7
slip reader and /slip-test too). Preview: https://remus-git-claude-new-session-z0vgkh-team-raptor.vercel.app.
**Nothing from this session is on `main`/live yet** (waits for Stephan's "go live"; the slip test also still waits).

- Raptor check done (see "Raptor last checked"): Raptor dropped its sign-in animation.
- **Stephan's answers (2 Nov):** keep Remus's sign-in animation ("I like it here. The Raptor one just looked shit").
  Slip photos: keep the shrunk copy, no full-size original needed (today's behaviour, nothing to change). Photo of the
  day approved a month at a time (Raptor's /portal-looks): "I like that" -- **next to build**, not started. He did not
  understand "Big Boss, crew message cut off, overheads, Duplicate quote": explained in plain words, answers pending.
- **Returns (built, preview only; database part LIVE).** Stephan: "you've bought ten paint strippers and you only used
  5. Then the other 5 should be returned. So we should have something for returning products." Migration **0036**
  `slip_returns` (applied live, additive; tested in a rolled-back transaction as Stephan). A return is logged on the
  slip (Expenses: the turn-back arrow on a slip; or Returns -> New return -> pick the slip / "type it in"): each line
  Claude read off the slip with - / + for how many go back (up to how many were bought), price of one from the slip,
  lines typed by hand, "The store should give back" adds up by itself. It sits on **Returns** (`/returns`, sidebar
  under Expenses with a count, for the people who snap slips) under "To take back" until someone marks it **Returned**
  (date, credit-note number, what the store actually gave back, credit-note photo). Only then Remus writes a CREDIT:
  an expense with negative amounts on the slip's job, stage and kind, VAT in the slip's share (`lib/slipReturns.ts`
  creditFor, +test; `lib/api.ts` markReturned / reopenReturn), so job cost, stage actuals and money pages drop.
  "Kept" (we kept them after all), Undo on a returned one (takes the credit off again), delete. A site manager sees the
  returns they logged (same rule as slips). Credits show green and negative on Expenses. Checked with fixtures in
  Playwright, desktop 1280 and iPhone 390, no sideways scroll.
- **Photo of the day, a month at a time (built 3 Nov, preview only; database part LIVE).** Stephan: "yes photo of the
  day". Copied from Raptor S16 (`portalPhotos.ts` / `/portal-looks` / `portal_day_looks`). Migration **0037**
  `day_photos` (applied live, additive): one row per day -- photo, framing in the dashboard band (band_x/y) and the
  sign-in (login_x/y), a line and who said it, approved_at/by. Signed-in members read; the sign-in (anon) reads
  APPROVED rows only (checked live in a rolled-back transaction); only Administrators write. Page **/photo-days**
  ("Photo of the day", linked from the top of /photos): the month as band previews; "Fill the month" lays out empty
  days from the rotation (`lib/dayPhotos.ts`, +test: every photograph before any repeats, counted from 1 Nov 2026,
  the day changes at midnight Johannesburg time); tap a day to pick its photograph, tap the band or sign-in preview to
  frame it, change the line; "Save and approve" / "Approve the month". ONLY APPROVED DAYS SHOW; any other day shows
  the /photos choices as before. Shown: Platinum's dashboard band (photo, framing via `--skin-photo-band-pos` in
  skins.css, credit, the line in italics under the greeting) and the sign-in (photo, framing, line). Platinum Night
  keeps its contour drawing in the band (Stephan's pick); its sign-in follows. 15 more photos added to
  `lib/brandPhotos.ts` (29 now: cranes, welding, rebar, brickwork, excavators, old tools; picked by their Unsplash
  descriptions, not seen -- this container cannot load Unsplash images, so Stephan should look them over on the
  page). 31 lines in DAY_LINES: our own words plus four quotes on good authority (Wotton 1624, Churchill 1943,
  Sullivan 1896, Le Corbusier 1923). DIFFERENT FROM RAPTOR: no text-side or shade setting (Remus's band always has its
  words on the left under the same black glass). Nothing approved yet, so nothing changes until Stephan approves.
- **3 Nov, second half (Stephan's list; all preview, database parts live):**
  * **Big Boss** (Raptor S15): `profiles.is_boss` (0038), Stephan ticked; trigger `change_request_boss_decides` refuses
    approve/decline/reopen-declined/ask-Claude for anyone else (server and Claude's tools, with no signed-in person,
    pass); only a Big Boss can tick another (the profile guard raises). RequestPanel shows those buttons to the Big Boss
    only; Settings -> Users has the badge and the tick. Tested live in a rolled-back transaction.
  * **Overheads by kind:** Snap slip and the expense form ask "A job or Overheads?" (`components/JobOrOverhead.tsx`);
    overheads pick a kind from `lib/overheads.ts` (17 kinds, +test; guessed from the supplier: Engen -> fuel, Vodacom ->
    internet & phones, Tiger Wheel -> vehicle maintenance). `expenses.overhead_kind` (0039). Split parts on no job pick a
    kind too. Expenses filter by kind, CSV column, Finance "Overheads by kind".
  * **Budget warnings at 50/75/90/100%** in the bell (Stephan: "by the bell ... 50%, 75%, 90%, and then 100%"):
    `budget_alert_steps` + `remus_budget_step` (0040), seeded from 0031's, `budgetStep` in lib/budgetLevel.ts (+test).
    Screen colours unchanged (yellow 75, red 90). The old remus_budget_alert stays, unused.
  * **Black icon:** remus-icon-64/192/512.png recoloured black (#0c0c0e), manifest colours too.
  * **Unsplash-down alarm** (Raptor S16): the morning email-sync cron probes Unsplash (`api/_lib/photoCheck.ts`) and
    rings Administrators once a day (`photo.unsplash`); the dashboard's `PhotoAlert` says so on screen and warns when
    days in the next week have no approved photo of the day (only once the planner is used).
  * **Mail Archive** (Raptor S16, by a helper session): `user_emails.done_at/done_by` (0041); Inbox/Archive tabs, Archive
    and Move to inbox on the open email, each row, the floating bar and in bulk; `lib/mailTabs.ts` (+test). Remus-side
    only, never changes the real mailbox.
  * **Client portal password sign-in + part 2** (helper session): see the next bullet; 0042 is now applied.
  * **Phone check:** every page at 390 and 820 wide, no sideways scroll; five pages had an empty top-bar title (fixed);
    Expenses rows stack on a phone. (Fixture harness only; scripts in the session scratchpad, not in the repo.)
- **7 Nov: the big Raptor batch (Stephan: "We can like start with pretty much all of that" -- everything except staff
  leave/records: "Everybody's pretty casual laborers"). Built by five helper sessions, merged, `npm run qa` all green
  (611 checks), ALL MIGRATIONS 0043-0051 APPLIED LIVE (0045 unused). Preview only until Stephan says go live.**
  Full notes per part (read them): `docs/handover-parts/raptor-s18.md` (parked requests 0048, questions to whoever
  sent it through, spell check, no page scroll, no photo flash, dated mail days, crash emails 0049 via
  /api/portal/report-error), `tasks-calendar-activities.md` (/tasks with sidebar count, /calendar, /activities,
  Tasks + Activity tabs on project and client; 0043 tasks + bell trigger, 0044 activities.project_id/task_id),
  `statement-and-reports.md` (statement PDF/email/WhatsApp on the client's Invoices tab via /api/quotes/pdf and
  /api/quotes/send; /reports with seven printable/CSV reports; no migration), `library-and-signing.md` (/library
  with six seeded templates -- the contract must be checked by their lawyer -- Documents tab on the project,
  online signing at /sign/:token through /api/portal/sign-*; 0046, 0047), `news.md` (/news newsletters with
  POPIA consent, /subscribe, /opt-in/:token, /unsubscribe/:token through /api/portal/news-*; 0050, 0051). Still
  13 Vercel functions (everything new rides on existing endpoints). Needs the Resend domain verified for every
  email part (crash emails, statements by company sender, signing emails, newsletters); RESEND_WEBHOOK_SECRET +
  a Resend webhook for newsletter delivery results. Signing and the portal only work on the live site (service key).
- **6 Nov: `npm run qa` -- test everything with one command** (copied from Raptor's 55a7520 by a helper session):
  typecheck, lint, unit tests, build, then a robot tour of every route in routes.tsx (+ /login, /portal) at 390 and
  1280 against fixtures (fake database, no secrets) failing on errors, an empty title or sideways scroll, plus
  `handover-8.mjs` checks of this session's features. `npm run qa -- --fast` skips the browser. All green on 6 Nov:
  ~470 checks, ~2 min. `.github/workflows/qa.yml` runs it on GitHub (browser job never seen running yet).
  `scripts/qa/README.md`. Run it before every go-live. Not copied: Raptor's live crash reports by email (needs a
  table and Resend) -- offer it to Stephan.
- **6 Nov: record pages in Raptor's layout** (Stephan picked it; helper session, preview only): `src/components/record/RecordShell.tsx`
  copied from Raptor's RecordShell + DashboardHero + CompanyDetail -- a `skin-band` hero (name, code chip, client,
  status, fact chips, 2-3 band buttons), a row of figure tiles by access (money / contractor percentages / none for
  site managers), and Raptor's tab strip with counts and `?tab=`. Project, client (company + private: new Emails,
  Quotes, Invoices tabs) and the quote editor's header. Different from Raptor: no logo in the band, slate-900 not
  ink-950 for dark words (ink-950 is Night's page), frosted code chip, no More menu / layout switcher. Worker and
  subcontractor pages still have the old header.
- **6 Nov: company email (Resend) -- waiting on Stephan's DNS:** urbanhausgroup.co.za is in Resend but "failed";
  Remus's side is ready (RESEND_API_KEY, EMAIL_FROM quotes@urbanhausgroup.co.za). Stephan was given the 4 records
  (TXT resend._domainkey, MX send -> feedback-smtp.eu-west-1.amazonses.com 10, TXT send v=spf1
  include:amazonses.com ~all, CNAME rsend -> send.forge.rmta.net) and asked who hosts the domain. Then: verify
  with the Resend tool, and walk him through Supabase -> Authentication -> Emails -> SMTP (smtp.resend.com, 465,
  user "resend", password = a Resend key HE creates and pastes there, sender no-reply@urbanhausgroup.co.za).
- **5 Nov: Stephan's first five test slips** (sent in the chat "to help build the reader"; right answers in
  `docs/slip-test-truth.md`; photos NOT committed -- real card slips and the firm's customer number). The reader
  learned from them (preview only): SLIP_SYSTEM gained one short rules paragraph (discounts are negative lines and
  the total is what was paid; the slip number is the store's, not the card machine's RRN/AUTH; day-first dates; an
  invoice beats the card slip on top of it; a card-only slip's merchant is the supplier; handwriting goes to the new
  `note` field), `fixDate` swaps a day/month that would be in the future (Brite-Lite's 06/11/26 = 11 June) and drops
  one that cannot be swapped, and Snap slip uses the note as the description. NOT YET MEASURED: the readers only run
  on the live site with Stephan's login (no Claude key here), so the score table waits for him to run the photos at
  /slip-test.
- **5 Nov: sign-in (preview only).** Supabase settings done by Stephan (Site URL, redirect /set-password, sign-ups off).
  "Continue with Google" button built (`lib/authProviders.ts`), hidden until Google is switched on in Supabase --
  Stephan: "Google later" (he must create the OAuth client in his own Google Cloud account; walk him through it).
  "Email me a sign-in link" on the sign-in page (signInWithOtp, shouldCreateUser false: invited people only; one
  answer for known and unknown addresses). Neither is in Raptor -- Remus's own at Stephan's word. If the email does
  not arrive, it is Supabase's default email sender (limited): the fix is the Resend DNS item, then Resend as
  Supabase's SMTP.
- **Client portal: password sign-in + part 2 (built 3 Nov, on the preview; migration 0042 APPLIED live 4 Nov).**
  Stephan: "Yeah, you can continue with the client. Login as well. The Raptor stuff, you can build in." Built in a
  worktree branch by a helper session; **apply `0042_portal_passwords_and_phase2.sql` BEFORE this code goes live** --
  the portal overview, the diary form's save and the accept route read/write its new columns and fail without them.
  * **Password sign-in, copied from Raptor S16** (cb7a54b, 20f6734): email + password (`/api/portal/sign-in`); the
    emailed code is only the first visit and "Forgot your password?" (`verify` -> `needsPassword` -> `set-password`).
    scrypt, salted, over `keyedHash('portal-password', ...)` (`hashPassword`/`passwordMatches` in api/_lib/crypto.ts,
    +test); one answer for every wrong sign-in; five wrong lock it 15 minutes; a code clears the lock. Password eye,
    a REAL Keep me signed in (ticked: 30-day session in localStorage; not: 1-day session, tab only), Need help signing
    in? (mailto the company's Settings email, else its phone). Raptor's split screen, in skin tokens, with the
    company's logo from Settings (anonymous `brand` route: name, logo, phone, email). Emails: Raptor's band + code box
    + button, in the brand board's graphite/stone (an email cannot read skins); the invite says code-then-password.
    Staff card shows "has a password / no password yet".
  * **Part 2:** per project, **From site** (photos ticked "Client" -- a new switch under each photo in the diary form,
    `site_diary_photos.show_client`; signed links, an hour; 60 per project) and **Progress notes** (a diary day ticked
    "Show this day's work to the client" -- new `site_diary_entries.show_client` -- gives ONLY its "Work done"; 30 per
    project; "Client sees" pill on the diary list). **Quote PDF** button on each quote (`quote-pdf`, the same PDF as
    `api/_lib/quotePdf.ts`, only for the client's own non-draft quotes). **Accept this quote** while sent and still
    valid: full name + tick; the update only lands while still 'sent'; kept as `quotes.accepted_at / accepted_by_name /
    accepted_via='portal' / accepted_portal_user_id`; every active Administrator gets a bell notification
    (`quote.accepted`, links to the quote); the quote page says "Accepted on the client portal by ...". Making the
    project stays the office's Convert to project (it sets the budget). **Invoices:** Remus has no invoice PDFs, so they
    stay a list with amounts and status. Rules + tests: `api/_lib/portalRules.ts` (passwords, lock, accept, notes).
    Checked with fixtures in Playwright, iPhone 390 and desktop 1280, no sideways scroll.

# Remus · Handover 8 (written 2 Nov 2026 by the Remus · Handover 7 session)

For the next Claude Code session on `septumusrex69/Remus`. Read `CLAUDE.md` (the standing rules), then this file, then do the
Raptor check ("Start of every session: check Raptor first", further down) **before** waiting for Stephan's instructions.
**You are the Remus · Handover 8 session**: say so on every reply and commit (`Remus H8: ...`), and write Handover 9 at the top
of this file before you finish.

Gotcha from this session: Stephan may open the session on **Sales-Raptor** with this file as a PDF. Then add Remus to the session
(`add_repo septumusrex69/Remus`, push access), clone it to `/home/user/remus`, and work there; Raptor stays read-only.

## Start here (2 Nov 2026, end of Remus · Handover 7)

**Live:** https://remus-xi.vercel.app -- `main` at fd4f242, unchanged this session. Sign in at /login.
**Work from branch `claude/slip-reader-haiku`** (preview https://remus-git-claude-slip-reader-haiku-team-raptor.vercel.app, built READY).
It is `claude/new-session-umpip5` (contour heroes 11-18, the test slip, Handover 6's preview) PLUS the cheap slip reader below,
so it is the one branch ahead of main. Everything is committed and pushed.
**Database:** migrations up to **0035** applied live (0035 = `slip_reader_trials`, the slip test's results). Demo data as before (`demo_rows`).

**Waiting on Stephan:**
1. **The slip test.** He is getting 20 real slips ready (clear, faded, crumpled, one long till slip). He runs them on the preview at
   Settings -> Integrations -> Claude credit -> "Old against new reader" (`/slip-test`), or sends the photos in the chat so you can
   fill in the right answers. Then show him the score table (accuracy per field, cost per slip, old Sonnet vs new Haiku) and ask
   for his approval. **Only after "go live" for this:** fast-forward main to the branch, then remove the test (delete
   `api/_lib/slipReaderBaseline.ts`, `api/receipts/compare.ts`, `src/pages/build/slips/SlipTestPage.tsx` + its route/path/link,
   the `vercel.json` entry; empty `slip_reader_trials` with a DELETE, not a DROP). If Haiku falls short on some field, say which and
   offer options (e.g. a higher effort, or 1600px) before changing anything.
2. Whether the audit copy of a slip stays the phone's 2000px JPEG (today's behaviour, assumed) or the true full-size photo is kept.
3. Raptor items offered this session, not built: the photo of the day approved a month at a time (Raptor `/portal-looks`); the
   Unsplash-down alarm (dashboard notice + one bell line a day + morning check). Remus's photos are hotlinked from Unsplash too.
4. Still open from Handover 7: contour hero 11-18 instead of 10 (then "go live" for them); his Unsplash photo picks at /photos;
   corner ticks on Platinum's cards; Mail's Archive and the portal password sign-in (Raptor S16); and the older list (Big Boss,
   the crew message cut off, overheads, Duplicate quote, P-0005 at R 0, Supabase auth URLs, Resend DNS, clearing demo data).

**Done:** his Snap slip test with Claude went well ("Went very good") -- but he does not want Claude choosing the project
any more (built: the screen asks). Treat the old "Tell Claude"/dictated-split items in Handover 7's log as superseded.

## Remus · Handover 7 (2 Nov 2026)

- Started in a Sales-Raptor session; Remus was added to it and cloned. New branch `claude/slip-reader-haiku` off `claude/new-session-umpip5`.
- Raptor check done (see "Raptor last checked" below): two things offered to Stephan -- Raptor's photo of the day approved a month at a time, and the Unsplash-down alarm. Nothing built yet.
- Everything under "Waiting on Stephan" in Handover 7 below is still open.
- **Slip reading made cheap (branch `claude/slip-reader-haiku`, PREVIEW ONLY; live keeps the old reader until Stephan approves the test).**
  Stephan: slip reading "heading to about R1,000/month ... Keep accuracy the same"; and after his Snap slip test ("went very good"):
  "I don't think it's necessary to try to find out which project it is for ... Just ask which project is it for."
  - Measured before: Sonnet 5.5, ~12,550 tokens in / ~590 out = $0.031 (~R0.56) on the 760x1250 test slip; ~R0.65 with a real 2000px photo.
    Most of it was the prompt's project list + last 40 expenses (~11k tokens), not the photo (~1.3k).
  - Now (`api/_lib/slipReader.ts`, +test): the server shrinks the stored photo with sharp -- EXIF upright, greyscale (1 channel),
    long side 1200px (a long till slip keeps up to 1200x1200 px of area, max 2400 long, so it stays readable), never upscaled,
    JPEG 75 mozjpeg -- and only that copy goes to Claude Haiku 5.5, effort low, max_tokens 1500, strict JSON: supplier, date,
    slip_number, total_incl, vat, line_items. No project list, no suggestion. PDFs go as they are. Estimated ~2,000 tokens, ~R0.01 a slip.
    The photo in Storage is untouched (it is the browser's 2000px JPEG, as before -- the true phone original was never stored).
  - Snap slip: the "Tell Claude" box, Ask Claude again, the suggestion banner and Claude's dictated split are gone; the project
    field reads "Which project is this for?"; splitting a slip by hand stays.
  - The test: `/slip-test` (Administrators; link on Settings -> Integrations, Claude credit card). Choose slips -> each is stored and
    read by BOTH readers (`api/receipts/compare.ts`; the old reader is kept verbatim in `api/_lib/slipReaderBaseline.ts`) -> side by
    side, type or tick what is really on the slip -> the score per field and the cost per slip (`src/lib/slipTrial.ts`, +test).
    Results in table `slip_reader_trials` (0035, applied live, Administrators only). Stephan is getting 20 slips ready.
  - Cost per slip: every read was already in `ai_usage`; now its note is the slip's path (test reads: `trial <path>`), and the Claude
    credit card shows "Slip reading, month by month" (slips, $ and R, R per slip), test reads left out.
  - When Stephan approves: merge the branch, then delete slipReaderBaseline.ts, compare.ts, /slip-test (and empty slip_reader_trials).
  - Later phase assessed, not built: PaddleOCR needs a Python server with 1-2 GB (not Vercel), ~R100-300/month -- more than Haiku costs.

---

# Remus · Handover 7 (written 31 Oct 2026 by the Remus · Handover 6 session)

For the next Claude Code session on `septumusrex69/Remus`. Read `CLAUDE.md` (the standing rules),
then this file, then do the Raptor check below **before** waiting for Stephan's instructions.
**You are the Remus · Handover 7 session**: say so on every reply and commit (`Remus H7: ...`), and
write Handover 8 at the top of this file before you finish (CLAUDE.md, "Say which project").

## Start here (2 Nov 2026, end of Remus · Handover 6)

**Live:** https://remus-xi.vercel.app -- `main` at fd4f242 (Stephan's "You can go live", 31 Oct). Sign in at /login.
**Preview:** https://remus-git-claude-new-session-umpip5-team-raptor.vercel.app -- branch `claude/new-session-umpip5`,
one step ahead of main: the eight extra contour drawings (heroes 11-18) and a test slip (`test-slips/`). Everything
is committed and pushed; the openings session's branch (`claude/pensive-ptolemy-z0uc1o`) is fully merged.
**Database:** migrations up to 0034 are applied live (0031 budget alerts, 0032 demo_rows + max_jobs, 0033 brand_photos,
0034 products). A year of made-up jobs is in the live database, every row listed in `demo_rows`.

**What Remus has now (all live; details in the numbered log below):** the Platinum look (default) and Platinum Night
(glass, the site-contours drawing in the band, chosen on /photos); the Operations board (/ops: dark map with pins,
job card, gauges); the progress dial; budget alerts green/yellow/red in the bell; Schedule's jobs-by-week with the
company's capacity; today's stage and diary on the dashboard; the quote on every project; Snap slip with Claude
(dictated note, files a slip on a project and stage, splits one slip across jobs); WhatsApp a quote; email drafts;
the products book (/products: Preferred / Avoid, warnings on quotes, Find prices and Snap slip); the brand board
(/brand); the sign-in openings with the Pour sound.

**Waiting on Stephan:**
- Result of his Snap slip test with `test-slips/cashbuild-test-slip.png` (delivery address = UHG-001 Smith; the
  steps were: snap it plain, then snap it saying "cement, sand, nails and hammer for Smith; tile adhesive and grout
  for Naidoo's bathroom, the tiling" -- Claude should split it R 1 819.81 / R 1 029.94).
- Whether he wants a contour hero 11-18 instead of 10 (then "go live" for them).
- His Unsplash photo picks at /photos (band, sign-in, sidebar).
- Whether the corner ticks on Platinum's square cards stay.
- Raptor S16 items offered, not built: Mail's Archive ("inbox zero"); the client portal signing in with a password.
- Products step 2 (sharing verdicts with other builders) waits for multi-company.
- Older: Big Boss; crew message cut off at "Should also be able to"; overheads capture; Duplicate quote; P-0005 at
  R 0; Supabase auth URLs (invite and reset links fail until set); Resend DNS; clearing the demo data before real use.

**Watch:** the sign-in "Invalid login credentials" Stephan saw was his browser's saved password (the openings session
checked). Unsplash photos and map tiles cannot be loaded from the build container (network policy), so screens were
checked by layout and Stephan confirmed the map.

## The day's log (29 Oct - 2 Nov, Remus · Handover 6), oldest first

**After going live (31 Oct, preview only, waiting for "go live"):** **Platinum Night** skin (`night`, end of
skins.css, themes.ts; Stephan: "a night theme ... black glass, silver lights, but I didn't want any neon"): the dark
recipe (grey ramp dark->light, pale tints dark, deep shades light), silver-light buttons with black words, Steel /
Brass / Ember lifted for dark, square with faint silver ticks, photo band and sidebar photo as Platinum. Pick it in
Settings -> Appearance. Also on the preview only: the openings session's softer Pour sound as the sign-in default
(merged 81dd50d). Not on main yet.

**Then (preview only):** Platinum Night became GLASS (Stephan: "it should be glass ... dark architectural drawings in
the back ... maybe even the hero picture"): `public/brand/night-plan.svg` (a ground-floor plan, elevation, dimensions,
in silver) fixed behind the page; cards, frame, top bar and the Operations board are frosted glass (backdrop-filter)
over it; the dashboard band is the same plan, larger. Signals calmed everywhere dark (Steel #9eaab4, Brass #b89a62,
Ember #b65a48). Ring figures sized to the ring's hole, % smaller (ProgressDial + ops Ring): "91% ... over the line".
Also merged from the openings session: the autofill-yellow fix (src/index.css).

**Then (Stephan: "I don't see the glass ... only in the hero ... a couple of lines ... something cool like a futuristic
city"; "I can't see the map"):** Night redone -- black page with three pools of white light and a few setting-out lines
(`public/brand/night-lines.svg`); strong glass on cards, frame and top bar (white 4.5% fill, blur 22px, bright hairline,
lit top edge, diagonal sheen); the hero alone carries a futuristic city elevation (`public/brand/night-city.svg`, made
by `scripts/brand/night-city.py`), the band 300px tall with the words on dark glass at the bottom left. The bedroom
plan is gone. Operations map: CARTO dark tiles replaced by OpenStreetMap's own tiles turned black-and-silver in CSS
(`.ops-tiles` filter) -- the same tiles Find prices' map uses. Not yet confirmed by Stephan that he now sees it.

**Then:** Stephan confirmed the Operations map shows ("Now the map shows very well"). Site pins made to stand out
(`L.divIcon` pins in OpsMap.tsx + `.ops-pin` in ops.css): bright core in the budget colour, white ring, glow, a slow
pulse on running jobs, the code always beside it; booked jobs smaller and grey; selected bigger with a white label. The
city made "cooler": a faint city behind for depth, lit windows, mullions, a ring tower with a halo, a monorail with a
train, flying craft on dashed paths, beacon lights, a faint reflection (all in scripts/brand/night-city.py). Stephan
asked how to test Snap slip with Claude: it is live; told him the steps.

**Then (preview only):**
- **Ten Night hero drawings** (Stephan: the busy city was worse than the first; "Give me like 10 options"):
  `public/brand/heroes/hero-01..10.svg` (01 = the first city, `scripts/brand/hero-city-classic.py`; 02 = the busy
  city, `night-city.py`; 03-10 `heroes.py`: tower going up with cranes, cable-stayed bridge, cantilevered house,
  isometric tower, street in perspective, bolted steel detail, arena truss roof, site contours). Chosen on /photos
  ("Platinum Night: the drawing in the dashboard band"), kept in `company_settings.brand_photos.hero`, put on the page
  as `--skin-night-hero` by applyBrandPhotos; default hero-01. **Waiting on Stephan's pick.**
- **The products book** (Stephan's paint stripper story; step 1 agreed, step 2 -- sharing with other builders --
  waits for multi-company): 0034 (applied live: `products` with verdict preferred/ok/avoid, rating, use_for, note,
  store, price, code, link, `share_ok` for later; `product_uses` per job/slip/quote line). `lib/products.ts` (+test:
  plain-word matching, `adviceFor` -> avoid matches + preferred of the same kind). Page **/products** (menu, under
  Quotes): shelves All/Preferred/Fine/Avoid, search, grouped by kind, form with verdict, stars, dictated note, used-on
  history. `ProductAdvice` (red "Avoid: ... note", steel "We prefer: ... price at store") under every material line of
  a quote, under Find prices' search box, and under each item Claude read off a slip (Snap slip), where "+ Products"
  adds the item to the book with its price, store and job.

**Live again (31 Oct, Stephan: "You can go live"):** main fast-forwarded to fd4f242 -- the products book, Night as
glass, the ten drawings, the pins, the Pour sign-in sound, the autofill fix. Stephan liked only the contours (hero 10):
it is the default and set in company_settings.brand_photos.hero. **Preview only after that:** eight more contour heroes
(11-18, `scripts/brand/heroes_contours.py`, real contours by marching squares) in the /photos chooser.

**Watch:** Snap slip's "Tell Claude" and the split slip have not been tried with a real slip; the Operations map's
tiles (CARTO) and the Unsplash photos could not be loaded from the build container (its network refuses them), so
they were checked by layout only -- ask Stephan what he sees.

## What the Remus · Handover 6 session did (29-31 Oct)

Working branch `claude/new-session-umpip5`, started by fast-forwarding to `claude/bold-mayer-yncf1w` (87eac8f).

10-12. (From Handover 5, now live) Snap slip for contractors / ticked site managers; a reworded request tells its
    sender; site diary photos and the phone schedule.
13. **Raptor S15's email changes, copied (Stephan: "you can make the same updates that was made on Raptor"),
    preview only:**
    - **Drafts:** every compose box (Mail page and client Emails card) keeps what is typed in this browser
      (`src/lib/mailDrafts.ts`, +test; key `remus.mail.drafts`), offers it back ("Carry on with it / Discard it")
      when the same reply/forward/new email opens again, and the Mail page has a **Drafts** tab listing them.
      Sending removes it. A draft keeps its client (files on the Emails card) and a forward's kept files.
    - **Backspace never leaves a dialog** (`Modal` in `components/ui/index.tsx`): outside a box you type in it does
      nothing; inside one it deletes.
    - **The Sent copy is said:** `sendFromOwnMailboxReporting` (mailbox.ts) returns where the copy was filed;
      `api/email/send` puts the message on the sender's Sent list at once (same key as the sync, so no
      double) and answers `filedInSent`; the screen says "Sent." / "Forwarded." and, when the mailbox refused the
      copy, says it will not show in Sent Items. Quotes and the portal still use plain `sendFromOwnMailbox`.
    - **Forward opens at once with an editable original: already so in Remus.** Remus quotes the original as
      text into the message box (the reading pane has already loaded it), so nothing was fetched first and it
      could always be edited. Raptor's separate editable HTML box was NOT copied: Remus's send takes plain text.
    - Checked in Playwright with fixtures (forward, type, Backspace on the heading keeps the box, Cancel, Drafts
      lists it, carry on, send: "Forwarded. But your mailbox would not take a copy...", draft gone). The real
      send and Sent list can only be tried live (service key is Production only).
14. **WhatsApp a quote** (decided option 3, now built; preview only): `quotes/WhatsAppQuoteButton.tsx`, `lib/whatsapp.ts`
    (+test, from Raptor's). Phone/iPad: the PDF FILE through the share sheet with the message. Computer: PDF
    downloaded, WhatsApp opened on the client's cellphone (contact mobile, phone, company phone) with the message.
    Gated by approval like Send; afterwards "mark it sent" (sent_to "WhatsApp <number>").
15. **Tell Claude about a slip** (Stephan: "Claude can send it to a project ... dictate to Claude"; preview only):
    Snap slip has a "Tell Claude" box with the microphone before snapping (for the batch) and on each slip with
    "Ask Claude again". `api/receipts/extract.ts` takes `note`, now also gets each project's stages and returns
    `stage_id` + `description`; the note wins over other signals. Not yet tried with a real slip.
16. **The budget alert in colour** (Stephan: "beginning with green, moving to yellow, and then red"; 75/90 agreed
    with his "go"; preview only for the screens, the database part is LIVE):
    - `lib/budgetLevel.ts` (+test): a running job is green, yellow from 75% of its quoted cost used, red from 90%;
      the verdict in words can only make it worse (spending ahead of the calendar = yellow). A finished job keeps
      its verdict's colour. The budget bar uses it (dashboard, Projects, project page).
    - **The bell:** 0031 (applied live, + wording fix 0031b): `budget_alerts` (no policies) and
      `remus_budget_alert(project, level, pct)` -- once per job per level (yellow, red, over), never a level below
      one already told, to every active Administrator and contractor, link `/projects/<id>` so one bell line per
      job; the line's dot is yellow or red. `lib/budgetAlerts.ts` is called wherever jobs are scored (dashboard,
      Projects list, JobScorecard). Tested in a rolled-back transaction (yellow once, red, no yellow after red, a
      site manager refused); tables left empty. NOTE: the preview uses the live database, so opening the
      preview's dashboard sends the first real alerts (demo job UHG-002 is at ~92%).
    - Fixed on the way: the bell's list opened BEHIND the dashboard's hero band (top bar now `relative z-30`).
17. **The quote on the project** (Stephan: "you need to see the original quote that was quoted when you go to a
    project, even when the project is completed"; preview only): a **Quote Q-xxxx** tab on every project (not for
    site managers), any status, showing the quote exactly as the client got it -- the print view's article is now
    `QuoteDocument` in `quotes/QuotePrint.tsx`, used by both. Print / PDF and (Administrators) Open the quote.
    Which quote: the project's `quote_id`, else a quote naming the project (accepted first; "Make it this
    project's quote"); none: an Administrator links one of the client's quotes. Live data, 31 Oct: only UHG-001
    and P-0005 have a quote_id; UHG-003 has Q-0002 (sent) naming it; completed UHG-004 and UHG-002 have none
    (demo data). Checked in Playwright, desktop and iPhone, no sideways scroll.
18. **A year of made-up jobs** (Stephan: "four projects run every month ... Naidoo, Smith ... next month two continuing
    and two new ... nothing in December or January ... a booked job in February"). `supabase/demo/plan.py` plans the
    jobs and stages, `supabase/demo/seed.sql` (run once, live, 31 Oct) makes everything else: 36 finished jobs since
    Nov 2025 (UHG-101..), current Smith 68% / Naidoo 87% / Botha 102% / Mokoena 89%, planned Centurion (Nov 4),
    Pretorius (Nov 9), Van Wyk (Feb 2027); 10 workers, quotes Q-9001.., invoices INV-9001.., slips per stage, crew
    register, site diary, diary events. **Every row is listed in `demo_rows` (0032)**: clearing the demo data is
    `delete ... where id in (select row_id from demo_rows where table_name = ...)` per table (children first), plus
    the older demo rows (UHG-001..005, bank `demo-*`). Smith/Naidoo/Centurion (older demo) were updated, not listed.
19. **Jobs calendar** on Schedule (default tab "Jobs by week"; "Crew by day" is the old grid, `?view=crew`):
    `lib/jobCalendar.ts` (+test), `schedule/JobsCalendar.tsx`. Capacity = Settings -> Company "Jobs we can run at
    once" (`company_settings.max_jobs`, 0032, default 4). Shows this week, overbooked weeks ahead, open stretches.
20. **Today on site** (dashboard Today/Tomorrow): the stage under way, "day n of m" with a bar, the crew, and the
    newest site diary note (`listDiarySince`).
21. **Split a slip** (Stephan: "R10,000 of cement ... R5,000 for one project ... split the slip. And also dictate
    that"): Snap slip has "Split this slip across projects" (parts: project, stage, kind, amount; must add up; VAT
    shared pro rata; one expense per part, same slip photo), and Claude returns `split` parts from the dictated note
    (api/receipts/extract.ts rule 4). Materials per stage already flow into Plan & crew's quoted vs actual per stage.
    Not tried with a real slip yet. Labour per stage: Stephan said "we can talk about that later".
22. **Platinum** (Stephan: "that platinum look ... the most important thing is the look"): Raptor's Platinum is its
    opening (raptorOpening.css: black glass, brushed silver, white light); it is NOT one of Raptor's skins, so Remus
    has its own `platinum` skin (skins.css, themes.ts), now the DEFAULT for anyone who never chose. Black-glass
    sidebar with a photo at the foot, silver Snap slip, photo band on the dashboard, photo sign-in. REMUS alone and
    bigger in the sidebar, centred ("Don't say ... Urban Haus Group. Just make it Remus and big"). Needs attention
    is compact rows (Raptor portal's Action rows). The bell's list no longer opens behind the hero band.
23. **Photos from Unsplash** (Stephan: power tools, cement trucks, hands, carpentry, no faces, black and white):
    `lib/brandPhotos.ts` (+test) lists 14 candidates, always drawn black and white (`sat=-100`), SERVED BY UNSPLASH
    (this container's network refuses images.unsplash.com, so nothing is stored in the repo; Unsplash's guidelines
    ask for hotlinking anyway). Page **/photos** (link in Settings -> Appearance): an Administrator picks the photo for
    the dashboard band, sign-in and sidebar; kept for everybody in `company_settings.brand_photos` (0033, live). The
    sign-in remembers the last choice in the browser. **Waiting on Stephan's pick.**
24. **The Platinum board, square** (Stephan: logo "a little bit smaller"; "the green ... not over with the real brand
    board"; "more blocks ... with sharper edges ... unique compared to Raptor"). Sidebar REMUS at h-6. Platinum now
    has its own board (page **/brand**, linked from Settings -> Appearance): nine metals (Obsidian #0b0b0d .. Snow) and
    three signals -- Steel #5a7282 replaces green, Brass #a8843f replaces amber, Ember #a33a30 replaces red. Shape:
    2px corners everywhere (Tailwind's --radius-* overridden under Platinum; rounded-full stays round), hairline
    borders, no soft shadows, and draughtsman's corner ticks on every card and the photo band (skins.css
    `.card::after`). Raptor stays rounded; Remus is cut square. Other skins unchanged.
25. **The progress dial** (Stephan sent a time-tracker ring: "full circle is 100% ... sometimes it could be like a
    straight line"): `components/ui/ProgressDial.tsx` (ProgressDial + ProgressLine): a thick arc for done, fine ticks
    for what is left, the figure in the middle. Figure = `lib/projectProgress.ts`, the portal's "by the plan" sum
    (stages' days behind us / all their days; test holds it equal to api/_lib/portalRules). On every project's
    Overview ("How far along": now, next, stages done, working days left), on each Projects card, on the dashboard's
    Active projects; the straight line is today's stage on the dashboard's site cards.
26. **The Operations board, in Platinum** (Stephan sent three dark boards -- a fleet map, a finance board, a fitness
    board: "build me ... a new dashboard ... I like the one with ... the map"). A dark "Remus Night" skin with a
    hi-vis accent was built and REMOVED the same hour (Stephan: "please don't use this neon ... stick to platinum");
    there is no Night skin. **Operations** `/ops` (menu, under Dashboard; `ops/OpsPage.tsx`, `ops/OpsMap.tsx`,
    `ops/ops.css`): a dark Platinum board -- black glass, silver light, square 3px corners, Platinum's signals lifted
    for dark (Steel #8fa6b5, Brass #c9a35c, Ember #c8553f). Running jobs + those starting within 45 days on a dark
    map (CARTO dark OpenStreetMap tiles, credited; sites geocoded with placeAddress, kept in localStorage
    `remus.sitePoints`, suburb as fallback); a job card over the map (start -> finish line, progress ring, budget
    speedometer, budget warning, crew today); a compass; a sites list with rings; panels: budget capsules, crew-days
    grid (4 weeks), money in (6 months), "how full we are" (running / max_jobs). Same sums as the rest. The ring and
    gauge are also on the brand board (/brand), which now has the wordmark rules, the dark look, icons and the rules.
Photos stay as chosen until an Administrator changes them (same photo every day); Raptor-style "photo of the day"
rotation offered, not built.
Still to offer from Raptor S16: Mail's Archive ("inbox zero"), the portal signing in with a password instead of codes,
the openings (animated start after sign-in).

## Where things stood at the end of Remus · Handover 5 (29 Oct 2026; history -- all of it is live now)

**Working branch: `claude/bold-mayer-yncf1w`** (started from `claude/price-crawler`, which is all on `main`).
Preview: https://remus-git-claude-bold-mayer-yncf1w-team-raptor.vercel.app · Live: https://remus-xi.vercel.app

**LIVE (Stephan: "Yeah, you can go live", 28 Oct):** `main` fast-forwarded to `claude/price-crawler` at
a3228fa, production deploy READY: Find prices on a desktop, Quoted vs actual + What the company made,
the Crew register and weekly wage list (everything listed under Handoff 1 below is now live).

**ALSO LIVE since 28 Oct (Stephan: "go live"), main at 1d736ad, production READY.** Everything below was on the
preview and is now live -- items 1-8 copied from Raptor H13 (Raptor · Handoff 14, `claude/sales-raptor-review-p1pzx2` at ba34728):
1. **The bell:** one line per request ("and 2 more"), real times ("Today 08:05"), and opening the page a
   notification points at marks it read. `src/lib/notificationGroups.ts` (+test).
2. **Requests shelves say whose move it is:** Needs a decision · With Claude · To test · Done · Declined · All.
3. **Correct a request's wording** until Claude starts building it (sender or an Administrator; old words
   kept on the history). DIFFERENT FROM RAPTOR: the old words live in `change_request_edits`, not a new
   event kind, because that would need a DROP of the kind check (never through the connector).
4. **Requests count on the sidebar** (`nav_request_count`): new requests for an Administrator, your own
   releases to test for anybody. Migration 0025 (applied live; tested in a rolled-back transaction, then the
   R-number counter was reset to 1).
5. **The builder first finishes a request an earlier run left In development** (skill Job 3, step 0).
6. **Forward keeps attachments** on the Mail page: the files are listed in the box (x to leave one off); the
   SERVER takes them out of the mailbox (`fetchAttachments`, `api/email/send` `forward`), not the browser,
   because Vercel refuses requests over 4.5 MB. Over 20 MB or gone: named back after sending.
7. **Search everything** from the top bar: clients/people by email or phone (any way the number is written),
   invoices, R-numbers, workers, subcontractors. In the browser (Remus's book is small); `src/lib/globalSearch.ts`.
8. **The client portal, phase 1** (Stephan: "Client portal can be a good idea. To see their progresses and
   things."). See the section below.
Email features (6, 8) cannot be tried on a preview: `SUPABASE_SERVICE_ROLE_KEY` is Production only.
Next go-live: fast-forward `main` to the working branch (check main has nothing it lacks), confirm READY, update here.

9. **Who sees the money** (Stephan answered instead of Raptor's two Administrators, see the section below):
   Administrator / Contractor / Site manager / Read only, and the **budget warning**. Migration 0027 applied live.
   Plus the **budget bar** on every job. (9 and the bar are live too, at 1d736ad.)

**ON THE PREVIEW ONLY, waiting for Stephan's "go live"** (`git log origin/main..claude/bold-mayer-yncf1w`; the
database parts, 0028-0030, are already applied live and are additive):
10. **Snap slip:** contractors and Administrators; a site manager only when ticked "May snap slips" (0028).
    NOTE: live still shows Snap slip to site managers while the database already refuses them -- going live
    fixes it. Only Stephan's test login (stephan@bredellferreira.co.za, a site manager) is affected.
11. **A reworded request tells its sender**, and the correction can be dictated (0029, from Raptor S15).
12. **Site diary photos** from the phone camera, and the **Schedule as a day-by-day list on a phone** (0030).
    Photo upload not yet tried with a real phone.

**Stephan is doing (29 Oct), given step-by-step instructions:** Supabase → Authentication → URL Configuration
(Site URL `https://remus-xi.vercel.app`, redirect `https://remus-xi.vercel.app/set-password`); Sign In /
Providers → "Allow new users to sign up" off; optional leaked-password protection. Then testing the client
portal (invite his own Gmail on a test client, sign in at /portal on his phone) and Forward with attachments.
Ask how it went; until the URL is set, invite and password-reset links fail.

**Asked, not answered:** copy Raptor's "Big Boss" (only Stephan approves what Claude builds, even over other
Administrators)? Also still open from before, below.

**Asked of Stephan, not answered yet:**
- His crew message cut off at "Should also be able to, ..." -- ask what he meant.
- Overheads only count slips filed as "Company overhead" (no project); confirm that is how slips are captured.
- Earlier offers still open: a permission email to Leroy Merlin / BUCO / Builders; choosing the Cashbuild
  branch nearest the site.
- The "Waiting on Stephan" list further down (Supabase auth URLs, Resend DNS, P-0005, Duplicate quote).

**Paused:** WhatsApp a quote (decided: share the PDF file itself, option 3).
**Next on the list (suggested to Stephan 29 Oct):** client portal phase 2 -- site photos the client may see
(`site_diary_photos.show_client` is ready), progress notes, quote/invoice PDFs, accept a quote; a budget alert
in the bell and by email at 90%; clearing the demo data before real use; the contractor money lock at
database level; learning from finished jobs; later, multi-company.

**How screens are checked:** no e2e suite in Remus. A throwaway Playwright harness (`vite` with
`VITE_SUPABASE_URL=https://fake.supabase.co`, fake session in localStorage `sb-fake-auth-token`, requests
answered from fixtures; supabase-js `maybeSingle()` fetches an ARRAY). The portal was checked the same way
with `/api/portal/*` answered from fixtures, desktop 1280 and iPhone 390, no sideways scroll.

## The sign-in openings (31 Oct 2026, Remus · Handoff 6, a second session alongside the Platinum one)

Stephan: *"when you log into Remus, then it like does something cool, like a video with like sound effects, like one
of the letters just like hit out like poof, poof, poof ... Doof, doof, doof ... Or like ... how the Remus is constructed
and the cut lines are cut out ... just make different ones. But use the platinum ... speak to the other session."*
Branch `claude/pensive-ptolemy-z0uc1o` (from `main`); the Platinum session (`claude/new-session-umpip5`) agreed to merge
it into its branch so both are on one preview. Talked to it by send_message: no warm accent (oxblood dropped), "just
Remus, and big" (so no Urban Haus line under the word in the openings either).
- **Copied from Raptor S16** (`claude/beautiful-curie-f7deq7`, checked 31 Oct 12:20): `src/components/opening/*`
  (opening over the app after a sign-in, above `<Routes>` so it is never restarted; a tap skips; Reduced motion gets the
  still word; sound woken by the Sign in press so it plays on an iPad) and the replay page **/opening** (no sign-in).
  Raptor's Platinum tokens (#09090b, #1b1c1f, #4a4d54, #c4c8cf, #8b9098, #f6f6f4) live in `remusOpening.css`.
- **The letters are the real wordmark**, traced from `public/brand/remus-wordmark-white.png` into `remusLetters.ts`
  (one path per letter, split at the four gaps; how to redo it is in the file), cut line included.
- **Four openings (five since round 2), each with its own sound** (`remusSound.ts`, drawn by the browser, nothing high -- Raptor's rule):
  1 Stamp (the letters slam down: doof + a puff of dust each, the floor shakes), 2 Cut line (a blade of
  light runs up the logo's own cut, the word splits on it, lights up silver and clacks back), 3 Blueprint (cut lines on
  a steel plate, a torch with sparks, the off-cut drops away), 4 Pour (formwork, concrete up to a laser level,
  shuttering knocked off, polished).
- **DIFFERENT FROM RAPTOR:** /opening has "Play this one when I sign in", remembered per device (`openingChoice.ts`,
  localStorage `remus.opening`), because Stephan asked for several. Raptor plays one fixed in code.
- Checked with Playwright (fake Supabase): every opening frame by frame at 1280 and 390 wide, and a real Sign in
  (token answered from a fixture) plays Stamp and leaves you on the dashboard. No sound check is possible headless.
- **The sound, round 2 (same day).** Stephan: *"I don't like any of the [sounds] ... this classical thing is not here.
  Remus is hard. Remus is a builder ... doof, doof, doof ... an undertone of like, training ... like hammers."* Then, of
  the first set, Pour's (mixer + knocks) was *"the closest ... like rain ... and thunder."* So `remusSound.ts` was
  rewritten: no horn, no pad; a kick on a 0.35 s grid with a distorted bass pulse between (the training drive), through
  a saturator and compressor; sledgehammers on steel, nail gun, angle grinder, the concrete mixer, timber knocks, a
  steel plate crash; rain under all of them, thunder on the big hits. Rendered offline in Chromium: every opening
  sounds for its whole length, peak ~0.6, nothing clips (no ears on it -- Stephan's are the test).
- **The sound, round 3 (same day), WHERE IT STANDS:** of round 2, Stephan: *"that sounds like a rave club ... the
  original music ... for Pour was good. Do something like that similar."* So round 2 is gone and all five are built
  from the first Pour's palette (mixer rumble, slosh, deep drums, dull knocks, a plate's dark ring, the low swell, the
  long echo) with soft rain and far-off thunder; Pour itself is its first sound plus rain and thunder. No beat grid,
  no saw bass, no grinder, no saturation -- don't go back there.
- **DECIDED (31 Oct): Pour plays at sign-in, with its first sound exactly** -- Stephan: *"the sounds for pour, the
  original one, that was good. Use that. Exactly like it was. Use pour. For the login."* `REMUS_OPENING_DEFAULT` is
  `'pour'`; `pour()` in remusSound.ts is byte-for-byte the first version (no rain, no thunder) -- leave it alone. The
  other four stay on /opening; a device that picked one there ("Play this one when I sign in") keeps its pick.
- **A fifth: Blueprint + Pour (`build`)** -- Stephan: *"combine the blueprint and the pour ... It looks really cool."*
  Grid and dimensions, the letters drawn as formwork concrete poured in the rain, thunder as the
  shuttering is knocked off, polished. 4.5 s (the others 3.9 s).
- Sign-in default answered (Pour). Nothing open on the openings.

## Who sees the money, and the budget warning (28 Oct 2026, Remus · Handoff 5)

Stephan: "administrators can see it. Contractors can't see the finances, but everything else they should know
more or less ... if we're working in budget ... And then you get site managers." General workers do NOT sign
in ("I don't think they need to sign in"); the contractor or a site manager fills in the crew register.
"It should start giving a warning when you start ... spending too much or you're nearing your budget."
- **Kinds of login** (`src/lib/access.ts`, +test; Settings → Users offers the four, with what each sees):
  - **Administrator**: everything.
  - **Contractor**: jobs, plan & crew, schedule, crew register (no wage list), clients (no invoices), quotes
    *as the client sees them* (the print view; the editor with costs/markup is Administrators'), workers
    and subcontractors without rates or bank details, diary, mail, requests. Each job's budget in words and
    percentages only (`JobScorecard plain`, `scoreJob().plain`), never rand.
  - **Site manager**: the same minus quotes, subcontractors and the budget. No money anywhere.
  - **Read only**: unchanged (sees everything, changes nothing).
- **Database** (0027): `profiles.job` ('contractor' | 'site_manager'; role stays Raptor's list, both are role
  'Sales Representative' -- growing the role check would need a DROP). Only an Administrator may change it
  (`protect_profile_privileged_fields`). `sees_money_records()` + RESTRICTIVE select policies
  `remus_money_select` on invoices, payments, variations, bank_*, ai_usage, and expenses (a site manager sees
  only the slips they captured). Tested in rolled-back transactions. **A contractor is NOT blocked by the
  database** (their budget % is worked out from the same slips as the Administrator's), only by the screens;
  someone technical with a contractor login could read the money through the API. Said to Stephan.
- **Logins:** stephan@urbanhausgroup.co.za is the Administrator ("big boss"); his old
  stephan@bredellferreira.co.za is a **Site manager** at his request (28 Oct) -- handy for seeing what a
  site manager sees.
- **Budget warning** (`scoreJob`, `NEARING_PCT` 90): a running job at 90%+ of its quoted cost (unless 95%+ of
  the time is gone) is "Nearing the budget"; over is "Over budget"; spending 15 points ahead of the calendar
  stays a warning. They show on the dashboard's Needs attention (for Administrators and contractors), on the
  Active projects list and the project's Overview. The quoted cost is now worked out ONE way for both screens
  (`quotedCost`: quote lines, else the plan's stages, else the budget) -- they used to differ (86% vs 92%).
- **Snap slip** (29 Oct, Stephan: "It's not a site manager who does purchases, it's a contractor ... possible to
  give him the authority to snap a slip as well"): Administrators and contractors snap slips; a site manager
  only when ticked in Settings → Users ("May snap slips", `profiles.can_snap`). 0028 (applied live):
  `may_snap_slips()` + restrictive insert policy `remus_snap_insert` on expenses; only an Administrator changes
  can_snap. Tested in a rolled-back transaction.
- **Remus on the phone for site managers** (29 Oct): checked every site-manager screen at iPhone size.
  **Site diary photos** (0030, applied live): `site_diary_photos` + private bucket `site-photos`; "Take a photo"
  (opens the camera) and "From the gallery" in the diary entry, shrunk on the phone to 1800 px, thumbnails on
  each entry (`build/components/DiaryPhotos.tsx`); the "Work done" box has the microphone. `show_client` is
  there for portal phase 2 (nothing reads it yet). **Schedule on a phone** is a day-by-day list of sites and
  who is on them (the worker grid stays from tablet width up). Crew register words fit a site manager; its
  title shows in the top bar. Photo upload not yet tried for real (the fixture harness has no storage).
- **The budget bar** (Stephan: "a little bar that shows us over or under budget ... how far we are in that
  progress"): `build/components/BudgetBar.tsx` -- fill = share of the quoted cost spent, a dark line = the
  budget (the track runs to 125%, so a fill past the line is over), a ring = time gone; green / amber / red by
  the verdict; percentages only, so the same bar for contractors. On the project Overview (both kinds),
  every card on Projects, and each row of the dashboard's Active projects. The many-jobs sums now live in
  `lib/projectScores.ts` (dashboard and Projects list), the single job in JobScorecard; both use quotedCost.
- Pages are guarded by `components/Allow.tsx` (waits for the profile, so a fresh load doesn't bounce an
  Administrator). Checked in Playwright as contractor, site manager and Administrator with fixtures.
- Not done: a bell notification when a job nears its budget (the warning is on screen only); hiding money
  from a contractor at database level (would need views for projects, stages, workers, quote lines).

## The client portal, phase 1 (28 Oct 2026, Remus · Handoff 5, after Raptor H13)

- **Who:** on each client's page (company or private) a **Client portal** card: invite a person by email
  (the invitation goes from the inviter's own mailbox), see who has access and when they last signed in,
  switch someone off (signs them out everywhere at once). Anyone active and not Read Only may invite.
- **Signing in:** `/portal` (outside the app). Type the email, get six digits by email (from the inviter's
  mailbox, else an Administrator's), 10 minutes, 5 tries, a minute between codes and 5 an hour; signed in
  for 30 days. No password. Same answer whether or not an address may sign in.
- **What they see:** each project (not leads or cancelled) with status in their words, start and planned
  finish, **progress by the plan** (days of dated stages behind us / all their days; finished = 100%), and
  each stage as Done / Under way / To come with its dates, plus "dates are the plan" clause; the quotes sent
  to them (not drafts) with totals; invoices (sent / paid / overdue) with paid and still owing (from payments).
  Company name, logo, phone and email from Settings. **Never** costs, markup, profit, crew or diary notes.
- **How it is safe:** a client is never a Supabase user. `client_portal_users / _codes / _sessions`
  (0026, applied live) have RLS on and NO policies; only `api/portal/[action].ts` -> `api/_lib/portal.ts`
  (service role) reads them, and every read is filtered by the session's client. Codes and tokens are kept
  only as keyed hashes (`keyedHash`, `EMAIL_CREDENTIALS_KEY`). Addresses are matched EXACTLY (Raptor's portal
  uses `ilike`, where a typed `_` or `%` is a wildcard -- worth telling Raptor). Rules and tests:
  `api/_lib/portalRules.ts` (+test). Screens: `src/pages/portal/PortalPage.tsx`, `clients/PortalAccessCard.tsx`.
- **Not tried end to end yet:** it needs the service key, which is Production only. After go-live: invite
  Stephan's own second address on a test client, sign in on a phone, check the code email arrives.
- **Phase 2 ideas (ask Stephan):** site photos and short progress notes written for the client; download
  the quote / invoice PDF; accept a quote from the portal; a message to Urban Haus from the portal.

## Decided and paused (27 Oct 2026, Remus · Handoff 1) -- the supplier-prices idea below has since been built

- **WhatsApp a quote: option 3, the PDF file itself.** Stephan: "send the PDF file itself, that's the
  best one ... like share it" -- then "just pause this for now". So when it is picked up: a WhatsApp
  button on the quote that shares the PDF FILE through the device's share sheet (what `shareQuotePdf`
  in `src/lib/api.ts` already does), not a link to the quote and not WhatsApp's paid business API.
  Raptor's `WhatsAppButton` (opens the chat on the client's cellphone) is the model for the button.
- **Supplier prices for quotes (Stephan's "crawler" idea), under discussion:** find a material near
  the site or another point, within a radius he sets (more than one), compare prices, prefer one
  supplier where he has a discount; buying from the app is a later second part. Nothing built yet.

## Remus · Handoff 1: change requests, copied from Raptor (26 Oct 2026, branch `claude/requests`)

Stephan: *"Raptor built something in where you have like a suggestions thing from the people who's
using the app. Can we copy that exactly?"* Copied from Raptor's newest version (Raptor · Handoff 12,
the Feedback Centre and the build queue, `claude/sales-raptor-review-p1pzx2` at 0370850):
- **The light bulb** in the top bar on every page: what should change (typed or **dictated**), which
  department (Quotes, Projects, Crew & schedule, Money, Clients & mail, Whole system; suggested from
  the page), screenshots or PDFs (shrunk on the device before they are sent). It becomes **R-1, R-2...**
- **Requests** in the sidebar (`/requests`): Overview (last night's review with four tiles, new
  requests waiting), List and Board; each request opens in a **panel from the right** showing who
  asked, the review's reading, the screenshots, and the history. Stephan approves, asks Claude to
  build it, asks a question, assigns it, or declines (with a reason). The person who asked **tests**
  it once released: It works, or Not right yet (back to Approved with what is wrong).
- **The bell** (new to Remus): Raptor's notifications. New requests, decisions, questions and the
  nightly review land there; it re-reads once a minute and when the app comes back into focus.
- Database: `0017_change_requests.sql` (applied live 26 Oct; tables only added, nothing changed).
  Reading needs an active member; only an Administrator moves a request. Tested end to end in a
  rolled-back transaction (send, approve, release, test, every notification), then the number
  counter was reset so the first real request is R-1.
- **The nightly review is scheduled** (Stephan asked, 26 Oct): scheduled task "Remus · nightly
  change-request review" (`trig_013KQ3P3VwozMYLoxsFi9koA`), 01:53 Johannesburg every night, a fresh
  session that runs Job 1 of the skill on `main` (or `claude/requests` until it is live). **The
  Supabase connector has to be attached by Stephan in Scheduled -> Edit** (a session cannot attach
  one) -- without it the run stops and says so. **The builder is still not scheduled.**
- Earlier note: **Not switched on yet: the nightly review and the builder.** They are scheduled Claude sessions
  following `.claude/skills/change-requests/SKILL.md`. Remus has one database and it is live, and
  `main` is live, so the skill's builder only ever pushes a preview branch and marks a request
  "released" with the preview link; going live stays Stephan's "go live". Ask Stephan before
  creating either schedule.
- Tests: `src/lib/changeRequests.test.ts` (Raptor's check as vitest; the department list is held
  against the migration and was seen failing when broken).
- **Brought up to Raptor's newest the same day** (Stephan: "update the recommendations part in Remus to
  the newest on Raptor"; Raptor `claude/sales-raptor-review-p1pzx2` at ad9ea05): one **Open** list
  (new, approved and in development together; it opens there, All last), each row marked with its
  stage and "Needs feedback from <name>"; **questions with options to tick** (2-6, or Other in their
  own words); a note written by Claude is named Claude. `0018_change_request_choices.sql`, applied live.
- **A fault in Raptor's version, fixed here and NOT in Raptor:** Raptor's `change_request_choices`
  policy reads `change_request_events` from inside that table's own insert policy, and Postgres
  refuses every insert into such a table ("infinite recursion detected in policy"), so on Raptor no
  note, question or answer can be added by a person. Remus asks the same question through a definer
  function, `change_request_answers_ok` (end of 0018), proved in a rolled-back transaction. Raptor's
  staging carries the faulty policy (checked read-only, 26 Oct); Stephan was told. When Raptor fixes
  it, copy whatever it does if it differs.

## Find prices, step 1: Remus's own crawler (27 Oct 2026, Remus · Handoff 1, branch `claude/price-crawler`)

Stephan: build our own crawler first, then pure Claude, then a combined version, and compare them.
Step 1 (no AI): `api/prices/search.ts` + `api/_lib/priceCrawl.ts` -- one search page per store per
press (Builders, Leroy Merlin, Cashbuild, BUCO, Plumblink, Build It), products read from JSON-LD,
embedded JSON or microdata, each store's outcome said plainly. Signed-in users POST; a build session
uses `GET ?q=...&key=PRICE_PROBE_KEY` (and `&raw=<store>` to see what a store sent), the key set on
this branch's PREVIEW only. Not yet on any screen. Steps 2 (pure Claude) and 3 (combined) need an
ANTHROPIC_API_KEY in Vercel, which Remus does not have (the slip reader needs it too).

**What the stores said, 27 Oct (from Remus's server in Paris, cdg1):**
- **Cashbuild: works.** `/search?search_query=` (its own JSON-LD names it; `/catalogsearch` is a 404),
  products read as product cards (`data-price` + `product-title`): "close coupled toilet" 7 products,
  "galvanised pipe" 12. **Its prices are per store** and the page defaulted to "Musina | P&L
  Hardware" -- choosing the store (near the site) is still to do.
- **Builders: no.** A React shell behind PerimeterX bot protection; products come from a hidden service.
- **Plumblink: no.** An Angular shell; products come from `api.esolve.co.za` after a session is opened.
- **Build It: no prices online at all.**
- **Leroy Merlin: 403. BUCO: robot check.** Worth one retry from a South African server region
  (Vercel `cpt1`) before giving up -- a foreign address may be part of why.

**The comparison, "close coupled toilet", 27 Oct 05:48 (all six stores):**

| | Stores with prices | Time | Cost |
|---|---|---|---|
| Quick (crawler) | 1 (Cashbuild, 7 items) | ~2 s | free |
| Claude | 4 (Leroy Merlin, Cashbuild, BUCO, Plumblink); Builders pages had no price | 49 s | R7.85 (76k in / 3.6k out tokens, 6 searches) |
| Combined | 5 (Cashbuild by crawler; Builders, Leroy Merlin, BUCO, Plumblink by Claude) | 40 s | R7.34 |

Claude varies run to run (Builders: no prices the first time, its promo listing the second). Cashbuild
disagreed: crawler R989.95 (the page's default branch, Musina) vs Claude R1 209.95 for the same suite --
Cashbuild prices are per branch, so choosing the branch is needed before either is trusted. Combined saves
little while only one store is crawlable; it pays more as the crawler learns more stores. These probe runs
(~R15) are NOT on the credit tile (no signed-in person to record them as).

**Claude searching SWITCHED OFF, 27 Oct (Stephan: "Might as well switch it off. Because 7 Rand to find
one item, that's ridiculous").** The window offers Quick only; the server refuses `claude` and `combined`
unless `FIND_PRICES_CLAUDE=on` is set in Vercel (it is not). The code stays. If it is ever wanted again,
the cheaper plan offered him first: a shared week-long price memory, teaching the crawler more stores
(a Cape Town server region for Leroy Merlin / BUCO; Plumblink's eSolve service), and Claude on its
cheapest model reading search snippets only with 1-2 searches -- estimated under R1, not measured.
The slip reader still uses Claude (the key stays for it).

**Then back on, the cheap way (Stephan: "don't remove Claude search ... find a better alternative").**
Haiku 5.5, search results only (no page opened), 2 searches at most; a 7-day shared memory
(`price_cache`, 0021); store chips; the function moved to Vercel `cpt1` (Cape Town). Measured 27 Oct
06:34, "close coupled toilet", all stores: **R0.44, 20 s** (was R7.85, 49 s) -- prices from Leroy
Merlin, Cashbuild, Plumblink; Builders listed without prices; BUCO and Build It nothing. **From Cape
Town Leroy Merlin still 403s and BUCO still shows a robot check** -- the foreign address was not why.
Cashbuild's default branch moved with the server (R1 209.95 from Cape Town vs R989.95 from Paris):
choosing the branch is still needed. Next asked for: a map and radius around the site (OpenStreetMap
offered first, Google Maps if it misses stores), and a permission email to the stores.

**Built the same day: where a quote shops, and its shopping list.** Each quote has a "Where to shop" card
(0022: `quotes.shop_areas`, `shop_online`): the site plus up to three areas, each with a radius, an
"include online stores (delivery)" switch, and an OpenStreetMap map (`ShopMap.tsx`, leaflet, loaded only
when opened). Branches come from `api/places/nearby.ts` -> `api/_lib/nearbyStores.ts`: Nominatim finds the
address, then searches each chain by name inside the box around the areas (Overpass was the first try:
its three public servers 502'd and timed out from Remus's server). Brooklyn, Pretoria, 10 km, 27 Oct:
Plumblink x3 (2.8 km Maroelana), Cashbuild x2 (8.2 km Silvertondale), Builders Garsfontein (10.2 km);
no Leroy Merlin or BUCO in OpenStreetMap there. Find prices reads the quote's areas: ticks the stores in
reach, says how far, marks the rest "online / delivery". Material lines carry "Buy at" (0020: store, code,
product, page, store price, day seen; internal); the Shopping list groups them by store.
Also: results ranked best-match-first (parts pushed down), Claude one search per store, credit shown in
dollars and rand (fixed R18 guide rate).

**Then Google (Stephan: "It didn't even pick up the address ... it should be linked with Google Maps").**
Why it failed: Q-0011 had no site address saved, so nothing was looked up (and "42 Mackenzie Str" with no
town is not findable). Now `AddressInput` (Google address suggestions as you type, through
`api/places/nearby` { autocomplete }) is on the quote's site address and the shop areas, and with
`GOOGLE_MAPS_API_KEY` set the branches come from Google Places Text Search (`api/_lib/googlePlaces.ts`),
matched on each place's own name. Google is built but **switched off: no key, by Stephan's choice.**

**Then the free way (Stephan: "Isn't there any cheaper way ... do we really need to pay for all of this
stupid little things?" -- "Yes, let's do it the free way").** No Google key, no card:
- Addresses fill in as you type from **Photon** (photon.komoot.io, OpenStreetMap, keyless;
  `api/_lib/photon.ts`), held to South Africa and leaned towards Pretoria. Google's takes over only if
  `GOOGLE_MAPS_API_KEY` is ever set.
- **Settings → My stores** (`my_stores`, 0023, applied live; `settings/MyStoresCard.tsx`): the branches
  Urban Haus shops at, entered once (chain or "another supplier", name, address, notes such as a trade
  discount, favourite star). The point is looked up once on save (`{ geocode }` on api/places/nearby).
  `findNearby` sends them with every look; the server puts them first in their chain, drops a map branch
  of the same chain within 300 m (same shop), and shows ones beyond every area as "further out"
  (`outside`, never counted as in reach by Find prices). Bigger ringed dots on the map, "yours" tags.
- **LIVE since 28 Oct** (Stephan: "Let's go."): `claude/price-crawler` fast-forwarded into `main` at caef187 -- requests, workers & plan, Find prices, map, My stores, shopping list, phone fix.

**Find prices on a phone (28 Oct, Stephan: "you can't search for an item on the phone app").** The window
was laid out for a desktop: three engine cards and six store chips above the search box, so on a phone
the box was at the bottom of the sheet and the results arrived below the screen, under the keyboard.
Now the box is first, the engines are one row (explanation under it), the stores one sideways-scrolling
row, the results are scrolled to and the keyboard put away, and product names wrap to two lines.
Checked in Playwright at iPhone 13 size with the database answered from fixtures (scratch harness, not
committed).

**Find prices on a desktop (28 Oct, Stephan: "it's not completely user-friendly").** Checked at 1440 px
the same way. Changed: the line's button now says "Find prices" in words where the card is wide (a grey
magnifier alone was easy to miss); the search box stays pinned at the top while results scroll; stores
with no prices are one short list with each store's reason, plus "Ask Claude about these too" (re-runs
as Combined) instead of five empty boxes; "Stores · tap one to leave it out"; a plain message when
nothing matched; the "Buy at" boxes say what they are on hover; distances on the map list no longer
break. Preview first, per the rule; live on Stephan's word.

## The crew register and the weekly wage list (28 Oct 2026, branch `claude/price-crawler`)

Stephan: "a certain person is at a certain site ... on a certain day. We need to keep track of that."
A booking is the PLAN; `crew_days` (0024, applied live) is what HAPPENED: one row per person, site and
day, days 1 / 0.5 / 0, with the day rate COPIED at registration (a raise must not reprice past wages).
- `src/lib/crewDays.ts` (+tests in jobScore.test.ts and projectPlan.test.ts): `workedDays` merges the
  two. A register row wins (also when the person was registered on ANOTHER site that day); a booked day
  with no row still counts as "not confirmed". Every labour figure goes through it: project scorecard,
  Plan & crew (`stageActual` now takes CrewSources), the company month, the wage list. The old
  bookings-only `crewCost` is gone.
- `listCrewDays` pages through 1 000-row pages (PostgREST cap) so wages cannot silently drop days.
- Page `/crew` (menu "Crew register", `crew/CrewRegisterPage.tsx`): Day tab (each site, booked people,
  There / Half day / Not there, "Everyone booked was there", add someone unbooked, clear back to the
  booking) and Wages for the week (Mon–Sun up to today, confirmed and unconfirmed days, copy / print).
  Dashboard's Today card links to it.
- Answer to the double-count question: wages come from the register; do not also slip them on a project.
- Checked in Playwright (desktop + iPhone) with fixtures. Preview first; not live.

## Quoted vs actual, and what the company made (28 Oct 2026, branch `claude/price-crawler`)

Stephan: "what was estimated for the project. Did we overquote? ... profit per project, and then we have
expenses, and then overall profit. Overhead expenses". Recommended (1) a per-project scorecard and (2) a
company profit ladder; he said proceed. Point 3 (learning from finished jobs) waits for finished jobs.
- `src/lib/jobScore.ts` (+test): quoted cost by kind vs actual (slips by category + crew booked days to
  today, the Plan & crew sum), and the verdict in words. Finished: >5% over is over, >10% under says
  "you may have quoted high". Running: over already, or spending 15+ points ahead of the calendar. A
  running job's profit is shown as where it is HEADING (rest costs as quoted), not contract − costs so far.
- `projects/JobScorecard.tsx` on the project Overview; the Spent / Gross profit tiles now include crew.
- `src/lib/companyProfit.ts` (+test) and `dashboard/CompanyProfit.tsx`: invoiced (sent, by issue date) −
  job costs (project slips + crew days) = profit from jobs − overheads (slips on no project) = what the
  company made; this month, six months, and overheads as a % of job costs (finished months only) =
  what every quote must add on cost to cover overheads. Says so when no overheads are recorded.
- Dashboard active projects carry a verdict chip and the expected profit (quoted cost from the plan's
  stages, else budget). Same sums as the project page.
- Wages: answered by the crew register (below): labour comes from it, not from slips.
- Checked in Playwright (desktop) with fixture data. Preview first; not live.

## Workers, project plan and profit per stage (26 Oct 2026, branch `claude/workers-and-plan`)

Planning step 2, Stephan's pick. Migration `0016_workers_and_project_plan.sql` (applied live):
`workers` (name, trade, senior/junior, day_cost; NOT logins, unlike Raptor's People, because site
workers never sign in and are paid by the day), `project_stages` (dated, with quoted sell and cost
by kind), `stage_bookings` (worker on a stage for a run of days), `expenses.stage_id`.
- `src/lib/workdays.ts`: SA working days (weekends, public holidays incl. Easter, Sunday → Monday).
- `src/lib/projectPlan.ts`: `stagesFromQuote` (quote plan → dated stages), `stageActual` (slips on
  the stage by category + labour from bookings = day cost × working days up to today),
  `clashesFor` (double bookings). Tests in both.
- Accepting a quote asks for a start date and makes the plan (`planProjectFromQuote` in api.ts).
- Project page tab **Plan & crew** (`projects/PlanTab.tsx`): timeline, stage dates (bookings that
  covered the whole stage follow it), crew per stage with double-booking warnings (allowed after a
  confirm), quoted vs actual per stage, whole-project figures, slips not filed on a stage. The old
  Schedule tab (diary events) is renamed Events.
- **Schedule** page (`schedule/SchedulePage.tsx`): two working weeks, worker × day, red clashes,
  stages with nobody booked. **Workers** page (`workers/WorkersPage.tsx`). Menu + "+ Add".
- Slips and expenses have a Stage picker (`components/StageSelect.tsx`).
- Dashboard Today/Tomorrow show who is on each site.
Labour counts bookings AND labour slips on a stage: book wages or slip them, not both.

## Released 26 Oct, and what is still waiting

**Second release, 26 Oct (Stephan's second "go live"):** everything listed below under "After the
release" up to Remus as a phone app is now on `main` too (scope of work, section cards, simpler
line items, subcontractors, deposit on acceptance, timeline on the quote, number boxes, PDF menu,
the new dashboard, installable phone app). Migrations up to 0015 applied live.

**Live on `main` (26 Oct, Stephan's "go live"):** branch `claude/quote-line-details`, which carries
`claude/remus-skins` too. So these are all live: Settings in Raptor's layout; details under quote
lines with dictation; unit price locked to cost × markup; faster quote sending (photos shrunk);
Print/PDF save first; all client mail filed on the client; planning and profit on the quote
(stages, timeline, labour, management fee, approval); the "Registered for VAT" switch. Migrations
0009–0012 are applied live.

**After the release (26 Oct, on `claude/quote-line-details`, preview first):** section names are
an always-visible box with a pencil (a tap used to open a rename prompt by surprise; renaming onto
an existing section's name is refused, not merged); the line rows lay out by the card's width
(`@container`), so on an iPad the description gets its own row instead of being squeezed to
nothing; and a **Scope of work** summary above the line items (`quotes.scope`, migration 0013,
applied live) with Dictate, printed above the lines on the print view and PDF.

**Simpler line items (26 Oct, same branch):** Stephan: "this all looks very confusing and like a
lot". Line items are pricing only: column titles once; the price per unit sits under the line
total (no Unit price column); move/delete in a ⋯ menu (`RowMenu`); one "+ Add line" (the MAT/LAB/SUB
tag changes the kind). Stage days and start moved into the Plan card beside the timeline
(`QuotePlan.tsx`); the "+ N days" box only shows once a stage hangs off another.

**Subcontractors, deposit on acceptance, hideable details (26 Oct, same branch):** migration
`0014_subcontractors_and_deposit.sql` (applied live). `subcontractors` table + page (menu item and
"+ Add", `subcontractors/SubcontractorsPage.tsx`: name, trade, contacts, usual rate per
day/job/hour/m²/each, VAT no., bank details, notes, 1–5 rating, "no longer used"). A SUB line has
"Done by [subcontractor]" (`quote_items.subcontractor_id`), which fills the cost and unit from
their rate; internal, never printed (the client sees only the description at our price).
`quotes.deposit_pct` (default 50, in Totals). **Accepted** opens `AcceptQuoteModal`: create the
project and/or a DRAFT deposit invoice (deposit % of total excl., VAT at the quote's rate), then
opens the project's Invoices tab. Line details: empty box can be **Hidden**; typed details stay
(Remove asks first).

**Estimated timeline on the quote (26 Oct, same branch):** Stephan wants the plan on the quotation,
always with a clause that it is only an estimate (weather and the like can change it). Migration
`0015_plan_on_quote.sql` (applied live): `quotes.show_plan` (default on; switch in the Plan card)
and `company_settings.plan_disclaimer` (editable in Settings → Quotes & Invoices). Print view
(`PlanBars`) and PDF draw "Estimated timeline" + the clause above Notes/Terms. The PDF has its own
copy of the arithmetic (`api/_lib/quoteSchedule.ts`, since api/ can't import src/);
`src/lib/quoteSchedule.test.ts` holds it equal to `scheduleStages` (checked to fail when broken).

**Dashboard: "what do we have to do?" (26 Oct, same branch):** Stephan wants today, tomorrow,
the next job, open quotes, money in the bank and spending up front. `DashboardPage.tsx` now: a
hero band (greeting, date, jobs on site today, open quotes, next start); Raptor's **Needs
attention** (overdue invoices, expired sent quotes, quotes waiting for approval, expiring this
week, sent a week ago with no answer, draft invoices, bank lines to link, unread mail; late items
first); money tiles (In the bank from the newest statement line with a balance, `loadBankBalances`
in api.ts; owed to us; open quotes = draft + sent not expired; this month); Today / Tomorrow cards
(jobs on site, diary events, project starts and finishes, quotes expiring, invoices due); Next job
to start; later this fortnight; then profit per project, active projects, recent spending. The
live bank account's imported statement has no balance column, so "In the bank" shows a hint.
Restyled the same day after Stephan's "it looks weird": unread email removed from Needs attention;
attention items are tinted tiles (red = late, amber = waiting) with the number, one line, and the
action under it; section headings (What is happening / Money / How the jobs are doing); Today and
Tomorrow cards with a coloured band and coloured time tags by kind; Next job card with its own
band; money tiles with coloured icons, each a link.

**Number boxes (26 Oct, same branch):** `components/ui/NumInput.tsx` replaces `<input type="number">`
on the quote screen and Plan card: it keeps its own text so a leading 0 is dropped as you type
(Stephan got "032"), selects the number on tap so typing replaces it, and draws "R" / "%" inside
the box. The Plan's "+ days" box uses the text keyboard because the iPad number pad has no minus.
26 Oct, Stephan: "throughout the whole application". Every number box now uses `NumInput` (slips,
expenses, project and invoice/payment forms, site diary, Settings, subcontractor rate, mailbox
ports); `allowEmpty` keeps "empty means work it out" where that matters (a slip's VAT, a
subcontractor's rate). Only chart axes still say type="number". Use NumInput for any new box.
Totals rows are label | box | amount so the deposit no longer wraps.

**Sections as cards (26 Oct, same branch):** Stephan couldn't tell sections apart. Each section of
the line items is now its own bordered card with a fold arrow; folded, it shows one summary line
(name, lines, working days, labour/subcontractor, total). "Fold all / Open all" in the card
header. Column titles sit inside each open card. (Delete a line: the line's ⋯ menu.)

**PDF menu (26 Oct, same branch):** the quote's PDF button is a menu (`quotes/PdfMenu.tsx`):
Preview (new tab, as before), Download (`downloadQuotePdf`: an `<a download>` with the server's
file name, so an iPad asks "Download?" and saves to Files → Downloads), and, where the device can
share files, Share or save to Files (`shareQuotePdf`: the share sheet; falls back to a download if
the browser refuses because the PDF took long to build). All three save the quote first.

**Remus as a phone app (26 Oct, same branch):** Stephan asked for Remus on a phone. Not in Raptor;
done as an installable web app (no App Store): `public/manifest.webmanifest` (name, icons,
shortcuts to Snap slip and New quote), iOS meta tags in `index.html`, `public/sw.js` (caches NO app
code, only `offline.html` for a "No connection" page), `vercel.json` rewrites/headers for them
(index.html and sw.js not cached). Chrome reports no installability errors.
`components/layout/UpdateBanner.tsx`: compares the running build's script name with the server's
(on focus and every 5 min) and shows "Remus has been updated · Reload"; also registers the SW.
Phone fixes after checking every main page at 390 px: Settings menu is a dropdown on phones, card
headers wrap, quote line boxes are labelled on phones, Snap slip floats as a round camera button,
Needs attention is two tiles per row, room for the iPhone home bar.
A real App Store / Play Store app (Capacitor wrapper) is possible later; it needs an Apple developer
account (USD 99/yr) and store review.

**Still NOT on `main`:** `claude/mail-picture-store` (mail pictures saved once, Outlook-style;
section below). Migration 0008 is applied live; the code is not merged. It touches different files
except this one. Release with a merge of `origin/main` first, when Stephan says so.

**Next (step 2 of planning):** workers (senior/junior, day cost), accepted quote → dated project
stages from a start date, booking workers on stages, company schedule with double-booking
warnings, Diary entries, project profitability (quoted vs actual per stage).

## All client mail filed on the client (25 Oct 2026, branch `claude/quote-line-details`)

Stephan: "file all the mails under a specific client, so it's all together" (not per project).
Migration `0010_file_mail_on_clients.sql` (applied live 26 Oct after Stephan confirmed all clients are test data; it filed 27 messages):
`file_mail_on_clients(p_user, p_email)` files kept mail whose client-side address (sender for
received, To/Cc for sent) is a contact's or company's email: links the `user_emails` row and adds
the `activities` row the Emails card shows. Runs after every sync (`syncConnection`), from a
trigger when a contact/company is added or its email changes, and once in the migration (dry run
25 Oct: 27 messages, all on test client "Ferman Aanskaf", whose email is Stephan's old address
stephan@bredellferreira.co.za). `unfiled_at`: set by "take off client", the automatic filing skips it.

## Not registered for VAT (26 Oct 2026, branch `claude/quote-line-details`)

Stephan: Urban Haus is not VAT-registered yet, and that "should be there in the settings".
Migration `0012_vat_registered.sql` (applied live; set to false for Urban Haus):
`company_settings.vat_registered`, a tick box in Settings → Quotes & Invoices. When off,
`useVatRate()` returns 0, so new quotes and invoices charge no VAT and slips / bank expenses are
costed at the full amount (unclaimable VAT is cost; the slip reader's VAT figure is ignored). The
connector does the same. A quote at 0% shows a plain Total (no "excl. VAT" / VAT rows) on print,
PDF and email; the editor warns when a quote charges VAT while the company is not registered.
Existing test quotes Q-0001…0005 still carry 15% (test data; Stephan can switch each).

## Planning and profit from the quote, step 1 (25 Oct 2026, branch `claude/quote-line-details`)

Stephan: plan the job from the quote (each part takes N days, starts after/with another, overlaps),
see how long the job takes, price labour, add a management fee, and see the estimated profit
internally before approving the quote. His answers: management fee as its own line on the quote;
labour per worker per day, senior or junior; workers are individuals (step 2).
Migration `0011_quote_planning.sql` (applied live 25 Oct; fee defaults to 0 so live totals are
unchanged, checked on every quote):
- `quote_items.kind` (material/labour/subcontractor), `labour_grade`, unit `day`.
- `quote_stages`: one per section (name '' = General): `duration_days`, `start_mode`
  (start/with/after), `start_ref`, `lag_days`. `scheduleStages` in `src/lib/quoteMath.ts`.
- `quotes.management_fee_pct`, `approved_at/by/total`; `quote_totals` view includes the fee.
- `company_settings`: senior/junior day rates, default markup per kind, default fee.
Screens: each section heading has "Takes N working days · Starts … + N days"; line tag
MAT/LAB/SUB (tap to change); labour lines pick Senior/Junior (sets the day rate); "+ Material /
+ Labour / + Subcontractor"; Plan card (timeline, `QuotePlan.tsx`); Totals card has the fee and an
internal panel (cost by kind, markup, fee, estimated profit, job length, profit per day) and
**Approve** (Administrators). Send / Mark sent need a current approval; `api/quotes/send.ts`
refuses (409) otherwise. Fee shows as "Project management (N%)" on print, PDF and email.
Also: Print and PDF now save first (Stephan's Toilet/Basin were missing from a PDF made before
saving).

**Step 2, next:** workers (senior/junior, day cost), converting an accepted quote into dated
project stages from a start date, booking workers on stages, company schedule with
double-booking warnings, Diary entries, and project profitability (quoted vs actual per stage).

## "Urban House" spelling cleaned out (25 Oct 2026)

Stephan asked for every "Urban House" to become "Urban Haus". The code on every branch already
had none. In the database it was only Settings → Company: name was "Urban House Group" and email
"stephn@urbanhousegroup.com"; changed (with his instruction) to "Urban Haus Group" and
stephan@urbanhausgroup.co.za. Every text column in public and auth was searched; no other
hits. Vercel env EMAIL_FROM is already "Urban Haus Construction <quotes@urbanhausgroup.co.za>".

## Faster quote sending (25 Oct 2026, branch `claude/quote-line-details`)

Stephan: "sending a quote takes super long". Q-0006 had three iPhone photos (7 MB): downloaded
twice, sent twice (in the PDF and attached), uploaded twice (SMTP send + copy to Sent): ~40 MB.
`api/_lib/quoteFiles.ts`: each file downloaded once per request, in parallel, shared by the PDF
and the attachments; JPEG/PNG shrunk with `sharp` to 1800 px on the long side (and turned upright
from the iPhone rotation flag). Originals in Storage untouched; an uploaded client PDF goes as is.

## Unit price locked to cost × markup (25 Oct 2026, branch `claude/quote-line-details`)

Stephan: unit cost and markup are typed, unit price is never typed (0% markup sells at cost).
`applyLineEdit` in `src/lib/quoteMath.ts` always sets price = cost × (1 + markup); the editor
shows the price as text. Old lines priced by hand with no cost open as cost = that price at 0%
(`lockedPriceLine`), so their price doesn't change. The connector's `create_quote` follows the rule.

## Quote line details + dictation (25 Oct 2026, branch `claude/quote-line-details`)

Stephan: on a quote line like "Toilet" he wants to write out what's included ("installation of the
toilet, this, that"), and to talk instead of type, "like in Raptor".
- `quote_items.details` (migration `0009_quote_item_details.sql`): optional longer text. In the
  editor a list-plus icon in the description box opens it; it shows under the line. Printed in
  small grey under the description on the print view, the PDF (`api/_lib/quotePdf.ts`) and
  returned/accepted by the Claude connector (`get_quote`, `create_quote`).
- Dictation copied from Raptor: `src/lib/dictation.ts`, `src/components/ui/Dictate.tsx` (browser
  speech recognition, free, en-ZA / Afrikaans / en-GB, keeps listening through pauses). On every
  line's details box and on the quote Notes.

## Lean Mail (24 Oct 2026) — mail pictures saved once, Outlook-style

Stephan saw Raptor Mail taking up Supabase space. Cause, in both apps: the mail parser turns every
signature logo into base64 inside the stored HTML (Remus: 59 messages = 19 MB). Morning fix (PR #7,
live): pictures taken out of stored mail. Afternoon, Stephan: "save one image somewhere and then always
go and check it and take it back, like Microsoft, and then delete it after 30 days." So (branch
`claude/mail-picture-store`, ported from Raptor S11):
- `api/_lib/mailPictures.ts`: each picture fingerprinted (SHA-256), saved ONCE in the private
  `mail-pictures` bucket + a `mail_pictures` row; stored markup says `cid:remus-pic-<hash>`.
  Saved at sync and when the Mail page asks the mailbox for pictures (which also rewrites the row).
- `src/lib/mailPictures.ts` `fillStoredPictures`: the Mail page draws the logos from the store (kept in
  memory for the visit) and goes to the mailbox only for one the store lacks.
- `expireMailPictures` in the daily sync cron: unused 30 days → deleted; a later open re-saves it.
- Migration `0008_mail_pictures.sql`, applied. Rows cleaned in the morning carry
  `cid:remus-picture-not-kept`; they heal the first time each is opened.
Check it: `select count(*), pg_size_pretty(sum(bytes)) from mail_pictures;`

## Start of every session: check Raptor first (keep this section in every update)

Stephan works on Raptor (`septumusrex69/Sales-Raptor`) every day, and Raptor is the template for
Remus: *"when we build things, build it exactly like Raptor."* So each session starts by seeing
what Raptor gained since the last one:

1. Clone Raptor read-only and list its branches newest first (commands in `CLAUDE.md`). **The
   default branch `Main` is stale (12 Sep 2026); never copy from it.** On 22 Oct the live branch
   was `claude/s10-clients-and-credits`.
2. On the newest branch, read Raptor's `HANDOFF.md` and `git log --since="<date of this file>"`
   to see what shipped.
3. Tell Stephan, in plain language, which new Raptor features would make sense in Remus, and
   which are debt-collection only and don't apply. Build only what he picks.
4. Tick off the Raptor checklist in `CLAUDE.md` as features land, and update the "Raptor last
   checked" line below.

**Raptor last checked:** 4 Nov 2026 (Remus · Handover 8) — Raptor's live branch is now `claude/sales-raptor-review-p1pzx2` (2759a67, Raptor · Handover 16 / S17). New since 6aa89a0: the client portal keeps clients signed in by default and a code no longer forces a new password (7d082d1 -- COPIED into Remus's portal 4 Nov); one skin for everyone with the day's line; portal emails wear the logo. Not for Remus: the debtor portal (S17 parts 1-4, debt collection), the letter of demand builder (Ryno). Worth a look later: `claude/exciting-turing-byyd3w` 55a7520 "test everything with one command, tour the app with a robot, and get told when it breaks" (Remus has no test suite like it). Previous check: 2 Nov 2026 at 6aa89a0.

Before that: 31 Oct 2026 (Remus · Handover 6) — `claude/beautiful-curie-f7deq7` at 1d2f716 (S16: openings, Platinum, portal photographs of the day, Mail Archive, portal passwords); before that 29 Oct — `claude/sales-raptor-review-p1pzx2` at 04947bf, plus
`claude/beautiful-curie-f7deq7` (7a13c74, S16) and `claude/s13-reino-campaigns` (48579a1, Ryno's PR #2, not merged).
New since 524f0c6: **email** (b8f4023: a forward opens at once with the original in an editable box; Backspace
never leaves a dialog; every compose box keeps a draft and Mail gets a Drafts list; a Sent copy that did not file
is said) -- copied in Remus · Handover 6 (item 13 at the top). Not for Remus: clients hand accounts over from the portal
(`portal_handovers`), Ryno's newsletter campaigns (sender addresses, Outlook-style campaign editor, batches, the
Sent sheet) -- newsletter-only, though its Outlook-style editor and per-address signatures could be borrowed later.

Before that: 29 Oct 2026 06:10 (Remus · Handover 5) — `claude/sales-raptor-review-p1pzx2` at 524f0c6
(Raptor S15). Copied: "handover" not "handoff" (CLAUDE.md); a reworded request tells its sender (0029) and the
correction can be dictated. Offered to Stephan, not built: "Big Boss" (only Stephan approves what gets built);
portal phase 2a (client questions, tickets, callbacks; the portal with its own sidebar); two photo skins (Africa,
Forest -- Raptor's photos). Not for Remus: settlement and paid-up letters, account closing, ticket referral.

Before that: 28 Oct 2026 09:10 (Remus · Handoff 5) — `claude/sales-raptor-review-p1pzx2` at ba34728
(Raptor · Handoff 14, S14). Copied: the bell grouped with real times; requests shelves; correcting a request;
the Requests count; the builder's step 0; forward keeps attachments (R-8); search everything; the client
portal phase 1. Asked, not copied: Administrators with/without finance. Not for Remus: written-off fees,
ticket numbers and clocks, the Communications card, Ryno's campaign tables, debtor-only bits of search.

Before that: 27 Oct 2026 05:30 (Remus · Handoff 1) — `claude/sales-raptor-review-p1pzx2` at 093cf14
(Raptor · Handoff 13). Copied: R-numbers kept on one line on Requests. Not needed: H13's "no silent reload
  over typing" (Remus's UpdateBanner never reloads by itself). Not for Remus: written-off account charges.

Before that: 26 Oct 2026 (Remus · Handoff 1) — branch `claude/sales-raptor-review-p1pzx2`
at 0370850 (Raptor · Handoff 12). Copied: change requests, the Feedback Centre, the bell. Raptor's
own rule now is to say "Raptor · Handoff N" / "Remus · Handoff N" on everything (CLAUDE.md here too).
Not for Remus: debtor campaigns from a central mailbox, written-off accounts.

Earlier: 24 Oct 2026 — Raptor S11 · Lean Mail (`claude/s11-lean-mail`) shipped one fix,
already ported here (see "Lean Mail" below). Before that: 23 Oct 2026, branch `claude/s10-clients-and-credits` (newest commit
22 Oct 15:37, "Merge People: employee profiles, pay statements…"). New since 22 Oct:
- **People: employee profiles and pay statements.** Relevant to Remus's planned Workforce phase
  (workers, weekly pay runs, payslips): copy Raptor's People screens when that phase starts.
- Not for Remus: campaign results under Reports, news/marketing opt-in replies, write-off
  reasons, GitHub code-owner rules (debt-collection or marketing specific).

## What Remus is

The management app for **Urban Haus Construction** (Urban **Haus**, never "House"): quotes,
clients, projects, job costing, slip capture, bank reconciliation, diary, finance and client mail.
ZAR, VAT 15%. **Standalone:** it will not be merged into Raptor; it copies Raptor's patterns.

- Repo: `septumusrex69/Remus`. Live: https://remus-xi.vercel.app, deployed by Vercel from `main`.
- Vercel project `remus`, team Team Raptor (`team_NqhNnG5PYU2gClsXdgoQMbOE`).
- Supabase project "Remus", ref `gakebvnwzxhxccgtvfuw`, eu-west-3. Migrations 0001–0006 applied.
- Demo data from 21 Oct (projects UHG-001…005, quotes, expenses, invoices, bank lines `demo-1`…
  `demo-9`). Remove it before real use, when Stephan asks.
- Stephan logs in as `stephan@urbanhausgroup.co.za` (Administrator). His old login
  `stephan@bredellferreira.co.za` (Team member) still exists; ask before removing it.

## Where the work is

**Live on `main`:** everything from the old `remus-e2e-fixes` branch (bug fixes, access control,
invites, branding, quote PDF, Claude connector, speed) plus, from Raptor:
- each person sends from their own mailbox (Settings → My email);
- client emails: an Emails card on every client page, send/reply, daily sync (Vercel Cron
  04:00 UTC, `CRON_SECRET` set) and on Sync, attachments fetched from the mailbox on demand
  (`api/email/{send,sync,attachment}.ts`, `api/_lib/emailSync.ts`, migration 0006).

**Released 23 Oct with Stephan's OK** (branch `claude/laughing-ritchie-bd167j`, preview
https://remus-git-claude-laughing-ritchie-bd167j-team-raptor.vercel.app):
- Raptor's frame in Urban Haus colours: folding sidebar, top bar (search, unread-mail envelope,
  "+ Add"), Raptor's card/button/figure styles and Inter;
- a **Mail** page listing every client email (Inbox / Unread / Sent / All, search, my mailbox or
  the whole team). Email buttons don't work on previews because `SUPABASE_SERVICE_ROLE_KEY` is
  set for Production only.

**Mail page, Raptor's full mailbox (23 Oct):** ported from Raptor's `src/pages/mail/MailPage.tsx`.
- Every message in Inbox, Junk and Sent is kept in `user_emails` (migration 0007, applied live),
  body included (capped at Raptor's limits), visible only to its owner. Blocked senders
  (`mail_blocks`) never become rows.
- Screen: All / Junk / Sent / Blocked tabs with unread counts, search over the whole mailbox,
  Unread only, page sizes, Select for bulk read/unread/junk/delete, list or reading-pane view,
  Raptor's floating action bar (Mark unread, Reply all, Forward, Open client, more…, Reply).
  "File on a client" puts a message on the client's Emails card; mail from known clients is filed
  automatically by the sync. The envelope and the Mail badge now count the whole mailbox.
- Left out on purpose (debt collection only): debtor files, fees, tickets, leads. Not yet ported:
  calendar invites, pictures embedded by cid (signature images), forwarding attachments,
  moving messages between server folders (Junk is a flag in Remus, not a server move).
- Code: `src/pages/build/mail/MailPage.tsx`, `src/lib/mailbox.ts`, `src/lib/emailHtml.ts`,
  `src/components/email/{ReadingPane,EmailViewSwitcher}.tsx`, `src/components/ui/RowMenu.tsx`,
  `api/_lib/emailSync.ts`, `api/email/{send,attachment}.ts`.
- **Read status follows the mailbox (23 Oct):** new mail arrives read if it was already read in
  Outlook or on a phone, and every sync asks the server about messages Remus still shows unread and
  marks read any it has seen (`catchUpReadState` in `api/_lib/emailSync.ts`). One way only.
- **Sync failures are shown, not swallowed (23 Oct):** a red line on the Mail page, and every
  refusal is logged by `api/email/sync`. Check Vercel runtime logs for `[email/sync]` / `[emailSync]`.
- **Use the live link only:** https://remus-xi.vercel.app. On 23 Oct Stephan was on an old
  preview link (`remus-git-…`), where email can't work (the service key is Production only).
  Never send him a preview link without saying clearly that email won't work on it.
- First real sync (23 Oct): Inbox 40, Sent 19, Junk ("INBOX.spambucket" on his server) empty.


**Remus brand and skins (24 Oct, live with Stephan's OK; built on branch `claude/remus-skins`):**
Stephan's brief: "we're operating as Urban Haus, but the app's name is Remus", make it look like his
Remus brand board, and "build the same thing you've done for Raptor with different skins".
- Raptor's skin system copied: `src/lib/themes.ts`, `src/store/ThemeContext.tsx`, the no-flash
  script in `index.html` (storage key `remus.theme`), and an **Appearance** card at the top of
  Settings (Raptor's tile picker). Per person, per device; changes nothing clients receive.
- Seven skins: **Remus** (default: the board), Oxblood, Sage, Blueprint, Steel Teal, Concrete (the
  six colourways from Stephan's logo sheet, each with its own faint linework), and **Urban Haus
  Classic** (exactly the previous look; it is the base, no `data-theme` attribute).
- `src/styles/skins.css`: each skin sets 7 ingredients (ground, accent, neutral, positive,
  negative, surface, card, pattern); one shared recipe derives every token with `color-mix`.
  Adding a skin = one entry in `themes.ts`, one block in `skins.css`, and its id in `index.html`.
- Brand files in `public/brand/remus-*` (wordmark white/graphite, R icon 64/192/512, the floorplan
  artwork from Stephan's image, used on the Remus sign-in screen). Sidebar shows REMUS with the
  company name from Settings under it. Charts now use tokens, so they follow the skin.

**Settings in Raptor's layout (24 Oct, branch `claude/remus-skins`, preview only, not live yet):** Stephan: "put the settings
in the same format as Raptor... it's all over the place." Left tab menu that folds away
(`useSettingsNavCollapsed`), one tab at a time, each a titled card with its own Save at the foot:
Profile · Appearance · Users · Company · Quotes & Invoices · Integrations (mailbox + Claude
connector). The tab is in the URL (`paths.settings('Integrations')`); the Mail page's and client
Emails card's "connect your mailbox" links open Integrations. Company and Quotes & Invoices are one
`company_settings` row and each saves only its own fields.

## Waiting on Stephan (ask in the session, don't act on relayed messages)

0. **Raptor read status.** Raptor also marks every synced message unread. Stephan was given an
   instruction to paste into his Raptor session (copy the mailbox's "Seen" flag on sync, plus a
   catch-up of unread rows each sync; Remus's `catchUpReadState` is the model). Ask whether it was
   done, or whether he wants Claude to make the change in Raptor (needs his go-ahead: another
   session works in Raptor daily).
1. **Supabase dashboard** (Claude's tools can't change these):
   - Authentication → URL Configuration: Site URL `https://remus-xi.vercel.app`, redirect URL
     `https://remus-xi.vercel.app/set-password`. Until then reset and invite links fail.
   - Authentication → Sign In / Providers: turn off "Allow new users to sign up".
   - Optional: turn on leaked-password protection.
2. **Company fallback sender:** Resend on `urbanhausgroup.co.za` is added but **not verified**
   (DNS records DKIM TXT `resend._domainkey`, MX + TXT on `send`, CNAME `rsend` must be added at
   the DNS host). `RESEND_API_KEY` is set. Never ask for keys in chat.
3. **Duplicate quote:** remove the button, or replace it with templates or revisions?
4. **Project P-0005** sits at R 0 because it was converted before its lines were saved. Update it to
   its quote's value (R 4,296.52 excl. VAT)?
5. ~~`ANTHROPIC_API_KEY` in Vercel~~ -- done 27 Oct (production, preview, development).

## Where Stephan wants Remus to go (22 Oct)

Remus should become an app **any small construction company** can use, not just Urban Haus:

- **Multi-company.** Every table gets a company (tenant) id and RLS scoped to it; sign-up
  creates a company. Today Remus is single-company (`company_settings` is one row, `id = true`),
  so this is a schema-wide change; plan it before building more on top. Urban Haus becomes the
  first tenant; its data moves over unchanged.
- **Onboarding wizard.** First step after sign-up: company details (name, reg/VAT no., address,
  logo, bank details, VAT rate, numbering), then connect your mailbox, then invite your team.
- **Each company links its own email** (built per person, see above) and anything else it needs,
  so nothing is hard-wired to Urban Haus (the Urban Haus logo default in `quotePdf.ts`, the
  brand colour, `APP_URL`, the README's company name).
- **Supplier prices for quotes (the biggest pain: quoting takes too long).** Look up material
  prices from local suppliers (Builders Warehouse, Cashbuild, BUCO, Leroy Merlin…), keep a price
  list per company, and fill quote lines from it. Check each supplier's terms first: prefer
  official feeds/APIs or supplier price lists (CSV/PDF the company uploads), and only crawl where
  that's allowed; cache prices with the date and source so a quote shows how fresh each price is.
- **Later: AI buying.** From an accepted quote, build the order per supplier, and eventually
  place it online with a person's approval on every order.

## Next phases (planned, not started; confirm order with Stephan)

1. **Visual refresh (skins done 24 Oct):** still to do from the board: project cards with site photos
   and progress on the dashboard and Projects list, a project workspace hero (photo, phase,
   progress, milestones), and a dark mode.
2. **Workforce:**
   - workers (separate from logins), teams, and scheduling with clash warnings;
   - daily site check-in and attendance, with an audit log;
   - a Site Manager role that can't see money;
   - weekly pay runs: UIF, advances, payslips, bank CSV, and labour booked to projects without
     double-booking.
3. **Project planning** in the style of the Smartsheet templates Stephan shared:
   - per-project plan with WBS phases and tasks, coloured phase bands and a Gantt (drag to
     reschedule), from a construction starter template or the quote's sections;
   - company-wide Gantt with a "Now" panel;
   - dashboard toggled between whole company and one project.

## Notes

- Never send a DROP statement through the Supabase MCP: it waits for a confirmation that never arrives.
- `useLoad(loader, deps, cacheKey)` caches per key. Pass a key for list and detail pages.
- Charts: put new ones in `src/pages/build/components/charts.tsx` and load them through `LazyCharts.tsx`.
