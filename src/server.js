import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createKakeawaseMcpServer } from './mcp.js';
import {
  getStats,
  listCategories,
  searchWords,
  getPrompts,
  rollIdeaSeeds
} from './engine.js';
import { buildOpenApiSpec } from './openapi.js';

const __filename = fileURLToPath(import.meta.url);

function getBaseUrl(req) {
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3001';
  return `${proto}://${host}`;
}

function buildLlmsTxt(baseUrl) {
  const stats = getStats();
  return [
    '# かけあわせ Idea Maker — MCP & Stateless JSON API',
    '',
    `Stateless Japanese random word combination generator (${stats.nounCount} nouns in ${stats.nounCategoryCount} categories, ${stats.verbCount} verbs in ${stats.verbCategoryCount} categories). No database, no authentication required.`,
    '',
    '## Remote MCP Endpoint (Streamable HTTP)',
    `- URL: ${baseUrl}/mcp`,
    '- Tools: roll_idea_seeds, list_word_categories, search_words, get_brainstorm_prompts',
    '- Resources: kakeawase://stats, kakeawase://categories',
    '- Prompts: brainstorm_from_random_words',
    '',
    '## JSON REST Endpoints',
    `- GET/POST ${baseUrl}/api/roll?mode=2words_verb&count=3&crossCategory=true`,
    `- GET ${baseUrl}/api/categories`,
    `- GET ${baseUrl}/api/words?kind=noun&category=tech&limit=30`,
    `- GET ${baseUrl}/api/prompts?random=true&count=3`,
    `- GET ${baseUrl}/openapi.json`,
    `- GET ${baseUrl}/api/health`
  ].join('\n');
}

function renderHtmlLanding(baseUrl, stats) {
  const mcpUrl = `${baseUrl}/mcp`;
  const mcpConfig = JSON.stringify(
    {
      mcpServers: {
        'kakeawase-idea': {
          url: mcpUrl
        }
      }
    },
    null,
    2
  );

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>かけあわせ — AI向け MCP &amp; JSON API</title>
  <style>
    :root {
      --bg: #f8f5f0; --surface: #fffdf9; --ink: #1c1917; --muted: #676058;
      --border: #e4ddd3; --accent: #c84b31; --indigo: #2b4c7e;
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      --sans: -apple-system, BlinkMacSystemFont, "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: var(--sans); background: var(--bg); color: var(--ink); line-height: 1.65; }
    main { max-width: 860px; margin: 0 auto; padding: 2rem 1.25rem 3.5rem; }
    h1 { margin: 0 0 0.4rem; font-size: 1.65rem; letter-spacing: 0.02em; }
    .lead { margin: 0 0 1.5rem; color: var(--muted); font-size: 0.94rem; }
    .badge-row { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-bottom: 1.5rem; }
    .badge { font-family: var(--mono); font-size: 0.78rem; padding: 0.22rem 0.65rem; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 1.25rem; margin-bottom: 1.1rem; }
    h2 { margin: 0 0 0.65rem; font-size: 1.02rem; }
    pre { margin: 0.5rem 0 0; padding: 0.9rem; border-radius: 8px; background: #1e1b18; color: #f6f1ea; overflow-x: auto; font-family: var(--mono); font-size: 0.82rem; line-height: 1.55; }
    code { font-family: var(--mono); font-size: 0.86em; }
    .controls { display: flex; flex-wrap: wrap; gap: 0.55rem; align-items: center; margin-bottom: 0.75rem; }
    button, select { font: inherit; padding: 0.48rem 0.85rem; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); cursor: pointer; }
    button.primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
    ul { margin: 0.4rem 0 0; padding-left: 1.25rem; font-size: 0.9rem; }
    li { margin-bottom: 0.35rem; }
    a { color: var(--indigo); }
  </style>
</head>
<body>
  <main>
    <h1>かけあわせ — AI向け MCP &amp; ステートレス JSON API</h1>
    <p class="lead">DB保存なし・認証不要。AIエージェントやLLMがランダムな異分野ワードを取得してブレストするための MCP サーバー &amp; JSON REST API です。</p>

    <div class="badge-row">
      <span class="badge">Storage: None (Stateless)</span>
      <span class="badge">名詞 ${stats.nounCount.toLocaleString()}語 / ${stats.nounCategoryCount}分野</span>
      <span class="badge">動詞 ${stats.verbCount.toLocaleString()}語 / ${stats.verbCategoryCount}分野</span>
      <span class="badge">MCP Streamable HTTP: /mcp</span>
    </div>

    <section class="card">
      <h2>ライブ JSON テスト（<code>GET /api/roll</code>）</h2>
      <div class="controls">
        <select id="mode">
          <option value="2words">2つの単語 (2words)</option>
          <option value="2words_verb" selected>2つの単語＋動詞 (2words_verb)</option>
        </select>
        <select id="count">
          <option value="1">1件</option>
          <option value="3" selected>3件</option>
          <option value="5">5件</option>
        </select>
        <button type="button" id="rollBtn" class="primary">JSON を取得</button>
      </div>
      <pre id="output">読み込み中...</pre>
    </section>

    <section class="card">
      <h2>リモート MCP 接続設定（Streamable HTTP）</h2>
      <p style="margin:0;font-size:0.88rem;color:var(--muted);">Claude / Cursor / MCP 対応クライアントの設定に以下を追加してください。</p>
      <pre>${mcpConfig.replaceAll('<', '&lt;')}</pre>
      <ul>
        <li>Tools: <code>roll_idea_seeds</code>, <code>list_word_categories</code>, <code>search_words</code>, <code>get_brainstorm_prompts</code></li>
        <li>Resources: <code>kakeawase://stats</code>, <code>kakeawase://categories</code></li>
        <li>Prompt: <code>brainstorm_from_random_words</code></li>
      </ul>
    </section>

    <section class="card">
      <h2>JSON エンドポイント一覧</h2>
      <ul>
        <li><a href="/api/roll?mode=2words_verb&count=3"><code>GET /api/roll?mode=2words_verb&amp;count=3</code></a> — ランダム組み合わせ生成（POST JSON対応）</li>
        <li><a href="/api/categories"><code>GET /api/categories</code></a> — 名詞30分野・動詞10分野の一覧</li>
        <li><a href="/api/words?kind=noun&category=tech&limit=20"><code>GET /api/words</code></a> — 内蔵辞書の検索・閲覧</li>
        <li><a href="/api/prompts?random=true&count=3"><code>GET /api/prompts</code></a> — 発想ヒント20種</li>
        <li><a href="/openapi.json"><code>GET /openapi.json</code></a> — OpenAPI 3.1.0 スキーマ（GPT Actions / AIツール読込用）</li>
        <li><a href="/llms.txt"><code>GET /llms.txt</code></a> — LLM向けプレーンテキスト仕様</li>
        <li><a href="/api/health"><code>GET /api/health</code></a> — ヘルスチェック</li>
      </ul>
    </section>
  </main>
  <script>
    const out = document.getElementById('output');
    const modeEl = document.getElementById('mode');
    const countEl = document.getElementById('count');
    async function run() {
      out.textContent = '取得中...';
      const url = '/api/roll?mode=' + encodeURIComponent(modeEl.value) + '&count=' + encodeURIComponent(countEl.value);
      const res = await fetch(url);
      const data = await res.json();
      out.textContent = JSON.stringify(data, null, 2);
    }
    document.getElementById('rollBtn').addEventListener('click', run);
    run();
  </script>
</body>
</html>`;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Open CORS for browser-based MCP clients, AI sandboxes, and REST tools
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id, Last-Event-ID');
    res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });

  // Root discovery: JSON by default (curl / AI agents), interactive HTML if browser requests text/html
  app.get('/', (req, res) => {
    const baseUrl = getBaseUrl(req);
    const stats = getStats();
    const accept = req.get('accept') || '';
    if (accept.includes('text/html') && !accept.startsWith('application/json')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(renderHtmlLanding(baseUrl, stats));
    }

    return res.json({
      name: 'kakeawase-idea-mcp',
      description: 'AIエージェント・LLM向けステートレス（DB不要）ランダム単語アイデアメーカー MCP & JSON API',
      stateless: true,
      storage: 'none',
      stats,
      endpoints: {
        mcp: `${baseUrl}/mcp`,
        roll: `${baseUrl}/api/roll`,
        categories: `${baseUrl}/api/categories`,
        words: `${baseUrl}/api/words`,
        prompts: `${baseUrl}/api/prompts`,
        openapi: `${baseUrl}/openapi.json`,
        llmsTxt: `${baseUrl}/llms.txt`,
        health: `${baseUrl}/api/health`
      }
    });
  });

  app.get('/llms.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(buildLlmsTxt(getBaseUrl(req)));
  });

  app.get('/openapi.json', (req, res) => {
    res.json(buildOpenApiSpec(getBaseUrl(req)));
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'kakeawase-idea-mcp',
      mcpEndpoint: '/mcp',
      ...getStats()
    });
  });

  app.get('/api/categories', (req, res) => {
    const kind = ['all', 'noun', 'verb'].includes(req.query.kind) ? req.query.kind : 'all';
    res.json(listCategories({ kind }));
  });

  app.get('/api/words', (req, res) => {
    const kind = ['all', 'noun', 'verb'].includes(req.query.kind) ? req.query.kind : 'all';
    res.json(
      searchWords({
        kind,
        category: req.query.category,
        q: req.query.q,
        limit: req.query.limit,
        offset: req.query.offset
      })
    );
  });

  app.get('/api/prompts', (req, res) => {
    res.json(
      getPrompts({
        random: req.query.random === 'true' || req.query.random === '1',
        count: req.query.count
      })
    );
  });

  app.get('/api/roll', (req, res) => {
    res.json(
      rollIdeaSeeds({
        mode: req.query.mode,
        count: req.query.count,
        crossCategory: req.query.crossCategory,
        nounCategories: req.query.nounCategories,
        verbCategories: req.query.verbCategories,
        lockedWord1: req.query.lockedWord1,
        lockedWord2: req.query.lockedWord2,
        lockedVerb: req.query.lockedVerb,
        includePrompt: req.query.includePrompt
      })
    );
  });

  app.post('/api/roll', (req, res) => {
    res.json(rollIdeaSeeds(req.body || {}));
  });

  // Stateless Streamable HTTP MCP Endpoint (zero DB, zero in-memory session state)
  app.post('/mcp', async (req, res) => {
    const server = createKakeawaseMcpServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });

    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal server error', data: err.message },
          id: null
        });
      }
    }
  });

  app.get('/mcp', (_req, res) => {
    res.status(405).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed. This stateless MCP server accepts POST /mcp requests.'
      },
      id: null
    });
  });

  app.delete('/mcp', (_req, res) => {
    res.status(405).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed. Stateless MCP server has no persistent sessions to terminate.'
      },
      id: null
    });
  });

  return app;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const port = Number(process.env.PORT) || 3001;
  const host = '0.0.0.0';
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`かけあわせ MCP & JSON API 起動: http://${host}:${port} (Stateless / No DB)`);
  });
}
