export function buildOpenApiSpec(baseUrl) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'かけあわせ Idea Maker MCP & JSON API',
      version: '1.0.0',
      description:
        '30分野・1,310語の名詞と10分野・260語の動詞から、ランダムに「2つの単語」または「2つの単語＋1つの動詞」を返すステートレス（DB不要）API & MCP サーバー。'
    },
    servers: [{ url: baseUrl }],
    paths: {
      '/api/roll': {
        get: {
          operationId: 'rollIdeaSeedsGet',
          summary: 'ランダムな単語の組み合わせをJSONで取得',
          parameters: [
            {
              name: 'mode',
              in: 'query',
              schema: { type: 'string', enum: ['2words', '2words_verb'], default: '2words' }
            },
            {
              name: 'count',
              in: 'query',
              schema: { type: 'integer', minimum: 1, maximum: 20, default: 1 }
            },
            {
              name: 'crossCategory',
              in: 'query',
              schema: { type: 'boolean', default: true }
            },
            {
              name: 'nounCategories',
              in: 'query',
              description: 'カンマ区切りの名詞カテゴリID（例: tech,food）',
              schema: { type: 'string' }
            },
            {
              name: 'verbCategories',
              in: 'query',
              description: 'カンマ区切りの動詞カテゴリID（例: connect,transform）',
              schema: { type: 'string' }
            },
            {
              name: 'lockedWord1',
              in: 'query',
              schema: { type: 'string' }
            },
            {
              name: 'lockedWord2',
              in: 'query',
              schema: { type: 'string' }
            },
            {
              name: 'lockedVerb',
              in: 'query',
              schema: { type: 'string' }
            },
            {
              name: 'includePrompt',
              in: 'query',
              schema: { type: 'boolean', default: true }
            }
          ],
          responses: {
            '200': {
              description: '生成された単語組み合わせのJSON',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/RollResponse' }
                }
              }
            }
          }
        },
        post: {
          operationId: 'rollIdeaSeedsPost',
          summary: 'JSONボディ指定でランダムな単語の組み合わせを取得',
          requestBody: {
            required: false,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RollRequest' }
              }
            }
          },
          responses: {
            '200': {
              description: '生成された単語組み合わせのJSON',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/RollResponse' }
                }
              }
            }
          }
        }
      },
      '/api/categories': {
        get: {
          operationId: 'listWordCategories',
          summary: '名詞30分野・動詞10分野のカテゴリ一覧を取得',
          parameters: [
            {
              name: 'kind',
              in: 'query',
              schema: { type: 'string', enum: ['all', 'noun', 'verb'], default: 'all' }
            }
          ],
          responses: {
            '200': { description: 'カテゴリ一覧JSON' }
          }
        }
      },
      '/api/words': {
        get: {
          operationId: 'searchWords',
          summary: '内蔵辞書（1,570語）を検索・閲覧',
          parameters: [
            { name: 'kind', in: 'query', schema: { type: 'string', enum: ['all', 'noun', 'verb'], default: 'all' } },
            { name: 'category', in: 'query', schema: { type: 'string' } },
            { name: 'q', in: 'query', schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 } },
            { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } }
          ],
          responses: {
            '200': { description: '単語検索結果JSON' }
          }
        }
      },
      '/api/prompts': {
        get: {
          operationId: 'getBrainstormPrompts',
          summary: '発想の切り口ヒント（全20種）を取得',
          parameters: [
            { name: 'random', in: 'query', schema: { type: 'boolean', default: false } },
            { name: 'count', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 20, default: 3 } }
          ],
          responses: {
            '200': { description: '発想ヒントJSON' }
          }
        }
      },
      '/api/health': {
        get: {
          operationId: 'healthCheck',
          summary: 'ヘルスチェック',
          responses: {
            '200': { description: '稼働ステータスJSON' }
          }
        }
      }
    },
    components: {
      schemas: {
        RollRequest: {
          type: 'object',
          properties: {
            mode: { type: 'string', enum: ['2words', '2words_verb'], default: '2words' },
            count: { type: 'integer', minimum: 1, maximum: 20, default: 1 },
            crossCategory: { type: 'boolean', default: true },
            nounCategories: { type: 'array', items: { type: 'string' } },
            verbCategories: { type: 'array', items: { type: 'string' } },
            lockedWord1: { type: 'string' },
            lockedWord2: { type: 'string' },
            lockedVerb: { type: 'string' },
            includePrompt: { type: 'boolean', default: true }
          }
        },
        WordEntry: {
          type: 'object',
          properties: {
            word: { type: 'string' },
            categoryId: { type: 'string' },
            categoryName: { type: 'string' }
          }
        },
        IdeaSeed: {
          type: 'object',
          properties: {
            word1: { $ref: '#/components/schemas/WordEntry' },
            word2: { $ref: '#/components/schemas/WordEntry' },
            verb: { anyOf: [{ $ref: '#/components/schemas/WordEntry' }, { type: 'null' }] },
            formula: { type: 'string' },
            prompt: { type: 'string' }
          }
        },
        RollResponse: {
          type: 'object',
          properties: {
            mode: { type: 'string', enum: ['2words', '2words_verb'] },
            crossCategory: { type: 'boolean' },
            count: { type: 'integer' },
            seeds: { type: 'array', items: { $ref: '#/components/schemas/IdeaSeed' } }
          }
        }
      }
    }
  };
}
