'use client';
import { useEffect, useRef, useState } from 'react';
import { authFetch } from '@/lib/ai';
import { rp } from '@/lib/format';

type Match = { id: string; description: string | null; merchant: string | null; amount: number; occurred_on: string; similarity: number };
type Msg = { role: 'user' | 'assistant'; text: string; matches?: Match[]; used?: string[] };
const EXAMPLES = ['untuk budgeting makanan sisa berapa?', 'kapan terakhir jajan kopi?', 'pengeluaran saya bulan ini apa saja?'];

export default function Chat() {
  const [msgs, setMsgs] = useState<Msg[]>([]); const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false); const [status, setStatus] = useState(''); const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs, status]);

  async function send(text: string) {
    if (!text.trim() || loading) return;
    const history: Msg[] = [...msgs, { role: 'user', text }];
    setMsgs([...history, { role: 'assistant', text: '' }]); setQ(''); setError(''); setLoading(true); setStatus('Menghubungi AI…');
    const patch = (p: Partial<Msg>) => setMsgs(ms => ms.map((m, i) => i === ms.length - 1 ? { ...m, ...p } : m));
    const fail = () => { setMsgs(ms => ms.filter((m, i) => !(i === ms.length - 1 && !m.text))); setError('Gagal menjawab. Mungkin kuota gratis sedang penuh, coba lagi sebentar.'); };
    let acc = '';
    try {
      const res = await authFetch('/api/chat', { messages: history.map(m => ({ role: m.role, text: m.text })) });
      if (!res.ok || !res.body) throw new Error('http');
      const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n'); buf = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          let ev; try { ev = JSON.parse(line); } catch { continue; }
          if (ev.t === 'status') setStatus(ev.v);
          else if (ev.t === 'text') { acc += ev.v; setStatus(''); patch({ text: acc }); }
          else if (ev.t === 'done') patch({ matches: ev.matches, used: ev.used });
          else if (ev.t === 'error') throw new Error('ai');
        }
      }
      if (!acc) patch({ text: 'Maaf, saya tidak punya jawaban.' });
    } catch { if (acc) setError('Jawaban terputus. Coba kirim ulang pertanyaannya.'); else fail(); }
    setLoading(false); setStatus('');
  }
  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Asisten FinMate</h2>
      <p className="muted">Tanya apa saja soal budget, pengeluaran, atau transaksi. Angka dihitung dari database, bukan ditebak AI.</p>
      {msgs.length === 0 && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {EXAMPLES.map(x => <button key={x} className="btn" onClick={() => send(x)}>{x}</button>)}</div>}
      <div aria-live="polite" style={{ display: 'grid', gap: 12, marginBottom: 12 }}>
        {msgs.filter(m => m.role === 'user' || m.text).map((m, i) => (
          <div key={i} style={{ justifySelf: m.role === 'user' ? 'end' : 'start', maxWidth: '88%' }}>
            <div style={{ padding: '10px 14px', borderRadius: 14, whiteSpace: 'pre-wrap',
              background: m.role === 'user' ? 'var(--accent)' : 'var(--accent-soft)', color: m.role === 'user' ? 'var(--on-accent)' : 'var(--text)' }}>{m.text}</div>
            {m.matches && m.matches.length > 0 && <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>
              Transaksi yang ditemukan:{m.matches.map(t => <div key={t.id}>• {t.occurred_on} {t.description || t.merchant} {rp(Number(t.amount))} (skor {t.similarity.toFixed(2)})</div>)}</div>}
            {m.used && m.used.length > 0 && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Data dari: {[...new Set(m.used)].join(', ')}</div>}
          </div>))}
        {loading && status && <div className="muted" role="status">⏳ {status}</div>}
        <div ref={end} />
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <form onSubmit={e => { e.preventDefault(); send(q); }} style={{ display: 'flex', gap: 8 }}>
        <input className="input" aria-label="Pesan" value={q} onChange={e => setQ(e.target.value)} maxLength={300} placeholder="Tulis pertanyaan…" />
        <button className="btn btn-primary" disabled={loading || !q.trim()}>Kirim</button></form>
    </div>);
}
