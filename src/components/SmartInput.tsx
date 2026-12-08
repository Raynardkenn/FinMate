'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { authFetch, embedPending } from '@/lib/ai';
import { rp, digits } from '@/lib/format';

type Cat = { id: string; name: string; type: 'income' | 'expense' };
type D = { on: boolean; type: 'income' | 'expense'; amount: string; occurred_on: string; description: string; merchant: string; category_id: string };

export default function SmartInput() {
  const [text, setText] = useState(''); const [drafts, setDrafts] = useState<D[] | null>(null);
  const [cats, setCats] = useState<Cat[]>([]); const [wallets, setWallets] = useState<{ id: string; name: string }[]>([]);
  const [walletId, setWalletId] = useState(''); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [ok, setOk] = useState('');

  useEffect(() => { (async () => {
    const [c, w] = await Promise.all([supabase.from('categories').select('id,name,type').order('name'),
      supabase.from('wallets').select('id,name').eq('is_active', true).order('name')]);
    if (c.data) setCats(c.data as Cat[]); if (w.data) { setWallets(w.data); setWalletId(w.data[0]?.id ?? ''); }
  })(); }, []);

  async function read() {
    setError(''); setOk(''); setBusy(true); setDrafts(null);
    const res = await authFetch('/api/parse', { text }).catch(() => null);
    if (!res || !res.ok) setError('Gagal membaca catatan. Coba lagi atau perpendek teksnya.');
    else {
      const j = await res.json();
      if (!j.drafts.length) setError('Tidak ada transaksi yang terdeteksi di catatan itu.');
      else setDrafts(j.drafts.map((d: D & { amount: number }) => ({ ...d, on: true, amount: String(d.amount) })));
    }
    setBusy(false);
  }
  const upd = (i: number, p: Partial<D>) => setDrafts(ds => ds!.map((d, k) => k === i ? { ...d, ...p } : d));

  async function save() {
    const rows = drafts!.filter(d => d.on);
    if (!walletId) return setError('Pilih wallet dulu.');
    if (rows.some(d => digits(d.amount) <= 0)) return setError('Ada nominal yang belum valid.');
    setBusy(true); setError('');
    const { error } = await supabase.from('transactions').insert(rows.map(d => ({
      wallet_id: walletId, category_id: d.category_id, type: d.type, amount: digits(d.amount),
      occurred_on: d.occurred_on, description: d.description || null, merchant: d.merchant || null })));
    if (error) setError('Gagal menyimpan transaksi.');
    else { setOk(`${rows.length} transaksi tersimpan.`); setDrafts(null); setText(''); embedPending(); }
    setBusy(false);
  }
  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>AI Smart Input</h2>
      <p className="muted">Paste catatan bebas. AI membuat <strong>draf</strong>, kamu cek dulu sebelum disimpan.</p>
      {error && <div className="alert" role="alert">{error}</div>}
      {ok && <div className="alert ok">{ok}</div>}
      <div className="field"><label htmlFor="si">Catatan</label>
        <textarea id="si" className="input" rows={4} maxLength={2000} value={text} onChange={e => setText(e.target.value)}
          placeholder={'mis.\nkemarin beli kopi 28rb di Kopi Kenangan\ntadi ojek ke kampus 20rb\nterima uang saku 1,5jt'} /></div>
      <button className="btn btn-primary" onClick={read} disabled={busy || !text.trim()}>{busy && !drafts ? 'Membaca…' : 'Baca catatan'}</button>
      {drafts && <div style={{ marginTop: 16 }}>
        <div className="field"><label htmlFor="sw">Simpan ke wallet</label>
          <select id="sw" className="input" value={walletId} onChange={e => setWalletId(e.target.value)}>
            {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
        {drafts.map((d, i) => (
          <div className="row" key={i} style={{ flexDirection: 'column', alignItems: 'stretch', opacity: d.on ? 1 : 0.5 }}>
            <label><input type="checkbox" checked={d.on} onChange={e => upd(i, { on: e.target.checked })} /> Simpan transaksi ini
              {digits(d.amount) > 0 && <strong style={{ marginLeft: 8 }}>{rp(digits(d.amount))}</strong>}</label>
            <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))' }}>
              <select className="input" aria-label="Jenis" value={d.type} onChange={e => { const t = e.target.value as 'income' | 'expense';
                upd(i, { type: t, category_id: cats.find(c => c.type === t)?.id ?? d.category_id }); }}>
                <option value="expense">Expense</option><option value="income">Income</option></select>
              <select className="input" aria-label="Kategori" value={d.category_id} onChange={e => upd(i, { category_id: e.target.value })}>
                {cats.filter(c => c.type === d.type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <input className="input" aria-label="Nominal" inputMode="numeric" value={d.amount} onChange={e => upd(i, { amount: e.target.value })} />
              <input className="input" aria-label="Tanggal" type="date" value={d.occurred_on} onChange={e => upd(i, { occurred_on: e.target.value })} />
              <input className="input" aria-label="Deskripsi" value={d.description} onChange={e => upd(i, { description: e.target.value })} />
              <input className="input" aria-label="Merchant" value={d.merchant} onChange={e => upd(i, { merchant: e.target.value })} placeholder="Merchant" /></div>
          </div>))}
        <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={save} disabled={busy || !drafts.some(d => d.on)}>
          {busy ? 'Menyimpan…' : `Simpan ${drafts.filter(d => d.on).length} transaksi`}</button>
      </div>}
    </div>);
}
