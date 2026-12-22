/**
 * Altiora Companion — optional cloud sync keys
 *
 * Leave both values empty to keep Companion fully local.
 * The live site uses the public Supabase project URL and anon key below.
 *
 * The anon key is meant to be public. Row access is limited by the
 * hashed client key and the policies in supabase-schema.sql.
 *
 * Example:
 *   SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
 *   SUPABASE_ANON_KEY: "eyJhbGciOi..."
 */
window.ALTIORA_CLOUD = {
    SUPABASE_URL: "https://ibxdhowfbiwxcpcagooj.supabase.co",
    SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlieGRob3dmYml3eGNwY2Fnb29qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4MjY4NDcsImV4cCI6MjExMzQwMjg0N30.hWYBNFl7XBNTtCamKPSIYRu7Fe9mjWU7bbEo3Rmw9T4"
};
