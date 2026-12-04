import { spawn } from 'node:child_process';
import { once } from 'node:events';

process.env.WRANGLER_SEND_METRICS = 'false';
process.env.WRANGLER_LOG_PATH = process.cwd() + '/.wrangler/logs/';
const { unstable_dev } = await import('wrangler');
const worker = await unstable_dev('src/worker.mjs', {
  config: 'wrangler.jsonc', local: true, ip: '127.0.0.1', port: 0,
  inspect: false, persist: false,
  experimental: { forceLocal: true, disableDevRegistry: true, watch: false }
});
try {
  const child = spawn(process.execPath, ['--test', 'tests/mcp.mjs'], {
    stdio: 'inherit', timeout: 30000,
    env: { ...process.env, LOCAL_TEST_PORT: String(worker.port) }
  });
  const [code] = await once(child, 'exit');
  process.exitCode = code ?? 1;
} finally {
  await worker.stop();
}
