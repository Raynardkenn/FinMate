'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { rp, today, digits } from '@/lib/format';
import { embedPending } from '@/lib/ai';

type Opt = { id: string; name: string; type?: string };
type Tx = { id: string; type: string; amount: number; occurred_on: string; description: string | null; wallets: { name: string } | null; categories: { name: string } | null };

export default function Transactions() {
  const [txs, setTxs] = useState<Tx[] | null>(null);
  const [wallets, setWallets] = useState<Opt[]>([]); const [cats, setCats] = useState<Opt[]>([]);
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [walletId, setWalletId] = useState(''); const [catId, setCatId] = useState('');
  const [amount, setAmount] = useState(''); const [date, setDate] = useState(today());
  const [desc, setDesc] = useState(''); const [merchant, setMerchant] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);

  async function load() {
    const [t, w, c] = await Promise.all([
      supabase.from('transactions').select('id,type,amount,occurred_on,description,wallets(name),categories(name)')
        .order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).limit(100),
      supabase.from('wallets').select('id,name').eq('is_active', true).order('name'),
      supabase.from('categories').select('id,name,type').order('name')]);
    if (t.error || w.error || c.error) {
  console.error('Transactions load error:', {
    transactions: t.error,
    wallets: w.error,
    categories: c.error
  });

  setError(
    t.error?.message ||
    w.error?.message ||
    c.error?.message ||
    'Gagal memuat data.'
  );
  return;
}
    setTxs((t.data as unknown as Tx[]).map(x => ({ ...x, amount: Number(x.amount) })));
    setWallets(w.data);
setCats(c.data);

console.log('Wallet data:', w.data);
console.log('Category data:', c.data);
console.log('Category error:', c.error);
    setWalletId(p => p || w.data[0]?.id || '');
  }
  useEffect(() => { load(); }, []);
  const typeCats = cats.filter(c => c.type === type);
  useEffect(() => { setCatId(typeCats[0]?.id ?? ''); }, [type, cats]); // eslint-disable-line

  async function add(e: React.FormEvent) {
    e.preventDefault(); setError('');
    const amt = digits(amount);
    if (amt <= 0) return setError('Nominal harus lebih dari 0.');
    setBusy(true);
    const { error } = await supabase.from('transactions').insert({
      type, wallet_id: walletId, category_id: catId, amount: amt, occurred_on: date,
      description: desc.trim() || null, merchant: merchant.trim() || null });
    if (error) setError('Gagal menyimpan transaksi.'); else { setAmount(''); setDesc(''); setMerchant(''); await load(); embedPending(); }
    setBusy(false);
  }
  async function remove(id: string) {
    if (!confirm('Hapus transaksi ini?')) return;
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (error) setError('Gagal menghapus.'); else load();
  }
  return (
    <div className="cols">
      <form className="card" onSubmit={add}>
        <h2 style={{ marginTop: 0 }}>Tambah Transaksi</h2>
        {error && <div className="alert" role="alert">{error}</div>}
        {wallets.length === 0 && txs !== null && <div className="alert">Buat wallet dulu di halaman Wallets.</div>}
        <div className="field"><label htmlFor="tt">Jenis</label>
          <select id="tt" className="input" value={type} onChange={e => setType(e.target.value as 'expense' | 'income')}>
            <option value="expense">Expense (pengeluaran)</option><option value="income">Income (pemasukan)</option></select></div>
        <div className="field"><label htmlFor="tw">Wallet</label>
          <select id="tw" className="input" value={walletId} onChange={e => setWalletId(e.target.value)} required>
            {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
        <div className="field"><label htmlFor="tc">Kategori</label>
          <select id="tc" className="input" value={catId} onChange={e => setCatId(e.target.value)} required>
            {typeCats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="field"><label htmlFor="ta">Nominal (Rp)</label>
          <input id="ta" className="input" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} required /></div>
        <div className="field"><label htmlFor="td">Tanggal</label>
          <input id="td" type="date" className="input" value={date} onChange={e => setDate(e.target.value)} required /></div>
        <div className="field"><label htmlFor="ts">Deskripsi</label>
          <input id="ts" className="input" value={desc} onChange={e => setDesc(e.target.value)} maxLength={120} placeholder="mis. kopi susu" /></div>
        <div className="field"><label htmlFor="tm">Merchant (opsional)</label>
          <input id="tm" className="input" value={merchant} onChange={e => setMerchant(e.target.value)} maxLength={60} /></div>
        <button className="btn btn-primary" disabled={busy || !walletId || !catId}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
      </form>
      <div className="card"><h2 style={{ marginTop: 0 }}>Riwayat</h2>
        {txs === null ? <p className="muted">Memuat…</p> : txs.length === 0
          ? <p className="muted">Belum ada transaksi. Catat transaksi pertama kamu.</p>
          : txs.map(t => (<div className="row" key={t.id}>
            <div><strong>{t.description || t.categories?.name}</strong>
              <div className="muted">{t.occurred_on} · {t.categories?.name} · {t.wallets?.name}</div></div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <strong className={t.type}>{t.type === 'income' ? '+' : '−'} {rp(t.amount)}</strong>
              <button className="btn" onClick={() => remove(t.id)} aria-label="Hapus transaksi">Hapus</button></div></div>))}
      </div>
    </div>);
}
