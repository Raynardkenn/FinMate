
const http = require('http');
const client = require('prom-client');

const register = new client.Registry();

const requests = new client.Counter({
  name: 'finmate_probe_requests_total',
  help: 'Total HTTP probes sent to FinMate production',
  labelNames: ['target', 'status'],
  registers: [register],
});

const duration = new client.Histogram({
  name: 'finmate_probe_duration_seconds',
  help: 'HTTP response time from FinMate production',
  labelNames: ['target'],
  buckets: [0.05, 0.1, 0.2, 0.3, 0.5, 1, 2, 5, 10],
  registers: [register],
});

const targets = [
  {
    name: 'homepage',
    url: 'https://fin-mate-dh8w7hgvd-raynard.vercel.app/',
  },
  {
    name: 'login',
    url: 'https://fin-mate-dh8w7hgvd-raynard.vercel.app/login',
  },
];

async function probe(target) {
  const start = process.hrtime.bigint();

  try {
    const response = await fetch(target.url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });

    const elapsed =
      Number(process.hrtime.bigint() - start) / 1e9;

    requests.inc({
      target: target.name,
      status: String(response.status),
    });

    duration.observe(
      { target: target.name },
      elapsed
    );

    await response.body?.cancel();

    console.log(
      `[${new Date().toISOString()}] ${target.name}: ${response.status} - ${(elapsed * 1000).toFixed(2)} ms`
    );
  } catch (error) {
    const elapsed =
      Number(process.hrtime.bigint() - start) / 1e9;

    requests.inc({
      target: target.name,
      status: 'error',
    });

    duration.observe(
      { target: target.name },
      elapsed
    );

    console.error(
      `[${new Date().toISOString()}] ${target.name}: ERROR - ${error.message}`
    );
  }
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/metrics') {
    res.setHeader(
      'Content-Type',
      register.contentType
    );
    res.end(await register.metrics());
    return;
  }

  if (req.url === '/health') {
    res.writeHead(200);
    res.end('OK');
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.listen(9100, '0.0.0.0', () => {
  console.log('FinMate monitoring probe running on port 9100');
});

setInterval(() => {
  for (const target of targets) {
    probe(target);
  }
}, 15000);

for (const target of targets) {
  probe(target);
}
