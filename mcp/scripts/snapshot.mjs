import { readFile, writeFile } from 'node:fs/promises';
import { normalize } from '../src/search.mjs';

const source = new URL('../../consulta/v1/catalogo.json', import.meta.url);
const data = JSON.parse(await readFile(source, 'utf8'));
if (data.domain !== 'ES32Lab' || data.contract_version !== '0.1.0' ||
    !/^[a-f0-9]{64}$/.test(data.source_revision) || !data.records?.length) {
  throw Error('Unsupported or empty catalog');
}
const records = data.records.map(r => {
  const url = new URL(r.public_url);
  const example = url.hostname === 'github.com' &&
    url.pathname.startsWith('/ESDeveloperBR/ES32Lab/blob/main/examples/') && url.pathname.endsWith('.ino');
  const video = ['youtu.be', 'youtube.com', 'www.youtube.com'].includes(url.hostname);
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !['video', 'chapter', 'example'].includes(r.type) ||
      !(r.type === 'example' ? example : video) ||
      !r.evidence?.trim() || !Array.isArray(r.terms)) throw Error('Invalid reference: ' + r.source_id);
  if (r.type === 'chapter' && (!r.locator?.time ||
      url.searchParams.get('t') !== String(r.locator.seconds))) throw Error('Invalid chapter: ' + r.source_id);
  const keys = [r.evidence, r.source_id, ...r.terms].map(normalize);
  return { type: r.type, title: r.evidence, url: url.href,
    time: r.type === 'chapter' ? r.locator.time : null, keywords: '|' + [...new Set(keys)].join('|') + '|' };
});
const snapshot = { source_revision: data.source_revision, revisions: data.revisions, records };
await writeFile(new URL('../src/catalog.json', import.meta.url), JSON.stringify(snapshot, null, 2) + '\n');
console.log(records.length, 'references:', data.source_revision);
