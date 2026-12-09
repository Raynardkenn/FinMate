'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { rp } from '@/lib/format';

type Tx = { type: string; amount: number; occurred_on: string; description: string | null; categories: { name: string } | null; wallets: { name: string } | null };
type Bud = { id: string; category: string; limit_amount: number; spent: number; pct: number; status: 'normal' | 'warning' | 'exceeded'; start_date: string; end_date: string };
type Data = { bal: number; txs: Tx[]; buds: Bud[] };

const BCOLOR = { normal: 'var(--success)', warning: 'var(--warning)', exceeded: 'var(--danger)' };
const CATCOL = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const p2 = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const short = (n: number) => n >= 1e9 ? `${+(n / 1e9).toFixed(1)}M` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}jt` : n >= 1e3 ? `${Math.round(n / 1e3)}rb` : String(Math.round(n));

function Delta({ cur, prev, upIsGood }: { cur: number; prev: number; upIsGood: boolean }) {
  if (prev === 0 && cur === 0) return <span className="delta flat">– vs bulan lalu</span>;
  if (prev === 0) return <span className="delta flat">Baru bulan ini</span>;
  const pct = ((cur - prev) / prev) * 100;
  if (Math.abs(pct) < 0.05) return <span className="delta flat">0% vs bulan lalu</span>;
  const good = (pct > 0) === upIsGood;
  return <span className={`delta ${good ? 'good' : 'bad'}`}>{pct > 0 ? '↑' : '↓'} {Math.abs(pct).toFixed(1)}% <span style={{ fontWeight: 500, opacity: .8 }}>vs bulan lalu</span></span>;
}

export default function Dashboard() {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { (async () => {
    const now = new Date();
    const from = ymd(new Date(now.getFullYear(), now.getMonth() - 5, 1));
    const [w, t, b] = await Promise.all([
      supabase.from('wallet_balances').select('balance').eq('is_active', true),
      supabase.from('transactions').select('type,amount,occurred_on,description,categories(name),wallets(name)')
        .gte('occurred_on', from).order('occurred_on', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('budget_progress').select('*').order('end_date', { ascending: false })]);
    if (w.error || t.error) return setError('Gagal memuat data.');
    const today = ymd(now);
    const buds = (b.data ?? []).map((x: any) => ({ ...x, limit_amount: Number(x.limit_amount), spent: Number(x.spent), pct: Number(x.pct) }))
      .filter((x: Bud) => x.start_date <= today && x.end_date >= today) as Bud[];
    setD({
      bal: w.data.reduce((a, x) => a + Number(x.balance), 0),
      txs: (t.data as unknown as Tx[]).map(x => ({ ...x, amount: Number(x.amount) })), buds });
  })(); }, []);

  if (error) return <div className="alert" role="alert">{error}</div>;
  if (!d) return (<div className="dash"><div className="grid"><div className="skel" /><div className="skel" /><div className="skel" /></div><div className="skel" style={{ height: 300 }} /></div>);

  const now = new Date();
  const key = (dt: Date) => `${dt.getFullYear()}-${p2(dt.getMonth() + 1)}`;
  const curK = key(now), prevK = key(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const sumBy = (k: string, ty: string) => d.txs.filter(x => x.type === ty && x.occurred_on.startsWith(k)).reduce((a, x) => a + x.amount, 0);
  const inc = sumBy(curK, 'income'), exp = sumBy(curK, 'expense'), pInc = sumBy(prevK, 'income'), pExp = sumBy(prevK, 'expense');
  const net = inc - exp, pNet = pInc - pExp;

  const stats = [
    { l: 'Total Balance', v: d.bal, c: <span className="delta flat">Semua wallet aktif</span>, ic: 'M4 7a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v1H6a2 2 0 0 0 0 4h14v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z' },
    { l: 'Income', v: inc, c: <Delta cur={inc} prev={pInc} upIsGood />, ic: 'M12 19V5M6 11l6-6 6 6' },
    { l: 'Expenses', v: exp, c: <Delta cur={exp} prev={pExp} upIsGood={false} />, ic: 'M12 5v14M6 13l6 6 6-6' },
    { l: 'Net bulan ini', v: net, c: <Delta cur={net} prev={pNet} upIsGood />, ic: 'M4 17l5-5 4 4 7-8' },
  ];

  const months = Array.from({ length: 6 }, (_, i) => { const dt = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { k: key(dt), label: MONTHS[dt.getMonth()] }; })
    .map(m => ({ ...m, inc: sumBy(m.k, 'income'), exp: sumBy(m.k, 'expense') }));
  const maxV = Math.max(...months.flatMap(m => [m.inc, m.exp]), 1);
  const ticks = [1, .75, .5, .25, 0].map(f => short(maxV * f));

  const byCat = new Map<string, number>();
  d.txs.filter(x => x.type === 'expense' && x.occurred_on.startsWith(curK)).forEach(x => { const n = x.categories?.name ?? 'Lainnya'; byCat.set(n, (byCat.get(n) ?? 0) + x.amount); });
  const sorted = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 5); const rest = sorted.slice(5).reduce((a, [, v]) => a + v, 0);
  const slices = rest > 0 ? [...top, ['Lainnya', rest] as [string, number]] : top;
  const R = 62, C = 2 * Math.PI * R; let off = 0;

  const recent = d.txs.slice(0, 5);

  return (
    <div className="dash">
      <div className="toolbar"><span className="pill">{MONTHS[now.getMonth()]} {now.getFullYear()}</span></div>

      <div className="grid">{stats.map(s => (
        <div className="card stat" key={s.l}>
          <div className="stat-top"><span className="t">{s.l}</span>
            <span className="stat-ico"><svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={s.ic} /></svg></span></div>
          <div className="v">{rp(s.v)}</div>{s.c}
        </div>))}
      </div>

      <div className="dash-mid">
        <div className="card">
          <div className="card-head"><h2>Money flow</h2>
            <div className="legend"><span><i style={{ background: 'var(--c1)' }} />Income</span><span><i style={{ background: 'var(--c3)' }} />Expense</span><span>6 bulan terakhir</span></div></div>
          <div className="chart">
            <div className="chart-y" aria-hidden="true">{ticks.map((t, i) => <span key={i}>{t}</span>)}</div>
            <div className="chart-plot" style={{ ['--n' as string]: months.length }} role="img"
              aria-label={`Grafik pemasukan dan pengeluaran 6 bulan terakhir. ${months.map(m => `${m.label}: income ${rp(m.inc)}, expense ${rp(m.exp)}`).join('; ')}`}>
              {months.map(m => (
                <div className="chart-col" key={m.k} title={`${m.label}: income ${rp(m.inc)} · expense ${rp(m.exp)}`}>
                  <div className="bar inc" style={{ height: `${(m.inc / maxV) * 100}%` }} />
                  <div className="bar exp" style={{ height: `${(m.exp / maxV) * 100}%` }} />
                  <span className="chart-x">{m.label}</span></div>))}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h2>Pengeluaran per kategori</h2></div>
          {slices.length === 0 ? <div className="empty">Belum ada pengeluaran bulan ini.</div> : (
            <div className="donut-wrap">
              <div className="donut">
                <svg width="170" height="170" viewBox="0 0 170 170" aria-hidden="true">
                  <circle cx="85" cy="85" r={R} fill="none" stroke="var(--accent-soft)" strokeWidth="22" />
                  {slices.map(([n, v], i) => { const len = (v / exp) * C; const el = (
                    <circle key={n} cx="85" cy="85" r={R} fill="none" stroke={CATCOL[i % CATCOL.length]} strokeWidth="22"
                      strokeDasharray={`${Math.max(len - 2, 0)} ${C}`} strokeDashoffset={-off} />); off += len; return el; })}
                </svg>
                <div className="donut-c"><span>Total bulan ini</span><b>{rp(exp)}</b></div>
              </div>
              <ul className="cat-list">{slices.map(([n, v], i) => (
                <li key={n}><i style={{ background: CATCOL[i % CATCOL.length] }} /><span>{n}</span><em>{Math.round((v / exp) * 100)}%</em></li>))}</ul>
            </div>)}
        </div>
      </div>

      <div className="dash-bot">
        <div className="card">
          <div className="card-head"><h2>Transaksi terbaru</h2><Link className="link" href="/transactions">Lihat semua ›</Link></div>
          {recent.length === 0 ? (<div className="empty">Belum ada transaksi.<br /><Link className="link" href="/transactions">Catat transaksi pertama</Link></div>) : (<>
            <div className="tx-head" aria-hidden="true"><span>Tanggal</span><span>Nominal</span><span>Deskripsi</span><span>Wallet</span><span>Kategori</span></div>
            {recent.map((t, i) => (
              <div className="tx-row" key={i}>
                <span className="c-date muted">{t.occurred_on}</span>
                <strong className={`c-amt ${t.type}`}>{t.type === 'income' ? '+' : '−'} {rp(t.amount)}</strong>
                <span className="c-name name"><span className={`tx-dot ${t.type}`} aria-hidden="true">{t.type === 'income' ? '↓' : '↑'}</span><span>{t.description || t.categories?.name}</span></span>
                <span className="c-method muted">{t.wallets?.name}</span>
                <span className="c-cat">{t.categories?.name}</span>
              </div>))}
          </>)}
        </div>

        <div className="card">
          <div className="card-head"><h2>Budget aktif</h2><Link className="link" href="/budgets">Kelola ›</Link></div>
          {d.buds.length === 0 ? (<div className="empty">Belum ada budget aktif.<br /><Link className="link" href="/budgets">Buat budget</Link></div>)
            : d.buds.slice(0, 4).map(b => (
              <div className="bud" key={b.id}>
                <div className="bud-top"><b>{b.category}</b><span className="muted">{rp(b.spent)} / {rp(b.limit_amount)}</span></div>
                <div className="track" role="progressbar" aria-label={`Budget ${b.category}`} aria-valuenow={Math.min(b.pct, 100)} aria-valuemin={0} aria-valuemax={100}>
                  <div className="fill" style={{ width: `${Math.min(b.pct, 100)}%`, background: BCOLOR[b.status] }}>{b.pct}%</div></div>
              </div>))}
        </div>
      </div>
    </div>);
}
