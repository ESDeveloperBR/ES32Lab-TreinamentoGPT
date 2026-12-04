import test from 'node:test';
import pkg from '../package.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import worker from '../src/worker.mjs';
import catalog from '../src/catalog.json' with { type: 'json' };

const remote = process.argv.includes('--public');
const url = remote
  ? new URL('https://es32lab.esdeveloperbr.workers.dev/mcp')
  : new URL('http://127.0.0.1:' + Number(process.env.LOCAL_TEST_PORT || 8787) + '/mcp');
const send = remote || process.env.LOCAL_TEST_PORT
  ? fetch : (target, init) => worker.fetch(new Request(target, init));

test('MCP handshake, discovery and reference queries', async t => {
  const client = new Client({ name: 'local-test', version: '1.0.0' });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(url, { fetch: send }));
  assert.equal(client.getServerVersion().name, 'es32lab-mcp');
  if (remote) assert.equal(client.getServerVersion().version, pkg.version);
  const { tools } = await client.listTools();
  assert.equal(tools.length, 1);
  const [tool] = tools;
  assert.equal(tool.name, 'buscar_referencias_es32lab');
  assert.equal(tool.annotations.readOnlyHint, true);
  assert.equal(tool.annotations.openWorldHint, false);
  const call = args => client.callTool({ name: tool.name, arguments: args });
  const find = async (terms, type) => {
    const result = await call({ terms, type });
    assert.ok(!result.isError, result.content[0].text);
    assert.deepEqual(result.structuredContent, JSON.parse(result.content[0].text));
    return result.structuredContent;
  };
  await t.test('display chapter opens at 03:36', async () => {
    const [first] = (await find('conectar display', 'chapter')).matches;
    assert.equal(first.time, '03:36');
    assert.equal(first.url, 'https://youtu.be/xpoNbSA8pPM?t=216');
  });
  await t.test('accented BOOT query', async () => {
    const [first] = (await find('gravação boot', 'chapter')).matches;
    assert.equal(first.time, '05:32');
  });
  await t.test('Super Mario video and sketch are separate', async () => {
    assert.match((await find('super mario', 'video')).matches[0].url, /wMmFRAjCwe4/);
    assert.match((await find('super mario', 'example')).matches[0].url, /ES_Buzzer_superMario\.ino$/);
  });
  await t.test('blink sketch on GitHub', async () => {
    assert.match((await find('led piscando', 'example')).matches[0].url, /ledBlink\.ino$/);
  });
  await t.test('bounded public results, no search index returned', async () => {
    const found = await find('display');
    assert.ok(found.total > 5);
    assert.equal(found.matches.length, 5);
    for (const m of found.matches) {
      assert.deepEqual(Object.keys(m).sort(), ['time', 'title', 'type', 'url']);
      assert.ok(catalog.records.some(r => r.url === m.url));
    }
  });
  await t.test('no invented link', async () => {
    assert.deepEqual(await find('assuntoinexistente9999'), { status: 'not_found', matches: [], total: 0 });
  });
  await t.test('reject invalid input', { skip: remote }, async () => {
    for (const args of [{ terms: ' ' }, { terms: 'a'.repeat(97) }, { terms: 'led', type: 'private' },
      { terms: 'led', url: 'https://example.org' }]) assert.equal((await call(args)).isError, true);
  });
});
test('only bounded requests on the MCP route', { skip: remote }, async () => {
  assert.equal((await send(new URL('/catalog.json', url))).status, 404);
  assert.equal((await send(url)).status, 405);
  assert.equal((await send(url, { method: 'POST', headers: { Origin: 'https://example.org' }, body: '{}' })).status, 403);
  assert.equal((await send(url, { method: 'POST', body: 'x'.repeat(16385) })).status, 413);
});
