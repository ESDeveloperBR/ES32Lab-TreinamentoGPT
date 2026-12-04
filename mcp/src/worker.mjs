import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import catalog from './catalog.json' with { type: 'json' };
import pkg from '../package.json' with { type: 'json' };
import { search } from './search.mjs';

const input = z.strictObject({
  terms: z.string().trim().min(1).max(96).regex(/[\p{L}\p{N}]/u)
    .describe('Short topic keywords, preferably Portuguese. Example: conectar display. Never send user details, full messages or source code.'),
  type: z.enum(['video', 'chapter', 'example']).optional()
});

function makeServer() {
  const server = new McpServer({ name: pkg.name, version: pkg.version });
  server.registerTool('buscar_referencias_es32lab', {
    title: 'Buscar material oficial da ES32Lab',
    description: 'Find up to five official ES32Lab videos, timestamped chapters or Arduino sketches in a curated snapshot. Cite the returned public links. Not a source for API signatures, wiring limits or version compatibility. No match does not imply the resource does not exist.',
    inputSchema: input,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }, async args => {
    const result = search(catalog, args);
    return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
  });
  return server;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== '/mcp' || url.search) return new Response(null, { status: 404 });
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return new Response(null, { status: 403 });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    if (!request.body) return new Response(null, { status: 400 });

    // Bound the body even when the client sends no Content-Length.
    const reader = request.body.getReader();
    const chunks = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 16384) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(value);
    }
    const headers = new Headers(request.headers);
    headers.delete('content-length');
    const message = new Request(url.href, { method: 'POST', headers, body: new Blob(chunks) });
    // Each request is independent. No session store, outbound fetch or model call.
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined, enableJsonResponse: true
    });
    const server = makeServer();
    try {
      await server.connect(transport);
      return await transport.handleRequest(message);
    } finally {
      await server.close();
    }
  }
};
