import { createBrowserClient } from '@supabase/ssr';
// Hanya publishable/anon key di browser. Keamanan data dijaga RLS di database.
export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
