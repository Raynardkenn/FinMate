'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { rp, digits, monthStart, monthEnd } from '@/lib/format';

type B = { id: string; category: string; limit_amount: number; spent: number; remaining: number; pct: number; status: 'normal' | 'warning' | 'exceeded'; start_date: string; end_date: string };
const LABEL = { normal: 'Aman', warning: 'Hampir habis', exceeded: 'Melebihi batas' };
const COLOR = { normal: 'var(--success)', warning: 'var(--warning)', exceeded: 'var(--danger)' };

export default function Budgets() {
  const [items, setItems] = useState<B[] | null>(null);
  const [cats, setCats] = useState<{ id: string; name: string }[]>([]);
  const [catId, setCatId] = useState(''); const [limit, setLimit] = useState('');
  const [start, setStart] = useState(monthStart()); const [end, setEnd] = useState(monthEnd());
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);

  async function load() {
    const { data: userData } = await supabase.auth.getUser();

console.log('Logged-in user ID:', userData.user?.id);
console.log('Logged-in email:', userData.user?.email);
    const [b, c] = await Promise.all([
      supabase.from('budget_progress').select('*').order('end_date', { ascending: false }),
      supabase.from('categories').select('id,name').eq('type', 'expense').order('name')]);
    if (b.error || c.error) {
  console.error('Budgets load error:', {
    budgets: b.error,
    categories: c.error
  });

  setError(
    b.error?.message ||
    c.error?.message ||
    'Gagal memuat budget.'
  );
  return;
}
    setItems(b.data.map(x => ({ ...x, limit_amount: Number(x.limit_amount), spent: Number(x.spent), remaining: Number(x.remaining), pct: Number(x.pct) })));
    setCats(c.data);
setCatId(p => p || c.data[0]?.id || '');

console.log('Budget category data:', c.data);
console.log('Budget category error:', c.error);
  }
  useEffect(() => { load(); }, []);

  
async function add(e: React.FormEvent) {
  e.preventDefault();
  setError('');

  const lim = digits(limit);

  if (lim <= 0) {
    return setError('Limit harus lebih dari 0.');
  }

  if (end < start) {
    return setError('Tanggal akhir tidak boleh sebelum tanggal mulai.');
  }

  if (!catId) {
    return setError('Pilih kategori terlebih dahulu.');
  }

  setBusy(true);

  const { data, error } = await supabase
    .from('budgets')
    .insert({
      category_id: catId,
      limit_amount: lim,
      start_date: start,
      end_date: end
    })
    .select();

  if (error) {
    console.error('Gagal menyimpan budget:', {
      message: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code
    });

    setError(error.message);
  } else {
    console.log('Budget berhasil disimpan:', data);
    setLimit('');
    await load();
  }

  setBusy(false);
}

  async function remove(id: string) {
    if (!confirm('Hapus budget ini?')) return;
    const { error } = await supabase.from('budgets').delete().eq('id', id);
    if (error) setError('Gagal menghapus.'); else load();
  }
  return (
    <div className="cols">
      <form className="card" onSubmit={add}>
        <h2 style={{ marginTop: 0 }}>Tambah Budget</h2>
        {error && <div className="alert" role="alert">{error}</div>}
        <div className="field"><label htmlFor="bc">Kategori expense</label>
          <select id="bc" className="input" value={catId} onChange={e => setCatId(e.target.value)} required>
            {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="field"><label htmlFor="bl">Limit (Rp)</label>
          <input id="bl" className="input" inputMode="numeric" value={limit} onChange={e => setLimit(e.target.value)} required /></div>
        <div className="field"><label htmlFor="bs">Mulai</label>
          <input id="bs" type="date" className="input" value={start} onChange={e => setStart(e.target.value)} required /></div>
        <div className="field"><label htmlFor="be">Sampai</label>
          <input id="be" type="date" className="input" value={end} onChange={e => setEnd(e.target.value)} required /></div>
        <button className="btn btn-primary" disabled={busy || !catId}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
      </form>
      <div className="card"><h2 style={{ marginTop: 0 }}>Budget Saya</h2>
        {items === null ? <p className="muted">Memuat…</p> : items.length === 0
          ? <p className="muted">Belum ada budget. Buat budget pertama untuk memantau pengeluaran per kategori.</p>
          : items.map(b => (<div className="row" key={b.id} style={{ alignItems: 'stretch', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <div><strong>{b.category}</strong><div className="muted">{b.start_date} s/d {b.end_date}</div></div>
              <button className="btn" onClick={() => remove(b.id)} aria-label={`Hapus budget ${b.category}`}>Hapus</button></div>
            <div role="progressbar" aria-valuenow={Math.min(b.pct, 100)} aria-valuemin={0} aria-valuemax={100}
              style={{ height: 10, background: 'var(--accent-soft)', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(b.pct, 100)}%`, height: '100%', background: COLOR[b.status] }} /></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span>{rp(b.spent)} / {rp(b.limit_amount)} ({b.pct}%)</span>
              <strong style={{ color: COLOR[b.status] }}>{LABEL[b.status]}</strong></div>
            <div className="muted">{b.remaining >= 0 ? `Sisa ${rp(b.remaining)}` : `Lebih ${rp(-b.remaining)}`}</div>
          </div>))}
      </div>
    </div>);
}
