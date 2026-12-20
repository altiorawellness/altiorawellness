/**
 * Altiora Companion — client access list
 *
 * This site is static (GitHub Pages), so the gate lives in this file.
 * Anyone who can read the public source can see these codes. Treat them as
 * invite keys for paying clients, not as bank-level passwords.
 *
 * How to manage access
 * 1. Add a client: copy a block below, set name, email, and a unique code.
 * 2. Change a code: edit the `code` value and tell the client the new one.
 * 3. End access: delete that client's block (or comment it out).
 * 4. Save, commit, and push to main. GitHub Pages updates in a minute or two.
 *
 * Matching is case-insensitive for email and code. The name is used in the
 * greeting; a close spelling is enough.
 *
 * Demo login for review (replace or remove before sharing widely):
 *   Name:  Test Client
 *   Email: client@altiorawellness.ca
 *   Code:  ALTIORA-DEMO
 *
 * Ben's review login (short code for phone testing):
 *   Name:  Ben
 *   Email: info@altiorawellness.ca
 *   Code:  BEN1
 */
window.ALTIORA_CLIENTS = [
  {
    name: "Test Client",
    email: "client@altiorawellness.ca",
    code: "ALTIORA-DEMO"
  },
  {
    name: "Ben",
    email: "info@altiorawellness.ca",
    code: "BEN1"
  }
];
