# Court agenda (أجندة القضايا)

Web app for one lawyer, used mainly on an iPhone. Arabic, right-to-left. Priorities: professional, well organized, very quick to add and find cases, never overwhelming.

## Current state
Plain HTML, CSS and JavaScript, no build step: `index.html` (markup, styles), `app.js`, `config.js` (Supabase URL and publishable key), `schema.sql`, `sharing.sql` + `sharing-2.sql` (run in that order after schema.sql; both already run on the live project 2026-12-26), `vendor/supabase.js` (supabase-js, pinned copy).
With `config.js` empty the app is a demo that saves on the device. Filled in, it needs an email and password.
- Design goal from the owner: extremely tidy, not oversimplified. One card design everywhere, one main action per page, three fixed buttons at the bottom (agenda, search, new case), "رجوع" on every sheet. Styles are in `style.css`
- Agenda: one-week strip that opens to a month when its name is tapped, with hearing counts, and the selected day's hearings grouped in one card per court (court order = first hearing time). Each hearing is two lines: time, "المدعي ضد المدعى عليه" (client in blue), then المطلوب
- Look (owner's choice, 2026-12-26): pale blue, Noto Kufi Arabic. The word إنابة is hidden everywhere at the owner's request; the naaba field is still saved. Wording: on the agenda day the button is "إضافة جلسة" (pick a case by typing a party name); inside a case it is "إضافة تأجيل" (next date of that case). Never mix them
- Add, edit and delete cases (with undo); add a hearing or postponement
- Main daily flow (asked for by the owner): case details are entered once; to postpone, open the new date, type a party name or case number, pick the case, and only the required action is typed
- Search by case number (own box, asked for as very important) or party name; results show every matching case with all its hearings and actions. الهيئة القضائية, court, status and dates are under "بحث متقدم"
- Arabic search normalization (أ/ا, ة/ه, ى/ي, Arabic digits) in `norm()`
- Login, password reset, change password, sign out. Each account has a name and an optional اللقب (e.g. م.) in `profiles`, asked at sign-up and editable in حسابي
- Sharing (asked for by the owner): "مشاركة جلسات اليوم" on a day shares that day's own hearings, for all courts or one chosen court (`sharing-2.sql`, run on live 2026-12-26), with another registered lawyer by email. The colleague gets a line at the top of his agenda ("شاركك … جلسات <day>", tap to open that day). He sees those cases with all details, marked "من أجندة …", read-only except "إضافة تأجيل" (RPC `add_shared_session`, adds `by`/`byId` to the hearing; shown as "أضافها …"). The share stays until the owner taps إيقاف. For unregistered lawyers: "طباعة أو PDF" prints a one-page sheet of the day grouped by court (print CSS, `#sheet`)
- Sign-up screen, shown only while sign-ups are on in Supabase
- Court suggestions: the first ten came from the owner, the rest from the 56-court guide on momanilaw.com (December 2026), not checked against the official directory

Tested in Chromium at 390px wide: the demo mode, the login flow against a mock of the Supabase API, and `schema.sql` in a local Postgres with two users. The full flow also passed against the real Supabase project on the live site. Not yet tested: a real iPhone, a real reset email.

The public claude.ai prototype is an older single-file version kept for demos.

## Data model
Case: `id, created, plaintiff, defendant, clientSide (plaintiff | defendant | ''), type (نوع الدعوى), court, judge (labelled "الهيئة القضائية": the owner says it is the same as the judge; may hold several names), opponentLawyer (وكيل الخصم), number, status (جارية | منتهية), notes, sessions[]`. At least one party is required.
Hearing: `date (YYYY-MM-DD), time (HH:MM, optional), note (الإجراء المطلوب), naaba (إنابة, boolean), by/byId (only when a colleague added it)`
Cases from the first prototype have `name, client, opponent` instead of parties; they still display and search.
The owner is a Sharia lawyer. His paper diary line is: date, plaintiff / defendant (client underlined), "ق." judge (= الهيئة القضائية), case name, required action, (opposing counsel); a star means إنابة.
One case has many hearings. Never duplicate a case for a postponement.
`sample: true` marks demo cases. `panel` existed for a few minutes on 2026-12-26; it is still shown and searched if present.

Storage: `cases (user_id, id, data jsonb)`; the whole case, hearings included, is saved in one write. `load()` gets own rows plus rows shared with this account (kept apart in `shared`). `profiles (user_id, name, title)` and `shares (owner, colleague, day, emails)` come from `sharing.sql`; if they are missing the app works without sharing. Schema changes must only add things: real cases are stored now.
The owner app reloads when it comes back to the foreground, so a colleague's postponement is not overwritten by a stale copy.

## Going online
1. Create the Supabase project and run `schema.sql` once.
2. Let the lawyer create an account, then turn off sign-ups in Supabase; the button disappears by itself. Set the minimum password length to 10.
3. Set the Site URL and redirect URL to the hosted address, or reset links will not come back to the app.
4. Password reset emails to people outside the Supabase team need custom SMTP.
5. Put the URL and publishable key in `config.js`, and repeat the two-account test on the real project.
6. Host over HTTPS, then test on an iPhone, including Add to Home Screen.
7. Before real cases: add export and restore. The free plan has no automatic backups and pauses after about a week of low activity.

## Rules
- Never commit real case data, passwords or the Supabase service-role/secret key. Only the public (anon/publishable) key may be in the page, and only with row level security on.
- The page has a strict Content-Security-Policy: no inline scripts, and connections only to Supabase.
- Keep the design and Arabic wording. Optional fields stay folded away.

## Later, only if asked
Secretary accounts, file attachments, reminders.

Membership (`membership.sql`, run after `sharing-2.sql`; run on the live project 2026-12-26): anyone may sign up and browse an empty agenda (the example cases were removed 2026-12-30: people could take the names for real), only members may save cases or share days; the database enforces it. Receiving a shared day is free. The user pays by CliQ and enters the payer name, a picture of the transfer is optional (`membership-2.sql`: shrunk on the device, only admins can open it, deleted when the request is resolved). The 24-hour note promises an email only when `join.email` is true. Accounts in `admins` get a "الطلبات" page to activate or decline. Price, CliQ name and support number are in `config.js` (`join`). `functions/notify-member` emails the lawyer on activation (Brevo; secrets live only in Supabase; `join.email: true` once deployed). Everyone who has an account when the SQL runs stays active for free. Never put admin emails or keys in this repo.

Language: formal standard Arabic everywhere (owner's request, 2026-12-26). Requests start with "يُرجى", results with "تم" or "تعذّر"; no dialect, no casual phrasing. Keep the lawyer's own legal terms.

Installable (PWA): `manifest.webmanifest`, `icon*.png`, install button on the login page and in حسابي. No service worker, so it needs the internet.

Tests (outside the repo): PGlite RLS tests for schema.sql + sharing.sql, and a two-lawyer browser test against a fake Supabase backed by PGlite.

Deleting: a colleague cannot delete shared cases. If the owner deletes a case or a hearing, it disappears for the colleague too (same row, no copies).

Accounts (owner's choice, 2026-12-29): username and password only, no email or SMS, so nothing is verified. A username is stored in Supabase as `<username>@agenda.invalid` (reserved domain, can never receive mail), so "Confirm email" must stay OFF in Supabase. Accounts from before keep signing in with their email, typed in the same field. Sharing is by username. Sign-up asks for the four-part Arabic name and the password twice. There is no self-service reset for username accounts: the project owner resets the password in Supabase. Login has "البقاء مسجَّل الدخول" (on by default; off = the session is in sessionStorage only, `vault` in app.js). An earlier phone/email version with codes is on the local branch `phone-email-backup`. An optional Jordanian phone number (contact only, unverified, never used for login) is kept in `user_metadata.phone`, not in `profiles`, so colleagues cannot read it; `contact-phone.sql` (run on live 2026-12-29) shows it to admins in الطلبات, and the app works without it.

The bottom bar holds الأجندة, البحث, قضية, الزملاء, (الطلبات for admins) and حسابي. "تواصل معنا" (call and WhatsApp) on login, حسابي and the membership window uses `join.support`. The login page is navy with gold scales and a gavel (`scales-gold.svg`, own drawing, option 4 chosen by the customer 2026-12-29) and the form in a card; the same drawing (`scales.svg`) sits faintly behind the agenda pages, hidden behind search results because they are not on cards.

Updates: an installed app stays open on old code, so `freshen()` in app.js compares the `?v=` numbers with the server each time the app is shown and reloads once if they differ (never while a dialog is open or something is typed). Bumping `?v=` on every release is what triggers it.

Form notes: one short note under each section heading, never under single fields (owner found scattered notes messy). حسابي uses the same four name boxes as sign-up; `splitName()` spreads the stored single name over them, and an old shorter name only has to be completed when it is edited.

Accepting a share (`accept-share.sql`, run on live 2026-12-29): a new share is `pending` and shows the colleague only the owner's name, day and court, with قبول / رفض at the top of the agenda; the database hides the cases until it is `accepted`. Older shares stay accepted. Stopping keeps the row as `stopped` (no access) so the "الزملاء" tab can list everyone the user has shared with, both ways, with the hearings of each day. Accounts whose name is not four-part get a reminder line at the top of the agenda until completed (not blocking).

New-case form (customer, 2026-12-29): one hearing only, "مسح الحقول" (second tap confirms), required fields with a red star: both parties, client side, number, type, court, panel, date (`REQ` in app.js). Cases saved before without them stay editable; a filled required field cannot be emptied.

Extra names (user, 2026-12-30, replaces the version that depended on the case type): under "تفاصيل إضافية" two tick boxes, "إضافة محكّمين" (`arbiter1`, `arbiter2`) and "إضافة خبراء" (`expert1`, `expert2`), for every case; each shows two optional boxes when ticked. Unticking and saving removes the names.

Type suggestions (user, 2026-12-30): there is no fixed list for نوع الدعوى; it offers only what this account has used in its own cases, newest first (`myTypes()`; `typeAt` is set when an existing case changes type).

Closing a case (customer, 2026-12-30): "قضية منتهية" in the case details opens "تاريخ فصل القضية" and saves `status: منتهية` + `closed` (YYYY-MM-DD); then the button is "إعادة فتح القضية". The edit form shows the date only while the status is منتهية.

New case starts with a choice (customer, 2026-12-30): "إضافة قضية" or "إضافة قضية تنفيذية" (`kind: 'execution'`: no الهيئة القضائية; "الجلسة الإجرائية (إن وجدت)" is a tick box, and only when ticked are the date and time shown, both then required; without it the case has no hearing and is found through search; the court list gets ' / تنفيذ' on every court without a '/'; shown as "تنفيذية" on cards, details, print and searchable).

Drop-downs: iOS shows a native `<datalist>` only as three words above the keyboard, so inputs use `data-list="<datalist id>"` and the list `#drop` in app.js (tap, type to filter, arrows).

الإجراء المطلوب keeps its fixed list (`ACTIONS`), with the account's own actions above it, newest first (`myActions()`; hearings carry `at`, the time the action was written).

PDF copy (user, 2026-12-30): "حفظ نسخة PDF" in حسابي prints all own cases and hearings to `#sheet` (print dialog, save as PDF). Read-only: nothing can be restored from it. Privacy page: dialog `#privacy`, opened from sign-up and حسابي; its promises must stay true when the app changes.

Sign-up (user, 2026-12-30): the phone number is required (also when saving حسابي). "قرأت شروط الاستخدام والخصوصية وأوافق عليها" opens the terms (`#privacy`) and is only ticked by the button at their end; the version date `TERMS` is saved in `user_metadata.terms`. Change `TERMS` when the text changes. Fees are not refundable unless the request is declined (in the terms and the membership window). Accounts from before were not asked to agree.

Credit line (user, 2026-12-30): "تصميم وتطوير: م. بشرى الحوامدة" and "© 2026 أجندة القضايا الشرعية. جميع الحقوق محفوظة" at the bottom of the login page and حسابي only, never on printed sheets.

Who sees what (user, 2026-12-31): colleagues read only the first and family name and اللقب (`profiles.name`). The four-part name (`full`) and the phone are in `user_metadata`; only an admin sees them, in الطلبات (`admin-full-name.sql`). The reminder line to complete name and phone was removed. All live accounts and cases were deleted on 2026-12-31 for a fresh start.
