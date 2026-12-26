# أجندة القضايا الشرعية

An Arabic, right-to-left court diary for Sharia lawyers. It works in any browser, on phones and computers.

**Live:** https://dinasouros.github.io/court-agenda/

- A week or month calendar with the number of hearings per day; each day lists its hearings grouped by court
- Cases with both parties (client marked), case type, court, judicial panel (الهيئة القضائية), opposing counsel, case number and status
- One case keeps all its hearings and required actions; a postponement is added to the same case
- Search by case number or party name, plus advanced search by panel, court, status and date
- Share a day's hearings (all courts or one court) with another lawyer, who can add postponements; or print the day as a sheet / PDF
- Accounts with email and password; each lawyer only sees their own cases and what is shared with them

## How it is built

Plain HTML, CSS and JavaScript with no build step (`index.html`, `style.css`, `app.js`). Data and accounts are in [Supabase](https://supabase.com) (Postgres with row-level security). `vendor/supabase.js` is a pinned copy of supabase-js.

With an empty `config.js` the app runs as a demo that saves to the device only.

## Setup

1. Create a Supabase project.
2. In its SQL editor run, in this order: `schema.sql`, `sharing.sql`, `sharing-2.sql`, `membership.sql`, `membership-2.sql`.
3. Put the project URL and its publishable (anon) key in `config.js`. Never put the service-role key in this repository.
4. Serve the folder with any static host (this one uses GitHub Pages).

`functions/notify-member` is an optional Supabase Edge Function that emails a lawyer when their membership is activated; its secrets are set in Supabase, not here.

## License

© 2027 Dinasouros. All rights reserved; see [LICENSE](LICENSE). supabase-js is MIT ([notice](vendor/LICENSE-supabase-js)). Fonts (Noto Kufi Arabic) are loaded from Google Fonts under the SIL Open Font License.
