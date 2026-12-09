// SERVER ONLY: dipakai dari route /api/*. GEMINI_API_KEY tidak pernah dikirim ke browser.
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const EMB = 'gemini-embedding-001';
// Model Gemini 3 punya 'thinking' yang memperlambat; level rendah cukup untuk tugas ini.
const think = (m: string) => m.startsWith('gemini-3') ? { thinkingConfig: { thinkingLevel: process.env.GEMINI_THINKING || 'low' } } : {};
const norm = (v: number[]) => { const n = Math.sqrt(v.reduce((a, x) => a + x * x, 0)) || 1; return v.map(x => x / n); };

export async function embedMany(texts: string[]): Promise<number[][]> {
  const res = await fetch(`${BASE}/${EMB}:batchEmbedContents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
    body: JSON.stringify({ requests: texts.map(t => ({
      model: `models/${EMB}`, content: { parts: [{ text: t }] }, outputDimensionality: 768 })) }),
  });
  if (!res.ok) { console.error('[gemini embed]', res.status, (await res.text()).slice(0, 400)); throw new Error(`Gemini embedding ${res.status}`); }
  const j = await res.json();
  return j.embeddings.map((e: { values: number[] }) => norm(e.values));
}

export async function generate(prompt: string): Promise<string | null> {
  try {
    const model = process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';
    const res = await fetch(`${BASE}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: think(model) }),
    });
    if (!res.ok) { console.error('[gemini]', model, res.status, (await res.text()).slice(0, 400)); return null; }
    const j = await res.json();
    return j.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
  } catch { return null; }
}

// Seperti generate(), tapi memaksa keluaran JSON (untuk Smart Input).
export async function generateJson(prompt: string): Promise<string | null> {
  try {
    const model = process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';
    const res = await fetch(`${BASE}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0, ...think(model) } }),
    });
    if (!res.ok) { console.error('[gemini]', model, res.status, (await res.text()).slice(0, 400)); return null; }
    const j = await res.json();
    return j.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
  } catch { return null; }
}

// Panggilan mentah (untuk chatbot / function calling). Mengembalikan JSON respons atau null.
export async function geminiRaw(body: object): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    const model = process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';
    const res = await fetch(`${BASE}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
      body: JSON.stringify({ ...(body as object), generationConfig: { ...((body as { generationConfig?: object }).generationConfig ?? {}), ...think(model) } }) });
    if (!res.ok) { console.error('[gemini]', model, res.status, (await res.text()).slice(0, 400)); return null; }
    return await res.json();
  } catch { return null; }
}

// Streaming (SSE): mengalirkan potongan respons Gemini satu per satu.
export async function* geminiStream(body: object): AsyncGenerator<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const model = process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';
  const gc = { ...((body as { generationConfig?: object }).generationConfig ?? {}), ...think(model) };
  const res = await fetch(`${BASE}/${model}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
    body: JSON.stringify({ ...(body as object), generationConfig: gc }) });
  if (!res.ok || !res.body) { console.error('[gemini stream]', model, res.status, (await res.text()).slice(0, 400)); throw new Error('gemini ' + res.status); }
  const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    buf = (buf + dec.decode(value, { stream: true })).replace(/\r\n/g, '\n');
    let i: number;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const ev = buf.slice(0, i); buf = buf.slice(i + 2);
      for (const line of ev.split('\n')) if (line.startsWith('data:')) {
        const d = line.slice(5).trim(); if (d && d !== '[DONE]') { try { yield JSON.parse(d); } catch { /* abaikan potongan rusak */ } }
      }
    }
  }
}
