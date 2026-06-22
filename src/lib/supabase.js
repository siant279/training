import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

function createSupabaseClient() {
  if ((!url || !key) && import.meta.env.MODE === 'test') {
    return createClient('http://localhost:54321', 'test_anon_key');
  }
  if (!url || !key) {
    throw new Error(
      'Missing Supabase env vars. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in `.env`.'
    );
  }
  return createClient(url, key);
}

export const supabase = createSupabaseClient();

export function getSupabaseFunctionsUrl() {
  if (!url) return '';
  return `${url.replace(/\/$/, '')}/functions/v1`;
}

export async function invokeFunction(name, options = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${getSupabaseFunctionsUrl()}/${name}`, {
    method: options.method || 'POST',
    headers: {
      Authorization: `Bearer ${session?.access_token || ''}`,
      'Content-Type': 'application/json',
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || res.statusText);
  return json;
}
