# Court agenda (أجندة القضايا)

Web app for one lawyer, used mainly on an iPhone. Arabic, right-to-left. Priorities: professional, well organized, very quick to add and find cases, never overwhelming.

## Current state
`index.html` is a working prototype: plain HTML, CSS and JavaScript, no build step.
- Agenda: month calendar with hearing counts, and the selected day's hearings
- Add, edit and delete cases (with undo); add a hearing or postponement
- Search by name, judge, court, number, status and hearing date range
- Arabic search normalization (أ/ا, ة/ه, ى/ي, Arabic digits) in `norm()`
- Outside Claude it saves to localStorage only

Tested in Chromium at 390px wide with localStorage. Not yet tested: a real iPhone, online saving.

## Data model
Case: `id, created, plaintiff, defendant, clientSide (plaintiff | defendant | ''), type (اسم الدعوى), court, judge, opponentLawyer (وكيل الخصم), number, status (جارية | منتهية), notes, sessions[]`. At least one party is required.
Hearing: `date (YYYY-MM-DD), time (HH:MM, optional), note (الإجراء المطلوب), naaba (إنابة, boolean)`
Cases from the first prototype have `name, client, opponent` instead of parties; they still display and search.
The owner is a Sharia lawyer. His paper diary line is: date, plaintiff / defendant (client underlined), judge, case name, required action, (opposing counsel); a star means إنابة.
One case has many hearings. Never duplicate a case for a postponement.
`sample: true` marks demo cases.

## Next: online version (proposed, confirm with the owner first)
1. Supabase database and login. Replace only the storage block in `index.html` (marked التخزين). The rest uses `store.put(case)`, `store.del(id)` and the `cases` array.
2. Tables `cases` and `hearings`, each with an owner `user_id`. Enable row level security on both, so a user can reach only their own rows. Test this with two accounts.
3. Create the lawyer's account by hand and disable public sign-up.
4. Add export and restore of all cases: Supabase's free plan has no automatic backups and pauses after about a week of low activity.
5. Deploy to static hosting over HTTPS, then test on an iPhone, including Add to Home Screen.

## Rules
- Never commit real case data, passwords or the Supabase service-role/secret key. Only the public (anon/publishable) key may be in the page, and only with row level security on.
- Remove the `window.claude` storage code once Supabase works.
- Keep the design and Arabic wording. Optional fields stay folded away.

## Later, only if asked
More users (secretary, other lawyers), file attachments, reminders.
