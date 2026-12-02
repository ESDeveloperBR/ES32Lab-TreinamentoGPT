const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const output = path.join(__dirname, 'v1', 'catalogo.json');

function project(videos, examples) {
  const records = [];
  const index = new Map();
  function add(id, type, url, locator, evidence, terms = []) {
    assert(!index.has(id) && typeof evidence === 'string' && evidence.trim(), id);
    const r = {source_id: id, type, public_url: url, locator, evidence,
      terms: [...new Set(terms.filter(Boolean))]};
    records.push(r);
    index.set(id, r);
  }
  function youtube(raw, id, seconds) {
    const u = new URL(raw);
    assert.equal(u.protocol, 'https:');
    assert(['youtu.be', 'youtube.com', 'www.youtube.com'].includes(u.host) && !u.username && !u.password);
    const key = u.pathname === '/watch' ? u.searchParams.get('v') : u.pathname.split('/').pop();
    assert.equal(key, id);
    if (seconds != null) {
      assert(Number.isSafeInteger(seconds) && seconds >= 0 && u.searchParams.has('t'), raw);
      assert.equal(Number(u.searchParams.get('t')), seconds);
    }
    return raw;
  }
  for (const v of videos.videos) {
    add('video:' + v.id, 'video', youtube(v.url, v.id), null, v.title, v.keywords);
    for (const ch of v.chapters) {
      add('chapter:' + v.id + ':' + ch.seconds, 'chapter', youtube(ch.url, v.id, ch.seconds),
        {seconds: ch.seconds, time: ch.time}, ch.topic, [v.title]);
    }
  }
  for (const i of videos.intent_index) {
    const id = new URL(i.url).searchParams.has('t') ? 'chapter:' + i.video_id + ':' + i.seconds : 'video:' + i.video_id;
    const target = index.get(id);
    assert(target && target.public_url === i.url, i.intent);
    target.terms = [...new Set([...target.terms, i.intent, ...i.triggers])];
  }
  for (const c of examples.categories) for (const e of c.examples) {
    assert(/^examples\/(?!.*(?:^|\/)\.\.(?:\/|$)).+\.ino$/.test(e.file), e.file);
    assert.equal(e.public_url, 'https://github.com/ESDeveloperBR/ES32Lab/blob/main/' + encodeURI(e.file));
    add('example:' + e.file, 'example', e.public_url, {path: e.file},
      e.title, [e.topic, c.name, ...e.related_classes, ...e.related_constants]);
  }
  const revisions = {videos: videos.knowledge_version, examples: examples.knowledge_version};
  assert(Object.values(revisions).every(x => typeof x === 'string' && x.length));
  const digest = crypto.createHash('sha256').update(JSON.stringify([revisions, records])).digest('hex');
  return {contract_version: '0.1.0', domain: 'ES32Lab', source_revision: digest,
    revisions, applicable_versions: null, records};
}
if (require.main === module) {
  const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8').replace(/^\uFEFF/, ''));
  const content = JSON.stringify(project(read('Video_Catalog.json'), read('Examples_Index.json')), null, 2) + '\n';
  if (process.argv[2] === '--write') {
    fs.mkdirSync(path.dirname(output), {recursive: true});
    fs.writeFileSync(output, content);
  } else assert.equal(fs.readFileSync(output, 'utf8').replace(/\r\n/g, '\n'), content, 'Regenerate the public index');
}
module.exports = {project};
