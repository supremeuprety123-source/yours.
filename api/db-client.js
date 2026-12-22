import { createClient } from '@supabase/supabase-js';
import { triggerRestore } from './db-wake.js';

// Server-side Supabase client for /api/sync.
// Uses whichever env vars Vercel provides; the URL falls back to YOUR project
// (crukkzfwqnmsauvhyhdc) so this never silently points at a wrong/stale project.
// Key: service role if set (server-only), otherwise the anon key — works because
// RLS is disabled on all YOURS tables (single-user app, PIN is on-device only).
const supabaseUrl =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://crukkzfwqnmsauvhyhdc.supabase.co';

const supabaseKey =
  (process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY !== 'PLACEHOLDER_ADD_YOUR_SERVICE_ROLE_KEY' &&
    process.env.SUPABASE_SERVICE_ROLE_KEY) ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseKey) {
  console.error('[api/db-client] No Supabase key in env — set SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel');
}

const supabase = createClient(supabaseUrl, supabaseKey || 'missing-key', {
  global: {
    fetch: async (url, options) => {
      const res = await fetch(url, options);
      if (!res.ok && res.status >= 500) triggerRestore();
      return res;
    },
  },
});

export default supabase;
