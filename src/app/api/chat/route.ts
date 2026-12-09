import { NextResponse } from 'next/server';
import { authed } from '@/lib/serverAuth';
import { embedMany, geminiStream } from '@/lib/gemini';
export const runtime = 'nodejs';

type Args = Record<string, unknown>;
const D = /^\d{4}-\d{2}-\d{2}$/;
const clean = (s: unknown) => String(s ?? '').replace(/[%_,()]/g, '').slice(0, 40);
const DECL = [
  { name: 'get_budget_status', description: 'Status budget aktif: limit, terpakai, sisa, persen, status, sisa hari. Kosongkan category untuk semua.',
    parameters: { type: 'object', properties: { category: { type: 'string', description: 'nama kategori, mis. Makan' } } } },
  { name: 'get_spending_summary', description: 'Total income/expense dan rincian expense per kategori dalam rentang tanggal.',
    parameters: { type: 'object', properties: { start_date: { type: 'string', description: 'YYYY-MM-DD' }, end_date: { type: 'string', description: 'YYYY-MM-DD' }, category: { type: 'string' } } } },
  { name: 'get_wallet_balances', description: 'Saldo semua wallet.', parameters: { type: 'object', properties: {} } },
  { name: 'search_transactions', description: 'Cari transaksi berdasarkan makna (vector) + kata kunci.',
    parameters: { type: 'object', properties: { query: { type: 'string' }, keyword: { type: 'string', description: 'satu kata kunci pendek opsional' } }, required: ['query'] } },
  { name: 'split_budget', description: 'Bagi sejumlah dana rata ke beberapa hari (hasil pasti, bukan perkiraan).',
    parameters: { type: 'object', properties: { amount: { type: 'number' }, days: { type: 'number' } }, required: ['amount', 'days'] } },
];

export async function POST(req: Request) {
  const a = await authed(req);
  if (!a) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { messages } = await req.json();
  if (!Array.isArray(messages) || !messages.length) return NextResponse.json({ error: 'pesan kosong' }, { status: 400 });
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const { data: cats } = await a.db.from('categories').select('name,type');
  let sys = `Kamu asisten keuangan FinMate. Jawab dalam bahasa Indonesia, singkat dan ramah. Hari ini ${today}.\n` +
    `ATURAN: semua angka (saldo, sisa budget, total) WAJIB dari tool, jangan menebak atau menghitung sendiri; untuk membagi dana per hari pakai split_budget. ` +
    `Kamu hanya MEMBACA data, tidak bisa menyimpan/mengubah (arahkan ke Smart Input atau halaman terkait). Jika tool bilang data tidak ada, katakan apa adanya. ` +
    `Saran/strategi boleh kreatif tapi harus berdasar angka dari tool. Petakan kata user ke kategori yang ada. ` +
    `Kategori expense: ${(cats ?? []).filter(c => c.type === 'expense').map(c => c.name).join(', ')}.`;
  const contents: { role: string; parts: unknown[] }[] = messages.slice(-12).map((m: { role: string; text: string }) =>
    ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.text).slice(0, 1000) }] }));
  while (contents[0]?.role === 'model') contents.shift();
  let matches: unknown[] = []; const used: string[] = [];

  async function run(name: string, args: Args): Promise<unknown> {
    if (name === 'get_budget_status') {
      let q = a!.db.from('budget_progress').select('category,limit_amount,spent,remaining,pct,status,start_date,end_date')
        .lte('start_date', today).gte('end_date', today);
      if (args.category) q = q.ilike('category', `%${clean(args.category)}%`);
      const { data } = await q;
      const rows = (data ?? []).map(b => { const days_left = Math.round((Date.parse(b.end_date) - Date.parse(today)) / 864e5) + 1;
        return { ...b, days_left, per_day_left: Math.max(0, Math.floor(Number(b.remaining) / Math.max(1, days_left))) }; });
      return rows.length ? { budgets: rows } : { budgets: [], note: 'Tidak ada budget aktif untuk kategori itu. User perlu membuatnya di halaman Budgets.' };
    }
    if (name === 'get_spending_summary') {
      const s = D.test(String(args.start_date)) ? String(args.start_date) : today.slice(0, 8) + '01';
      const e = D.test(String(args.end_date)) ? String(args.end_date) : today;
      const { data } = await a!.db.from('transactions').select('type,amount,categories(name)').gte('occurred_on', s).lte('occurred_on', e).limit(2000);
      const by: Record<string, number> = {}; let inc = 0, exp = 0;
      for (const t of data ?? []) {
        const n = (t.categories as unknown as { name: string } | null)?.name ?? '-', v = Number(t.amount);
        if (t.type === 'income') inc += v; else if (!args.category || n.toLowerCase().includes(clean(args.category).toLowerCase())) { exp += v; by[n] = (by[n] ?? 0) + v; }
      }
      return { start: s, end: e, total_income: inc, total_expense: exp, expense_by_category: by };
    }
    if (name === 'get_wallet_balances') { const { data } = await a!.db.from('wallet_balances').select('name,balance').eq('is_active', true); return { wallets: data ?? [] }; }
    if (name === 'search_transactions') {
      const [qv] = await embedMany([String(args.query).slice(0, 200)]);
      const { data } = await a!.db.rpc('search_transactions', { query_embedding: qv, query_text: clean(args.keyword), match_count: 8 });
      matches = data ?? []; return { results: matches };
    }
    if (name === 'split_budget') {
      const amount = Math.max(0, Math.round(Number(args.amount))), days = Math.max(1, Math.round(Number(args.days)));
      return { per_day: Math.floor(amount / days), days, leftover: amount - Math.floor(amount / days) * days };
    }
    return { error: 'tool tidak dikenal' };
  }

  // Data inti diambil di muka (paralel) => kebanyakan pertanyaan cukup SATU panggilan AI.
  const [bud, sum] = await Promise.all([run('get_budget_status', {}), run('get_spending_summary', {})]);
  sys += `\nDATA TERKINI (dihitung database, boleh langsung dipakai): budget aktif=${JSON.stringify(bud)}; ringkasan bulan ini=${JSON.stringify(sum)}. ` +
    `Panggil tool hanya jika butuh rentang/kategori lain, pencarian transaksi, saldo wallet, atau pembagian dana untuk jumlah hari tertentu.`;

  const LABEL: Record<string, string> = { get_budget_status: 'Memeriksa budget…', get_spending_summary: 'Menghitung pengeluaran…',
    get_wallet_balances: 'Melihat saldo wallet…', search_transactions: 'Mencari transaksi…', split_budget: 'Menghitung pembagian dana…' };
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (o: object) => ctrl.enqueue(enc.encode(JSON.stringify(o) + '\n'));
      try {
        for (let i = 0; i < 5; i++) {
          const parts: Record<string, unknown>[] = []; let hasCall = false;
          send({ t: 'status', v: i === 0 ? 'Memikirkan jawaban…' : 'Menyusun jawaban…' });
          for await (const chunk of geminiStream({ systemInstruction: { parts: [{ text: sys }] }, contents,
            tools: [{ functionDeclarations: DECL }], generationConfig: { temperature: 0.3 } })) {
            for (const p of chunk?.candidates?.[0]?.content?.parts ?? []) {
              parts.push(p);
              if (p.functionCall) hasCall = true;
              else if (typeof p.text === 'string' && !p.thought) send({ t: 'text', v: p.text });
            }
          }
          if (!hasCall) { send({ t: 'done', matches, used }); ctrl.close(); return; }
          contents.push({ role: 'model', parts });
          const calls = parts.filter(p => p.functionCall) as unknown as { functionCall: { name: string; args?: Args } }[];
          calls.forEach(c => send({ t: 'status', v: LABEL[c.functionCall.name] ?? 'Mengambil data…' }));
          const out = await Promise.all(calls.map(async c => {
            used.push(c.functionCall.name);
            return { functionResponse: { name: c.functionCall.name, response: { result: await run(c.functionCall.name, c.functionCall.args ?? {}) } } };
          }));
          contents.push({ role: 'user', parts: out });
        }
        send({ t: 'error' });
      } catch { send({ t: 'error' }); }
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache, no-transform',
    'Content-Encoding': 'identity', 'X-Accel-Buffering': 'no' } });
}
