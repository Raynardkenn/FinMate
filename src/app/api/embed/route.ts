import { NextResponse } from 'next/server';
import { authed } from '@/lib/serverAuth';
import { embedMany } from '@/lib/gemini';
export const runtime = 'nodejs';

// Embedding untuk transaksi milik user yang belum punya. Teks diperkaya: jenis + kategori + deskripsi + merchant.
export async function POST(req: Request) {
  const a = await authed(req);
  if (!a) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { data, error } = await a.db.from('transactions')
    .select('id,type,description,merchant,categories(name)').is('embedding', null).limit(50);
  if (error) return NextResponse.json({ error: 'db' }, { status: 500 });
  if (!data.length) return NextResponse.json({ done: 0 });
  try {
    const texts = data.map(t => [t.type === 'income' ? 'pemasukan' : 'pengeluaran',
      (t.categories as unknown as { name: string } | null)?.name, t.description, t.merchant].filter(Boolean).join(' | '));
    const vecs = await embedMany(texts);
    await Promise.all(data.map((t, i) => a.db.from('transactions').update({ embedding: vecs[i] }).eq('id', t.id)));
    return NextResponse.json({ done: data.length });
  } catch { return NextResponse.json({ error: 'embedding_failed' }, { status: 502 }); }
}
