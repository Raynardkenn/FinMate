'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

// Financial Goals sengaja TIDAK ada (ditunda). Tidak ada tombol mati di UI.
const NAV = [
  { href: '/', label: 'Dashboard' }, { href: '/transactions', label: 'Transactions' },
  { href: '/wallets', label: 'Wallets' }, { href: '/budgets', label: 'Budgets' },
  { href: '/ai', label: 'AI Assistant' }, { href: '/settings', label: 'Settings' },
];
const TITLES: Record<string, string> = Object.fromEntries(NAV.map(n => [n.href, n.label]));

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [quick, setQuick] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => setOpen(false), [path]);

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Navigasi utama">
        <div className="logo">FinMate</div>
        <nav className="nav">
          {NAV.map(n => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? 'page' : undefined}>{n.label}</Link>
          ))}
        </nav>
      </aside>
      <div>
        <header className="header">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button className="btn menu-btn" aria-label="Buka menu" onClick={() => setOpen(!open)}>☰</button>
            <h1 style={{ fontSize: 22, margin: 0 }}>{TITLES[path] ?? 'FinMate'}</h1>
          </div>
          <div style={{ display: 'flex', gap: 8, position: 'relative' }}>
            <select className="btn" aria-label="Tema" value={theme} onChange={e => setTheme(e.target.value as any)}>
              <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
            </select>
            <button className="btn btn-primary" onClick={() => setQuick(!quick)} aria-expanded={quick}>+ Quick Add</button>
            {quick && (
              <div className="card" role="menu" style={{ position: 'absolute', right: 0, top: 52, width: 220, zIndex: 10 }}>
                <Link className="btn" onClick={() => setQuick(false)} style={{ display: "block", marginBottom: 8 }} href="/transactions">Manual Entry</Link>
                <Link className="btn" onClick={() => setQuick(false)} style={{ display: "block" }} href="/ai">AI Smart Input</Link>
              </div>
            )}
          </div>
        </header>
        <main className="main">{children}</main>
      </div>
    </div>
  );
}
