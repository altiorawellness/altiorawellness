/**
 * Altiora Companion — optional cloud sync keys
 *
 * Leave both values empty to keep the live static site fully local.
 * Paste your Supabase project URL and anon (public) key to turn on sync.
 *
 * The anon key is meant to be public. Row access is limited by the
 * hashed client key and the policies in supabase-schema.sql.
 *
 * Example:
 *   SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
 *   SUPABASE_ANON_KEY: "eyJhbGciOi..."
 */
window.ALTIORA_CLOUD = {
    SUPABASE_URL: "",
    SUPABASE_ANON_KEY: ""
};
