'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { rp, digits } from '@/lib/format';

type W = { id: string; name: string; type: string; balance: number };
export default function Wallets() {
  const [items, setItems] = useState<W[] | null>(null);
  const [name, setName] = useState(''); const [type, setType] = useState('cash'); const [init, setInit] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);

  async function load() {
    const { data, error } = await supabase.from('wallet_balances').select('id,name,type,balance').eq('is_active', true).order('name');
    if (error) setError('Gagal memuat wallet.'); else setItems(data.map(w => ({ ...w, balance: Number(w.balance) })));
  }
  useEffect(() => { load(); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    const { error } = await supabase.from('wallets').insert({ name: name.trim(), type, initial_balance: digits(init) });
    if (error) {
  console.error('Gagal menyimpan wallet:', error);
  setError(error.message);
} else {
  setName('');
  setInit('');
  await load();
}
    setBusy(false);
  }
  async function remove(id: string) {
    if (!confirm('Hapus wallet ini?')) return;
    const { error } = await supabase.from('wallets').delete().eq('id', id);
    if (error) setError('Wallet tidak bisa dihapus karena sudah punya transaksi.'); else load();
  }
  return (
    <div className="cols">
      <form className="card" onSubmit={add}>
        <h2 style={{ marginTop: 0 }}>Tambah Wallet</h2>
        {error && <div className="alert" role="alert">{error}</div>}
        <div className="field"><label htmlFor="wn">Nama</label>
          <input id="wn" className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={40} /></div>
        <div className="field"><label htmlFor="wt">Tipe</label>
          <select id="wt" className="input" value={type} onChange={e => setType(e.target.value)}>
            <option value="cash">Cash</option><option value="bank">Bank</option><option value="e-wallet">E-Wallet</option><option value="other">Lainnya</option></select></div>
        <div className="field"><label htmlFor="wi">Saldo awal (Rp)</label>
          <input id="wi" className="input" inputMode="numeric" value={init} onChange={e => setInit(e.target.value)} placeholder="0" /></div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
      </form>
      <div className="card"><h2 style={{ marginTop: 0 }}>Wallet Saya</h2>
        {items === null ? <p className="muted">Memuat…</p> : items.length === 0
          ? <p className="muted">Belum ada wallet. Tambahkan wallet pertama kamu di samping.</p>
          : items.map(w => (<div className="row" key={w.id}>
            <div><strong>{w.name}</strong><div className="muted">{w.type}</div></div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <strong>{rp(w.balance)}</strong>
              <button className="btn" onClick={() => remove(w.id)} aria-label={`Hapus ${w.name}`}>Hapus</button></div></div>))}
      </div>
    </div>);
}
