import {
  BUILTIN_NOUN_CATEGORIES,
  BUILTIN_VERB_CATEGORIES,
  BRAINSTORM_PROMPTS
} from './wordBank.js';

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function resolveWordMetadata(wordText, kind) {
  const clean = String(wordText || '').trim();
  if (!clean) return null;
  const list = kind === 'verb' ? BUILTIN_VERB_CATEGORIES : BUILTIN_NOUN_CATEGORIES;
  for (const cat of list) {
    if (cat.words.includes(clean)) {
      return { word: clean, categoryId: cat.id, categoryName: cat.name };
    }
  }
  return {
    word: clean,
    categoryId: 'custom',
    categoryName: kind === 'verb' ? '指定動詞' : '指定単語'
  };
}

export function getStats() {
  const nounCount = BUILTIN_NOUN_CATEGORIES.reduce((sum, c) => sum + c.words.length, 0);
  const verbCount = BUILTIN_VERB_CATEGORIES.reduce((sum, c) => sum + c.words.length, 0);
  const twoWordCombinations = Math.floor((nounCount * (nounCount - 1)) / 2);
  const threePartCombinations = twoWordCombinations * verbCount;

  return {
    stateless: true,
    storage: 'none',
    nounCategoryCount: BUILTIN_NOUN_CATEGORIES.length,
    verbCategoryCount: BUILTIN_VERB_CATEGORIES.length,
    nounCount,
    verbCount,
    totalWords: nounCount + verbCount,
    promptCount: BRAINSTORM_PROMPTS.length,
    twoWordCombinations,
    threePartCombinations
  };
}

export function listCategories({ kind = 'all' } = {}) {
  const format = (cats) =>
    cats.map((c) => ({
      id: c.id,
      name: c.name,
      count: c.words.length,
      sampleWords: c.words.slice(0, 6)
    }));

  const result = {};
  if (kind === 'all' || kind === 'noun') {
    result.nounCategories = format(BUILTIN_NOUN_CATEGORIES);
  }
  if (kind === 'all' || kind === 'verb') {
    result.verbCategories = format(BUILTIN_VERB_CATEGORIES);
  }
  result.stats = getStats();
  return result;
}

export function searchWords({ kind = 'all', category = '', q = '', limit = 50, offset = 0 } = {}) {
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  const safeOffset = Math.max(0, Number(offset) || 0);
  const catFilter = String(category || '').trim().toLowerCase();
  const qLower = String(q || '').trim().toLowerCase();

  const items = [];
  if (kind === 'all' || kind === 'noun') {
    for (const c of BUILTIN_NOUN_CATEGORIES) {
      if (catFilter && c.id.toLowerCase() !== catFilter && !c.name.toLowerCase().includes(catFilter)) {
        continue;
      }
      for (const word of c.words) {
        if (!qLower || word.toLowerCase().includes(qLower) || c.name.toLowerCase().includes(qLower)) {
          items.push({ kind: 'noun', word, categoryId: c.id, categoryName: c.name });
        }
      }
    }
  }

  if (kind === 'all' || kind === 'verb') {
    for (const c of BUILTIN_VERB_CATEGORIES) {
      if (catFilter && c.id.toLowerCase() !== catFilter && !c.name.toLowerCase().includes(catFilter)) {
        continue;
      }
      for (const word of c.words) {
        if (!qLower || word.toLowerCase().includes(qLower) || c.name.toLowerCase().includes(qLower)) {
          items.push({ kind: 'verb', word, categoryId: c.id, categoryName: c.name });
        }
      }
    }
  }

  return {
    total: items.length,
    limit: safeLimit,
    offset: safeOffset,
    words: items.slice(safeOffset, safeOffset + safeLimit)
  };
}

export function getPrompts({ random = false, count = 1 } = {}) {
  if (!random) {
    return {
      total: BRAINSTORM_PROMPTS.length,
      prompts: [...BRAINSTORM_PROMPTS]
    };
  }
  const safeCount = Math.min(BRAINSTORM_PROMPTS.length, Math.max(1, Number(count) || 1));
  const shuffled = [...BRAINSTORM_PROMPTS].sort(() => Math.random() - 0.5);
  return {
    total: BRAINSTORM_PROMPTS.length,
    prompts: shuffled.slice(0, safeCount)
  };
}

export function rollIdeaSeeds({
  mode = '2words',
  count = 1,
  crossCategory = true,
  nounCategories = [],
  verbCategories = [],
  lockedWord1 = '',
  lockedWord2 = '',
  lockedVerb = '',
  includePrompt = true
} = {}) {
  const normalizedMode = mode === '2words_verb' ? '2words_verb' : '2words';
  const safeCount = Math.min(20, Math.max(1, Number(count) || 1));
  const useCrossCategory = crossCategory !== false && crossCategory !== 'false';
  const usePrompt = includePrompt !== false && includePrompt !== 'false';

  const selectedNounIds = Array.isArray(nounCategories)
    ? nounCategories.map((s) => String(s).trim()).filter(Boolean)
    : String(nounCategories || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  const selectedVerbIds = Array.isArray(verbCategories)
    ? verbCategories.map((s) => String(s).trim()).filter(Boolean)
    : String(verbCategories || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  const allowedNounCats =
    selectedNounIds.length > 0
      ? BUILTIN_NOUN_CATEGORIES.filter((c) => selectedNounIds.includes(c.id))
      : BUILTIN_NOUN_CATEGORIES;
  const effectiveNounCats = allowedNounCats.length > 0 ? allowedNounCats : BUILTIN_NOUN_CATEGORIES;
  const flatNouns = effectiveNounCats.flatMap((c) =>
    c.words.map((w) => ({ word: w, categoryId: c.id, categoryName: c.name }))
  );

  const allowedVerbCats =
    selectedVerbIds.length > 0
      ? BUILTIN_VERB_CATEGORIES.filter((c) => selectedVerbIds.includes(c.id))
      : BUILTIN_VERB_CATEGORIES;
  const effectiveVerbCats = allowedVerbCats.length > 0 ? allowedVerbCats : BUILTIN_VERB_CATEGORIES;
  const flatVerbs = effectiveVerbCats.flatMap((c) =>
    c.words.map((w) => ({ word: w, categoryId: c.id, categoryName: c.name }))
  );

  const fixed1 = resolveWordMetadata(lockedWord1, 'noun');
  const fixed2 = resolveWordMetadata(lockedWord2, 'noun');
  const fixedV = resolveWordMetadata(lockedVerb, 'verb');

  const seeds = [];
  const seenKeys = new Set();

  for (let i = 0; i < safeCount; i++) {
    let candidate = null;
    for (let attempt = 0; attempt < 25; attempt++) {
      let word1 = fixed1;
      if (!word1) {
        const excludedWord = fixed2?.word || null;
        const excludedCat =
          useCrossCategory && effectiveNounCats.length > 1 ? fixed2?.categoryId : null;
        let pool = flatNouns.filter(
          (n) => n.word !== excludedWord && (!excludedCat || n.categoryId !== excludedCat)
        );
        if (pool.length === 0) pool = flatNouns.filter((n) => n.word !== excludedWord);
        word1 = pickRandom(pool);
      }

      let word2 = fixed2;
      if (!word2) {
        let pool = flatNouns.filter((n) => n.word !== word1.word);
        if (useCrossCategory && effectiveNounCats.length > 1) {
          const crossPool = pool.filter((n) => n.categoryId !== word1.categoryId);
          if (crossPool.length > 0) pool = crossPool;
        }
        word2 = pickRandom(pool);
      }

      let verb = null;
      if (normalizedMode === '2words_verb') {
        verb = fixedV || pickRandom(flatVerbs);
      }

      const key = `${word1.word}|${word2.word}|${verb?.word || ''}`;
      candidate = {
        word1,
        word2,
        verb,
        formula:
          normalizedMode === '2words_verb' && verb
            ? `${word1.word} × ${word2.word} を ${verb.word}`
            : `${word1.word} × ${word2.word}`,
        ...(usePrompt ? { prompt: pickRandom(BRAINSTORM_PROMPTS) } : {})
      };

      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        break;
      }
    }
    seeds.push(candidate);
  }

  return {
    mode: normalizedMode,
    crossCategory: useCrossCategory,
    count: seeds.length,
    seeds
  };
}
