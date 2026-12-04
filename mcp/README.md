# MCP de referências da ES32Lab

Versão 0.1.1 | 04/12/2026 | [ES Developer](https://www.esdeveloper.com.br)

O servidor pesquisa vídeos, capítulos e exemplos oficiais. É independente do
plugin e não gera código. A versão do servidor não é a versão do treinamento.

## Consulta

- Endereço de destino: `https://es32lab.esdeveloperbr.workers.dev/mcp`.
- Endereço anterior para transição: `https://es32lab-referencias.esdeveloperbr.workers.dev/mcp`.
- Use um cliente MCP Streamable HTTP, sem credenciais. Abrir a URL no navegador
  faz GET e pode retornar 405. Valide a versão e a ferramenta antes de migrar.
- Ferramenta de leitura: `buscar_referencias_es32lab`. Envie apenas palavras
  técnicas em `terms` (1 a 96 caracteres). A busca ignora acentos e requer
  todos os termos. O filtro opcional `type` aceita `video`, `chapter` ou `example`.

```json
{"terms":"conectar display","type":"chapter"}
```

Leia `structuredContent` ou o JSON equivalente em `content[0].text`.
A resposta inclui `status`, `total` e até cinco resultados em `matches`.
Cite o título com o link público retornado. Preserve o instante do capítulo
(por exemplo, [conexão do display, 03:36](https://youtu.be/xpoNbSA8pPM?t=216)).
`not_found` indica ausência de correspondência nesta edição. Uma falha de
rede não é um resultado vazio. Não deduza assinaturas de métodos, compatibilidade
elétrica ou disponibilidade comercial da busca.

Se o cliente não aceitar MCP, se o serviço falhar ou se precisar de todos os
registros, identificadores ou revisão, use o [catálogo público](../consulta/v1/catalogo.json).
Ele pode ser mais recente que a cópia publicada no Worker.

## Dados e limites

Não envie conversas, código de clientes, documentos pessoais ou segredos.
O Worker não grava consultas em banco nem chama modelos ou outros serviços.
A infraestrutura de hospedagem pode processar metadados de rede. O serviço
usa apenas workers.dev, sem domínio personalizado, armazenamento ou API paga.
Respeite a cota gratuita. Não habilite recursos pagos ao atingir um limite.

## Atualização e testes

Na raiz do repositório, depois de atualizar as fontes de vídeos ou exemplos,
execute `node consulta/gerar.cjs --write` quando precisar regenerar o catálogo.
Revise as diferenças. Para verificar sem regravar, execute:

```sh
node consulta/gerar.cjs
node consulta/teste.cjs
cd mcp
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
pnpm test:worker
pnpm bundle
```

Ambiente de referência: Node 24 e pnpm 11. O teste e o build geram
`src/catalog.json` a partir do catálogo público. Não edite essa cópia.
Para testar interativamente, use `pnpm local` e conecte o cliente a
`http://127.0.0.1:8787/mcp`.

Antes de publicar uma mudança, atualize a versão em `package.json` e o
[histórico](CHANGELOG.md). O comando `pnpm bundle` apenas prepara o arquivo.
Um commit não atualiza a cópia no servidor. Na publicação manual, envie
somente `dist/worker.js` como módulo ao Worker **es32lab**. Confira as
configurações de execução em `wrangler.jsonc`; colar código no painel
não aplica essa configuração. Não envie mapas de código, credenciais,
arquivos do treinamento ou registros de coordenação.

Após publicar, execute `pnpm test:public` nesta revisão. Confira a versão,
os links e os tempos. Só depois direcione clientes ao endereço curto.
Se houver regressão, mantenha os clientes no catálogo público ou no endereço
anterior e restaure a implantação funcional no painel. Não remova o serviço
anterior sem conferir os consumidores. Nenhum desses passos exige editar DNS.
