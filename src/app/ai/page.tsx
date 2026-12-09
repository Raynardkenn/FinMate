'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { authFetch } from '@/lib/ai';
import Chat from '@/components/Chat';
import SmartInput from '@/components/SmartInput';

export default function AI() {
  const [pending, setPending] = useState<number | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const count = async () => {
    const { count } = await supabase.from('transactions').select('id', { count: 'exact', head: true }).is('embedding', null);
    setPending(count ?? 0); return count ?? 0;
  };
  async function process() {
    setBusy(true); setError('');
    for (let i = 0; i < 6 && (await count()) > 0; i++) {
      const res = await authFetch('/api/embed').catch(() => null);
      if (!res || !res.ok) { setError('Embedding gagal. Cek GEMINI_API_KEY atau kuota, lalu coba lagi.'); break; }
    }
    await count(); setBusy(false);
  }
  useEffect(() => { count().then(n => { if (n > 0) process(); }); }, []); // eslint-disable-line
  const showCard = busy || error || (pending ?? 0) > 0;
  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 760 }}>
      <Chat />
      <SmartInput />
      {showCard ? (
        <div className="card"><h3 style={{ marginTop: 0 }}>Menyiapkan pencarian AI</h3>
          {error && <div className="alert" role="alert">{error}</div>}
          <p className="muted">{busy ? 'Memproses transaksi baru…' : `${pending} transaksi belum bisa dicari AI.`}</p>
          <button className="btn" onClick={process} disabled={busy}>{busy ? 'Memproses…' : 'Proses sekarang'}</button></div>
      ) : pending === 0 && <p className="muted">✓ Semua transaksi sudah bisa dicari AI.</p>}
    </div>);
}
