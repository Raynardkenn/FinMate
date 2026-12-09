
const base = (
  process.argv[2] ||
  'https://fin-mate-dh8w7hgvd-raynard.vercel.app'
).replace(/\/$/, '');

const total = Number(process.argv[3] || 100);
const concurrency = Number(process.argv[4] || 5);

const paths = ['/', '/login'];

let sent = 0;
let success = 0;
let failed = 0;

const times = [];
const statusCounts = {};

async function worker() {
  while (sent < total) {
    const index = sent++;
    const path = paths[index % paths.length];
    const start = performance.now();

    try {
      const response = await fetch(base + path, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      });

      const elapsed = performance.now() - start;
      times.push(elapsed);

      statusCounts[response.status] =
        (statusCounts[response.status] || 0) + 1;

      if (response.status >= 200 && response.status < 300) {
        success++;
      } else {
        failed++;
      }

      await response.body?.cancel();
    } catch (error) {
      failed++;
      console.error(`${path}: ${error.message}`);
    }
  }
}

function percentile(values, p) {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil(p * sorted.length) - 1;

  return sorted[Math.max(0, index)];
}

const start = performance.now();

await Promise.all(
  Array.from({ length: concurrency }, () => worker())
);

const elapsed = (performance.now() - start) / 1000;

console.log('\n===== FINMATE LOAD TEST =====');
console.log(`Target       : ${base}`);
console.log(`Total Request: ${total}`);
console.log(`Concurrency  : ${concurrency}`);
console.log(`Duration     : ${elapsed.toFixed(2)} seconds`);
console.log(`Throughput   : ${(total / elapsed).toFixed(2)} req/s`);
console.log(`Success      : ${success}`);
console.log(`Failed       : ${failed}`);
console.log(`p50 Latency  : ${percentile(times, 0.50).toFixed(2)} ms`);
console.log(`p95 Latency  : ${percentile(times, 0.95).toFixed(2)} ms`);
console.log(`p99 Latency  : ${percentile(times, 0.99).toFixed(2)} ms`);

console.log('\nHTTP Status Distribution:');
for (const [status, count] of Object.entries(statusCounts)) {
  console.log(`HTTP ${status}: ${count}`);
}

console.log('============================\n');
