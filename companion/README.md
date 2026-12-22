# Altiora Companion

Daily client companion for active Altiora Wellness coaching clients.

- Live path: `https://altiorawellness.ca/companion/`
- Access list: `companion/clients.js`
- Quote bank: `companion/quotes.js`
- Phase 2 adds a Weekly Summary in History, a Goals tab (daily, monthly, yearly, lifetime), a current-month calendar with Google Calendar and `.ics` export, and optional Listen read-outs. All of this stays on-device in `localStorage`.
- History can download a weekly `.txt` summary and export or restore a full `.json` backup.
- Optional cross-device sync lives in `cloud-config.js`, `cloud-sync.js`, and `supabase-schema.sql`. Leave the Supabase URL and anon key empty to keep the live site local-only.

## Optional cloud sync

1. Create a Supabase project.
2. Run `companion/supabase-schema.sql` in the SQL editor.
3. Paste the project URL and anon key into `companion/cloud-config.js`.
4. Commit and push. Until those keys are present, Companion stays on this device with no sync errors.

Each client is scoped by a SHA-256 hash of email and access code. Direct table access is denied; the app uses the `companion_pull` and `companion_push` functions.

See the pull request for test login details and how to add or revoke client codes.
