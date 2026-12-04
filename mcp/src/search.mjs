export function normalize(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function search(index, { terms, type }) {
  const phrase = normalize(terms);
  const words = phrase.split(' ');
  const matches = [];
  for (const record of index.records) {
    if (type && type !== record.type) continue;
    if (!phrase || !words.every(word => record.keywords.includes(word))) continue;
    const { title, url, time } = record;
    const score = (record.keywords.includes('|' + phrase + '|') ? 4 : 0)
      + (normalize(title).includes(phrase) ? 2 : 0)
      + (record.keywords.includes(phrase) ? 1 : 0);
    matches.push({ score, item: { type: record.type, title, url, time } });
  }
  matches.sort((a, b) => b.score - a.score);
  return {
    status: matches.length ? 'ok' : 'not_found',
    total: matches.length,
    matches: matches.slice(0, 5).map(m => m.item)
  };
}
