/*
  SEXYSIX setup:
  - Keep PREVIEW_MODE true while exploring the design.
  - For a private live site, add your Supabase project URL + anon key,
    set PREVIEW_MODE to false, and provision only the six approved accounts.
  - Add a GIPHY API key to enable GIF search (the picker requests PG-rated GIFs).
*/
window.SEXYSIX_CONFIG = {
  PREVIEW_MODE: true,
  SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
  SUPABASE_ANON_KEY: "YOUR_SUPABASE_ANON_KEY",
  GIPHY_API_KEY: "YOUR_GIPHY_API_KEY"
};
