'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type IconName = 'dashboard' | 'transactions' | 'wallets' | 'budgets' | 'ai' | 'settings';
const P: Record<IconName, string> = {
  dashboard: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  transactions: 'M7 7h13M7 7l3-3M7 7l3 3M17 17H4M17 17l-3-3M17 17l-3 3',
  wallets: 'M4 7a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v1H6a2 2 0 0 0 0 4h14v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 13h2',
  budgets: 'M12 3a9 9 0 1 0 9 9h-9zM15 3.5A9 9 0 0 1 20.5 9H15z',
  ai: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
};
export function Icon({ name, d }: { name?: IconName; d?: string }) {
  return (<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d ?? P[name as IconName]} /></svg>);
}
const SUN = 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z';
const MOON = 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z';
const AUTO = 'M3 5h18v11H3zM8 20h8M12 16v4';
const PLUS = 'M12 5v14M5 12h14';

// Financial Goals sengaja TIDAK ada (ditunda). Tidak ada tombol mati di UI.
const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: 'Dashboard', icon: 'dashboard' }, { href: '/transactions', label: 'Transactions', icon: 'transactions' },
  { href: '/wallets', label: 'Wallets', icon: 'wallets' }, { href: '/budgets', label: 'Budgets', icon: 'budgets' },
  { href: '/ai', label: 'AI Assistant', icon: 'ai' }, { href: '/settings', label: 'Settings', icon: 'settings' },
];
const TITLES: Record<string, string> = Object.fromEntries(NAV.map(n => [n.href, n.label]));
type Theme = 'light' | 'dark' | 'system';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [quick, setQuick] = useState(false);
  const [theme, setTheme] = useState<Theme>('system');
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user; if (!u) return;
      const email = u.email ?? '';
      setUser({ name: (u.user_metadata?.full_name as string) || email.split('@')[0] || 'Kamu', email });
    });
  }, []);

  const first = user?.name.split(' ')[0];
  const isHome = path === '/';
  const title = isHome ? `Halo, ${first ?? 'Kamu'}!` : TITLES[path] ?? 'FinMate';
  const sub = isHome ? 'Waktu yang pas untuk mengatur keuanganmu' : null;
  const themes: [Theme, string, string][] = [['light', 'Light', SUN], ['dark', 'Dark', MOON], ['system', 'System', AUTO]];

  return (
    <div className="shell">
      <div className={`backdrop ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Navigasi utama">
        <div className="logo"><span className="logo-mark">F</span>FinMate</div>
        <nav className="nav">
          {NAV.map(n => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? 'page' : undefined}><Icon name={n.icon} />{n.label}</Link>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="theme-toggle" role="group" aria-label="Tema">
            {themes.map(([k, label, d]) => (
              <button key={k} type="button" aria-label={label} title={label} aria-pressed={theme === k} onClick={() => setTheme(k)}><Icon d={d} /></button>
            ))}
          </div>
        </div>
      </aside>
      <div style={{ minWidth: 0 }}>
        <header className="header">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button className="btn menu-btn" aria-label="Buka menu" onClick={() => setOpen(!open)}>☰</button>
            <div><h1>{title}</h1>{sub && <p className="sub">{sub}</p>}</div>
          </div>
          <div className="header-actions">
            <button className="btn btn-primary" onClick={() => setQuick(!quick)} aria-expanded={quick}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon d={PLUS} />Quick Add</button>
            {user && (<div className="userchip"><span className="avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
              <div><b>{user.name}</b><small>{user.email}</small></div></div>)}
            {quick && (
              <div className="card" role="menu" style={{ position: 'absolute', right: 0, top: 56, width: 220, zIndex: 10, padding: 12 }}>
                <Link className="btn" onClick={() => setQuick(false)} style={{ display: 'block', marginBottom: 8 }} href="/transactions">Manual Entry</Link>
                <Link className="btn" onClick={() => setQuick(false)} style={{ display: 'block' }} href="/ai">AI Smart Input</Link>
              </div>
            )}
          </div>
        </header>
        <main className="main">{children}</main>
      </div>
    </div>
  );
}
