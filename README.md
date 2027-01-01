# かけあわせ MCP & JSON API（AIエージェント向け・DB不要）

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/TakedaShinken/kakeawase-idea-mcp)

AIエージェントやLLMがそのまま使える **ステートレス（DB保存なし・認証不要）** のランダム単語アイデアメーカー **MCP サーバー（Streamable HTTP / stdio）** ＆ **JSON REST API** です。

- **名詞 30分野・1,310語** ＋ **動詞 10分野・260語** ＋ **発想ヒント 20種** を内蔵
- **DB不要** のため、Render の無料 Web Service だけで永続期限を気にせず運用できます

---

## 1. リモート MCP サーバーとして使う（Streamable HTTP）

Render へデプロイ後、MCP 対応クライアント（Claude / Cursor / Antigravity など）に以下を登録します。

```json
{
  "mcpServers": {
    "kakeawase-idea": {
      "url": "https://<your-service>.onrender.com/mcp"
    }
  }
}
```

### 提供する MCP ツール・リソース・プロンプト
- **Tools**
  - `roll_idea_seeds`: ランダムな `2words` または `2words_verb` を 1〜20件まとめて抽選（異分野ミックス・分野絞り込み・特定単語の固定に対応）
  - `list_word_categories`: 名詞30分野・動詞10分野のID・名称・サンプル語一覧を取得
  - `search_words`: 1,570語の内蔵辞書をキーワード／分野で検索
  - `get_brainstorm_prompts`: 発想の切り口ヒント（20種）を取得
- **Resources**
  - `kakeawase://stats` — 語彙統計 JSON
  - `kakeawase://categories` — 全40分野カタログ JSON
- **Prompt**
  - `brainstorm_from_random_words` — ランダム抽選した3組の単語からアイデアを自動ブレストするプロンプト

### ローカル stdio MCP として使う場合
```json
{
  "mcpServers": {
    "kakeawase-idea-local": {
      "command": "node",
      "args": ["/path/to/kakeawase-idea-mcp/src/stdio.js"]
    }
  }
}
```

---

## 2. JSON REST API として使う

```bash
# 2語＋動詞を3組ランダム取得
curl "https://<your-service>.onrender.com/api/roll?mode=2words_verb&count=3&crossCategory=true"

# 単語1を「AI」に固定し、別分野の名詞＋動詞を3組取得（POST JSON）
curl -X POST "https://<your-service>.onrender.com/api/roll" \
  -H "Content-Type: application/json" \
  -d '{"mode":"2words_verb","count":3,"lockedWord1":"AI"}'
```

- `GET /` — API・MCP メタ情報（JSON / ブラウザ閲覧時はライブテスト付きドキュメント）
- `GET /api/roll` / `POST /api/roll` — ランダム組み合わせ JSON
- `GET /api/categories` — 全40分野一覧 JSON
- `GET /api/words` — 単語検索 JSON
- `GET /api/prompts` — 発想ヒント JSON
- `GET /openapi.json` — OpenAPI 3.1.0 スキーマ（GPT Actions 等へそのままインポート可能）
- `GET /llms.txt` — LLM向けプレーンテキスト仕様
- `GET /api/health` — ヘルスチェック

---

## ローカル起動 & テスト

```bash
npm install
npm test
npm start
# => http://localhost:3001
```
