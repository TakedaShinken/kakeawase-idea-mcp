import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getStats,
  listCategories,
  searchWords,
  getPrompts,
  rollIdeaSeeds
} from './engine.js';

export function createKakeawaseMcpServer() {
  const server = new McpServer({
    name: 'kakeawase-idea-mcp',
    version: '1.0.0'
  });

  server.registerTool(
    'roll_idea_seeds',
    {
      title: 'ランダム単語の組み合わせを生成',
      description:
        '30分野・1,310語の名詞と10分野・260語の動詞から、一見関係のない「2つの単語」または「2つの単語＋1つの動詞」をランダムに抽選します（ステートレス・DB保存なし）。アイデア出し・企画立案・ブレストの種として利用できます。',
      inputSchema: {
        mode: z
          .enum(['2words', '2words_verb'])
          .default('2words')
          .describe('2words = 単語2つ / 2words_verb = 単語2つ＋動詞1つ'),
        count: z
          .number()
          .int()
          .min(1)
          .max(20)
          .default(1)
          .describe('一度に生成する組み合わせの数（1〜20）'),
        crossCategory: z
          .boolean()
          .default(true)
          .describe('true の場合、単語1と単語2を必ず異なる分野から抽選します'),
        nounCategories: z
          .array(z.string())
          .optional()
          .describe('名詞の分野IDで絞り込む場合に指定（list_word_categories で確認可能）'),
        verbCategories: z
          .array(z.string())
          .optional()
          .describe('動詞の分野IDで絞り込む場合に指定（mode=2words_verb 時のみ有効）'),
        lockedWord1: z
          .string()
          .optional()
          .describe('単語1を任意の言葉に固定する場合に指定（辞書外の単語も指定可）'),
        lockedWord2: z
          .string()
          .optional()
          .describe('単語2を任意の言葉に固定する場合に指定'),
        lockedVerb: z
          .string()
          .optional()
          .describe('動詞を任意の言葉に固定する場合に指定（mode=2words_verb 時）'),
        includePrompt: z
          .boolean()
          .default(true)
          .describe('発想を広げる切り口ヒントを添付するかどうか')
      }
    },
    async (args) => {
      const result = rollIdeaSeeds(args);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2)
          }
        ],
        structuredContent: result
      };
    }
  );

  server.registerTool(
    'list_word_categories',
    {
      title: '単語カテゴリ一覧を取得',
      description:
        '内蔵辞書に含まれる名詞30分野・動詞10分野のカテゴリID・名称・収録語数・サンプル単語を返します。roll_idea_seeds の分野絞り込みに利用できます。',
      inputSchema: {
        kind: z
          .enum(['all', 'noun', 'verb'])
          .default('all')
          .describe('取得対象: all / noun / verb')
      }
    },
    async ({ kind }) => {
      const result = listCategories({ kind });
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        structuredContent: result
      };
    }
  );

  server.registerTool(
    'search_words',
    {
      title: '内蔵辞書から単語を検索・閲覧',
      description:
        '内蔵されている1,570語の名詞・動詞をキーワードやカテゴリIDで検索・一覧取得します。',
      inputSchema: {
        kind: z.enum(['all', 'noun', 'verb']).default('all').describe('品詞フィルタ'),
        category: z.string().optional().describe('カテゴリIDまたはカテゴリ名の一部'),
        q: z.string().optional().describe('検索キーワード'),
        limit: z.number().int().min(1).max(200).default(50).describe('取得件数上限（1〜200）'),
        offset: z.number().int().min(0).default(0).describe('取得開始位置')
      }
    },
    async (args) => {
      const result = searchWords(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        structuredContent: result
      };
    }
  );

  server.registerTool(
    'get_brainstorm_prompts',
    {
      title: '発想の切り口ヒントを取得',
      description:
        '組み合わせた単語から発想を広げるための20種類の切り口ヒントをランダムまたは全件取得します。',
      inputSchema: {
        random: z.boolean().default(true).describe('true でランダム取得、false で全20件取得'),
        count: z.number().int().min(1).max(20).default(3).describe('random=true 時の取得件数')
      }
    },
    async (args) => {
      const result = getPrompts(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        structuredContent: result
      };
    }
  );

  server.registerResource(
    'wordbank-stats',
    'kakeawase://stats',
    {
      title: '単語バンク統計情報',
      description: '収録されている名詞数・動詞数・分野数・組み合わせ総数の統計JSON',
      mimeType: 'application/json'
    },
    async () => ({
      contents: [
        {
          uri: 'kakeawase://stats',
          mimeType: 'application/json',
          text: JSON.stringify(getStats(), null, 2)
        }
      ]
    })
  );

  server.registerResource(
    'wordbank-categories',
    'kakeawase://categories',
    {
      title: '全40分野カテゴリ一覧',
      description: '名詞30分野と動詞10分野のID・名称・サンプル語一覧JSON',
      mimeType: 'application/json'
    },
    async () => ({
      contents: [
        {
          uri: 'kakeawase://categories',
          mimeType: 'application/json',
          text: JSON.stringify(listCategories({ kind: 'all' }), null, 2)
        }
      ]
    })
  );

  server.registerPrompt(
    'brainstorm_from_random_words',
    {
      title: 'ランダム単語のかけあわせブレスト',
      description:
        'ランダムに抽選した単語の組み合わせを使って、斬新で具体的なアイデアを複数案生成するプロンプトを作ります。',
      argsSchema: {
        mode: z.enum(['2words', '2words_verb']).optional().describe('2words または 2words_verb'),
        theme: z.string().optional().describe('任意のテーマや対象領域（例：スマホアプリ、地域活性化）')
      }
    },
    async ({ mode = '2words_verb', theme }) => {
      const rolled = rollIdeaSeeds({ mode, count: 3, crossCategory: true, includePrompt: true });
      const lines = rolled.seeds.map(
        (s, idx) =>
          `${idx + 1}. **${s.formula}**（${s.word1.categoryName} × ${s.word2.categoryName}${
            s.verb ? ` × ${s.verb.categoryName}` : ''
          }）\n   - 切り口ヒント：${s.prompt}`
      );
      const themeLine = theme ? `\n対象テーマ・領域：「${theme}」\n` : '';
      return {
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `以下のランダムに選ばれた「一見関係のない単語の組み合わせ」から、意外性がありつつ実現したくなるアイデアを各組み合わせにつき1つずつ（計3案）提案してください。${themeLine}\n${lines.join('\n')}\n\n各アイデアについて「タイトル」「どんな体験・仕組みか」「誰のどんな課題を解決する／何が面白いか」を簡潔にまとめてください。`
            }
          }
        ]
      };
    }
  );

  return server;
}
