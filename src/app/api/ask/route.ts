import { NextResponse } from 'next/server';
import { authed } from '@/lib/serverAuth';
import { embedMany, generate } from '@/lib/gemini';
export const runtime = 'nodejs';

export async function POST(req: Request) {
  const a = await authed(req);
  if (!a) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { question } = await req.json();
  if (typeof question !== 'string' || !question.trim() || question.length > 300)
    return NextResponse.json({ error: 'pertanyaan tidak valid' }, { status: 400 });
  try {
    const [qv] = await embedMany([question]);
    // security invoker + JWT user => hanya transaksi milik user ini yang bisa ditemukan
    const { data, error } = await a.db.rpc('match_transactions', { query_embedding: qv, match_count: 5 });
    if (error) return NextResponse.json({ error: 'db' }, { status: 500 });
    let answer: string | null = null;
    if (data.length) {
      const ctx = data.map((m: { occurred_on: string; description: string; merchant: string; amount: number }) =>
        `- ${m.occurred_on}: ${m.description ?? ''} ${m.merchant ? '(' + m.merchant + ')' : ''} Rp ${Number(m.amount).toLocaleString('id-ID')}`).join('\n');
      answer = await generate(`Kamu asisten keuangan. Jawab singkat dalam bahasa Indonesia HANYA berdasarkan data transaksi berikut. ` +
        `Jangan menghitung ulang angka dan jangan menambah fakta. Jika data tidak cukup, katakan tidak ditemukan.\n\nData:\n${ctx}\n\nPertanyaan: ${question}`);
    }
    return NextResponse.json({ matches: data, answer });
  } catch { return NextResponse.json({ error: 'ai_failed' }, { status: 502 }); }
}
