// Kirim permintaan ke app yang sudah online:  node scripts/loadtest.mjs https://nama-app.onrender.com 300
const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const total = Number(process.argv[3] || 200), conc = 5;
const paths = ['/', '/login', '/transactions', '/wallets', '/budgets', '/api/ask'];
let sent = 0, ok = 0, fail = 0; const times = [];
async function worker() {
  while (sent < total) {
    const i = sent++; const p = paths[i % paths.length]; const t0 = performance.now();
    try { const r = await fetch(base + p, { method: p.startsWith('/api') ? 'POST' : 'GET' }); r.status < 500 ? ok++ : fail++; }
    catch { fail++; }
    times.push(performance.now() - t0);
  }
}
const t = performance.now();
await Promise.all(Array.from({ length: conc }, worker));
times.sort((a, b) => a - b);
console.log(`${total} request ke ${base} dalam ${((performance.now() - t) / 1000).toFixed(1)} dtk`);
console.log(`OK(<500): ${ok}  Gagal: ${fail}  p50: ${times[Math.floor(times.length * .5)].toFixed(0)} ms  p95: ${times[Math.floor(times.length * .95)].toFixed(0)} ms`);
