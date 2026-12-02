const endpoint = 'https://raw.githubusercontent.com/ESDeveloperBR/ES32Lab-TreinamentoGPT/main/consulta/v1/catalogo.json';
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function consultar(q, get = fetch) {
  const result = {contract_version: '0.1.0', domain: 'ES32Lab', query_id: q.query_id ?? null,
    status: 'unavailable', source_revision: null, retrieved_at: null, matches: [],
    applicable_versions: null, limitations: []};
  const stop = (status, message) => ({...result, status, limitations: [message]});
  if (q.scope && q.scope !== 'public') return stop('forbidden', 'Somente referencias publicas.');
  if (!q.source_id && !q.terms?.trim()) return stop('needs_clarification', 'Informe o assunto ou identificador da referencia.');
  if (q.type && !['example','video','chapter'].includes(q.type)) return stop('not_found', 'Tipo fora deste piloto.');
  try {
    // Only a fixed public URL goes across the network. Terms and IDs stay in the consumer.
    const resp = await get(endpoint, {signal: AbortSignal.timeout(10000), credentials: 'omit'});
    if (!resp.ok) return stop('unavailable', 'Falha na leitura da fonte: HTTP ' + resp.status);
    const cat = await resp.json();
    if (cat.contract_version !== result.contract_version) return stop('version_mismatch', 'Contrato nao suportado.');
    if (cat.domain !== result.domain || !Array.isArray(cat.records) || !/^[a-f0-9]{64}$/.test(cat.source_revision))
      return stop('unavailable', 'Documento invalido.');
    result.source_revision = cat.source_revision;
    result.retrieved_at = new Date().toISOString();
    if ((q.source_revision && q.source_revision !== cat.source_revision) || q.hardware_version || q.library_version)
      return stop('version_mismatch', 'A revisao solicitada nao esta comprovada nesta consulta.');
    const words = norm(q.terms || '').trim().split(/\s+/).filter(Boolean);
    result.matches = cat.records.filter(r => {
      if (q.type && q.type !== r.type) return false;
      if (q.source_id) return q.source_id === r.source_id;
      const hay = norm([r.source_id, r.evidence, ...r.terms].join(' '));
      return words.every(w => hay.includes(w));
    });
    if (!result.matches.length) return stop('not_found', 'Nenhuma referencia oficial encontrada para esses termos.');
    return {...result, status: 'ok'};
  } catch {
    return stop('unavailable', 'Fonte inacessivel ou resposta invalida.');
  }
}
module.exports = {consultar, endpoint};
if (require.main === module) consultar({terms: process.argv.slice(2).join(' ')}).then(x => console.log(JSON.stringify(x, null, 2)));
