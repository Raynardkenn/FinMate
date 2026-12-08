'use client';
import { useRef, useState } from 'react';
import { authFetch } from '@/lib/ai';
import { rp } from '@/lib/format';

type Msg = { role: 'user' | 'assistant'; text: string; matches?: { id: string; description: string | null; merchant: string | null; amount: number; occurred_on: string; similarity: number }[]; used?: string[] };
const EXAMPLES = ['untuk budgeting makanan sisa berapa?', 'kapan terakhir jajan kopi?', 'pengeluaran saya bulan ini apa saja?'];

export default function Chat() {
  const [msgs, setMsgs] = useState<Msg[]>([]); const [q, setQ] = useState(''); const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);

  async function send(text: string) {
    if (!text.trim() || loading) return;
    const next: Msg[] = [...msgs, { role: 'user', text }];
    setMsgs(next); setQ(''); setError(''); setLoading(true);
    const res = await authFetch('/api/chat', { messages: next.map(m => ({ role: m.role, text: m.text })) }).catch(() => null);
    if (!res || !res.ok) setError('Gagal menjawab. Mungkin kuota gratis sedang penuh, coba lagi sebentar.');
    else { const j = await res.json(); setMsgs([...next, { role: 'assistant', text: j.reply || 'Maaf, saya tidak punya jawaban.', matches: j.matches, used: j.used }]); }
    setLoading(false); setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  }
  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Asisten FinMate</h2>
      <p className="muted">Tanya apa saja soal budget, pengeluaran, atau transaksi. Angka dihitung dari database, bukan ditebak AI.</p>
      {msgs.length === 0 && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {EXAMPLES.map(x => <button key={x} className="btn" onClick={() => send(x)}>{x}</button>)}</div>}
      <div aria-live="polite" style={{ display: 'grid', gap: 12, marginBottom: 12 }}>
        {msgs.map((m, i) => (
          <div key={i} style={{ justifySelf: m.role === 'user' ? 'end' : 'start', maxWidth: '88%' }}>
            <div style={{ padding: '10px 14px', borderRadius: 14, whiteSpace: 'pre-wrap',
              background: m.role === 'user' ? 'var(--accent)' : 'var(--accent-soft)', color: m.role === 'user' ? 'var(--on-accent)' : 'var(--text)' }}>{m.text}</div>
            {m.matches && m.matches.length > 0 && <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>
              Transaksi yang ditemukan:{m.matches.map(t => <div key={t.id}>• {t.occurred_on} {t.description || t.merchant} {rp(Number(t.amount))} (skor {t.similarity.toFixed(2)})</div>)}</div>}
            {m.used && m.used.length > 0 && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Data dari: {[...new Set(m.used)].join(', ')}</div>}
          </div>))}
        {loading && <div className="muted">Mengetik…</div>}
        <div ref={end} />
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <form onSubmit={e => { e.preventDefault(); send(q); }} style={{ display: 'flex', gap: 8 }}>
        <input className="input" aria-label="Pesan" value={q} onChange={e => setQ(e.target.value)} maxLength={300} placeholder="Tulis pertanyaan…" />
        <button className="btn btn-primary" disabled={loading || !q.trim()}>Kirim</button></form>
    </div>);
}
