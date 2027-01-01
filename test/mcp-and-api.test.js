import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createApp } from '../src/server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runTests() {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. JSON discovery & health
    const rootJson = await fetch(`${baseUrl}/`, { headers: { Accept: 'application/json' } }).then((r) => r.json());
    assert.equal(rootJson.stateless, true);
    assert.equal(rootJson.storage, 'none');
    assert.equal(rootJson.endpoints.mcp, `${baseUrl}/mcp`);

    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.nounCount, 1310);
    assert.equal(health.verbCount, 260);
    console.log('PASS: Root JSON discovery & health check');

    // 2. JSON REST roll (GET & POST), categories, words, prompts, openapi, llms.txt
    const rollGet = await fetch(`${baseUrl}/api/roll?mode=2words_verb&count=5&crossCategory=true`).then((r) =>
      r.json()
    );
    assert.equal(rollGet.mode, '2words_verb');
    assert.equal(rollGet.seeds.length, 5);
    for (const s of rollGet.seeds) {
      assert.notEqual(s.word1.categoryId, s.word2.categoryId);
      assert.ok(s.verb?.word);
      assert.ok(s.formula.includes('×'));
      assert.ok(s.prompt);
    }

    const rollPost = await fetch(`${baseUrl}/api/roll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: '2words',
        count: 3,
        lockedWord1: 'AI',
        includePrompt: false
      })
    }).then((r) => r.json());
    assert.equal(rollPost.seeds.length, 3);
    assert.equal(rollPost.seeds[0].word1.word, 'AI');
    assert.equal(rollPost.seeds[0].verb, null);
    assert.equal(rollPost.seeds[0].prompt, undefined);

    const cats = await fetch(`${baseUrl}/api/categories`).then((r) => r.json());
    assert.equal(cats.nounCategories.length, 30);
    assert.equal(cats.verbCategories.length, 10);

    const searched = await fetch(`${baseUrl}/api/words?kind=noun&category=tech&limit=10`).then((r) => r.json());
    assert.equal(searched.words.length, 10);

    const openapi = await fetch(`${baseUrl}/openapi.json`).then((r) => r.json());
    assert.equal(openapi.openapi, '3.1.0');
    assert.ok(openapi.paths['/api/roll']);

    const llmsTxt = await fetch(`${baseUrl}/llms.txt`).then((r) => r.text());
    assert.ok(llmsTxt.includes('/mcp'));
    console.log('PASS: JSON REST API, OpenAPI 3.1, and llms.txt');

    // 3. Real MCP Streamable HTTP Client over POST /mcp
    const httpClient = new Client({ name: 'test-http-client', version: '1.0.0' });
    const httpTransport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
    await httpClient.connect(httpTransport);

    const tools = await httpClient.listTools();
    const toolNames = tools.tools.map((t) => t.name).sort();
    assert.deepEqual(toolNames, [
      'get_brainstorm_prompts',
      'list_word_categories',
      'roll_idea_seeds',
      'search_words'
    ]);

    const rollResult = await httpClient.callTool({
      name: 'roll_idea_seeds',
      arguments: { mode: '2words_verb', count: 3, crossCategory: true, lockedWord1: '銭湯' }
    });
    const parsedRoll = JSON.parse(rollResult.content[0].text);
    assert.equal(parsedRoll.seeds.length, 3);
    assert.equal(parsedRoll.seeds[0].word1.word, '銭湯');
    assert.ok(parsedRoll.seeds[0].verb.word);

    const catResult = await httpClient.callTool({
      name: 'list_word_categories',
      arguments: { kind: 'all' }
    });
    const parsedCats = JSON.parse(catResult.content[0].text);
    assert.equal(parsedCats.nounCategories.length, 30);

    const resources = await httpClient.listResources();
    assert.equal(resources.resources.length, 2);
    const statsRes = await httpClient.readResource({ uri: 'kakeawase://stats' });
    assert.equal(JSON.parse(statsRes.contents[0].text).storage, 'none');

    const promptRes = await httpClient.getPrompt({
      name: 'brainstorm_from_random_words',
      arguments: { mode: '2words_verb', theme: 'AIアプリ' }
    });
    assert.ok(promptRes.messages[0].content.text.includes('AIアプリ'));
    await httpClient.close();
    console.log('PASS: MCP Streamable HTTP (tools, resources, prompts)');

    // 4. Real MCP stdio Client
    const stdioClient = new Client({ name: 'test-stdio-client', version: '1.0.0' });
    const stdioTransport = new StdioClientTransport({
      command: process.execPath,
      args: [path.resolve(__dirname, '..', 'src', 'stdio.js')]
    });
    await stdioClient.connect(stdioTransport);
    const stdioRoll = await stdioClient.callTool({
      name: 'roll_idea_seeds',
      arguments: { mode: '2words', count: 2 }
    });
    const parsedStdio = JSON.parse(stdioRoll.content[0].text);
    assert.equal(parsedStdio.seeds.length, 2);
    await stdioClient.close();
    console.log('PASS: MCP stdio transport');

    console.log('\nALL MCP & JSON API TESTS PASSED!');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
