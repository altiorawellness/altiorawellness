# Altiora Companion

Daily client companion for active Altiora Wellness coaching clients.

- Live path: `https://altiorawellness.ca/companion/`
- Access list: `companion/clients.js`
- Quote bank: `companion/quotes.js`
- Daily 60-second guidance from Ben: `companion/guidance.js`
- Ben can publish a live audio or video clip from the Administrator screen; members see that clip when one is published.
- Phase 2 adds a Weekly Summary in History, a Goals tab (daily, monthly, yearly, lifetime), a current-month calendar with Google Calendar and `.ics` export, and optional Listen read-outs. All of this stays on-device in `localStorage`.
- History can download a weekly `.txt` summary and export or restore a full `.json` backup.
- Cross-device sync lives in `cloud-config.js`, `cloud-sync.js`, and `supabase-schema.sql`. The live site uses the public Supabase project URL and anon key in `cloud-config.js`.

## Cloud sync

1. Create a Supabase project.
2. Run `companion/supabase-schema.sql` in the SQL editor.
3. Paste the project URL and anon key into `companion/cloud-config.js`.
4. Commit and push. Empty keys keep Companion on this device with no sync errors.

Each client is scoped by a SHA-256 hash of email and access code. Direct table access is denied; the app uses the `companion_pull` and `companion_push` functions.

See the pull request for test login details and how to add or revoke client codes.
