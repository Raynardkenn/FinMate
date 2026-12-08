// Server produksi: Next.js + metrik Prometheus. Dipakai oleh `npm start` (dan di Render).
const { createServer } = require('http');
const next = require('next');
const client = require('prom-client');

const dev = process.argv.includes('--dev');
const port = parseInt(process.env.PORT || '3000', 10);
const app = next({ dev });
const handle = app.getRequestHandler();

client.register.setDefaultLabels({ service: 'finmate-web' });   // nama layanan yang diukur
client.collectDefaultMetrics();                                  // CPU, RAM, event loop (proses Node)
const labels = ['method', 'route', 'status'];
const total = new client.Counter({ name: 'http_requests_total', help: 'Jumlah request HTTP', labelNames: labels });
const dur = new client.Histogram({ name: 'http_request_duration_seconds', help: 'Waktu respons (detik)', labelNames: labels,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30] });

const PAGES = ['/', '/login', '/transactions', '/wallets', '/budgets', '/ai', '/settings'];
const routeOf = p => p.startsWith('/_next') ? '/_next' : p.startsWith('/api/') ? p.split('/').slice(0, 3).join('/') : PAGES.includes(p) ? p : 'other';

app.prepare().then(() => {
  createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    if (path === '/metrics') {
      const tok = process.env.METRICS_TOKEN;
      if (tok && req.headers.authorization !== `Bearer ${tok}`) { res.statusCode = 401; return res.end('unauthorized'); }
      res.setHeader('Content-Type', client.register.contentType);
      return res.end(await client.register.metrics());
    }
    const stop = dur.startTimer();
    res.on('finish', () => { const l = { method: req.method, route: routeOf(path), status: res.statusCode }; stop(l); total.inc(l); });
    handle(req, res);
  }).listen(port, '0.0.0.0', () => console.log(`FinMate siap di port ${port} (${dev ? 'dev' : 'production'})`));
});
