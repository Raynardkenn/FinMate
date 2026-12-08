'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import AppShell from './AppShell';

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session && path !== '/login') router.replace('/login');
      else if (data.session && path === '/login') router.replace('/');
      else setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      if (!s && path !== '/login') router.replace('/login');
    });
    return () => sub.subscription.unsubscribe();
  }, [path, router]);
  if (path === '/login') return <>{children}</>;
  if (!ready) return <div style={{ padding: 24 }}>Memuat…</div>;
  return <AppShell>{children}</AppShell>;
}
