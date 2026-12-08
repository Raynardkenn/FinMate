'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { rp, monthStart } from '@/lib/format';

export default function Dashboard() {
  const [s, setS] = useState<{ bal: number; inc: number; exp: number } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { (async () => {
    const [w, t] = await Promise.all([
      supabase.from('wallet_balances').select('balance').eq('is_active', true),
      supabase.from('transactions').select('type,amount').gte('occurred_on', monthStart())]);
    if (w.error || t.error) return setError('Gagal memuat data.');
    const sum = (ty: string) => t.data.filter(x => x.type === ty).reduce((a, x) => a + Number(x.amount), 0);
    setS({ bal: w.data.reduce((a, x) => a + Number(x.balance), 0), inc: sum('income'), exp: sum('expense') });
  })(); }, []);
  if (error) return <div className="alert" role="alert">{error}</div>;
  if (!s) return <p className="muted">Memuat…</p>;
  const stats: [string, number][] = [['Total Balance', s.bal], ['Income bulan ini', s.inc], ['Expenses bulan ini', s.exp]];
  return (<div className="grid">{stats.map(([l, v]) => (
    <div className="card" key={l}><div className="muted">{l}</div><div style={{ fontSize: 26, fontWeight: 700 }}>{rp(v)}</div></div>))}</div>);
}
