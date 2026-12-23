const SUPABASE_URL = "https://pzzuckzpspxyaspfkzxr.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Yq4tq8p4Xvsv4idy4QV4Jg_79aUHx6P";

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);