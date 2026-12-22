import { createClient } from '@supabase/supabase-js';

// YOUR Supabase project (ref: crukkzfwqnmsauvhyhdc).
// Env vars (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY on Vercel) win when set,
// so deployments can point anywhere — the fallbacks below keep local dev and
// the current production build working even if env vars are missing.
const FALLBACK_URL = 'https://crukkzfwqnmsauvhyhdc.supabase.co';
const FALLBACK_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNydWtremZ3cW5tc2F1dmh5aGRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIzOTYyMjEsImV4cCI6MjA5Nzk3MjIyMX0.fKbYp_crM0Jg5VoELA34CPUciOB83EgAQivK0ycXIEA';

const env = import.meta.env as Record<string, string | undefined>;

const url = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || FALLBACK_URL;
const key = env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || FALLBACK_ANON_KEY;

export const supabaseUrl = url;
export const supabaseKey = key;

export const supabase = createClient(url, key, {
  auth: { persistSession: false }
});
export default supabase;
