import { supabase } from './supabase';
export async function authFetch(url: string, body: object = {}) {
  const { data } = await supabase.auth.getSession();
  return fetch(url, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify(body) });
}
export const embedPending = () => authFetch('/api/embed').catch(() => null);
