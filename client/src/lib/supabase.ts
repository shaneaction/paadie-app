import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

let supabase: SupabaseClient;

if (supabaseUrl && supabaseAnonKey) {
  supabase = createClient(supabaseUrl, supabaseAnonKey);
} else {
  console.warn(
    "Supabase not configured: VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is missing. Auth features will be unavailable."
  );
  supabase = null as unknown as SupabaseClient;
}

export { supabase };
