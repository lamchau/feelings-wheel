export const wheelDepth = 3;

// Families are ordered clockwise from the top of the reference wheel.
export const families = [
  ['fearful', [
    ['scared', ['helpless', 'frightened']],
    ['anxious', ['overwhelmed', 'worried']],
    ['insecure', ['inadequate', 'inferior']],
    ['weak', ['worthless', 'insignificant']],
    ['rejected', ['excluded', 'persecuted']],
    ['threatened', ['nervous', 'exposed']],
  ]],
  ['angry', [
    ['let-down', ['betrayed', 'resentful']],
    ['humiliated', ['disrespected', 'ridiculed']],
    ['bitter', ['indignant', 'violated']],
    ['mad', ['furious', 'jealous']],
    ['aggressive', ['provoked', 'hostile']],
    ['frustrated', ['infuriated', 'annoyed']],
    ['distant', ['withdrawn', 'numb']],
    ['critical', ['sceptical', 'dismissive']],
  ]],
  ['disgusted', [
    ['disapproving', ['judgmental', 'embarrassed']],
    ['disappointed', ['appalled', 'revolted']],
    ['awful', ['nauseated', 'detestable']],
    ['repelled', ['horrified', 'hesitant']],
  ]],
  ['sad', [
    ['hurt', ['embarrassed', 'disappointed']],
    ['depressed', ['inferior', 'empty']],
    ['guilty', ['remorseful', 'ashamed']],
    ['despair', ['powerless', 'grief']],
    ['vulnerable', ['fragile', 'victimised']],
    ['lonely', ['abandoned', 'isolated']],
  ]],
  ['happy', [
    ['optimistic', ['inspired', 'hopeful']],
    ['trusting', ['intimate', 'sensitive']],
    ['peaceful', ['thankful', 'loving']],
    ['powerful', ['creative', 'courageous']],
    ['accepted', ['valued', 'respected']],
    ['proud', ['confident', 'successful']],
    ['interested', ['inquisitive', 'curious']],
    ['content', ['joyful', 'free']],
    ['playful', ['cheeky', 'aroused']],
  ]],
  ['surprised', [
    ['excited', ['energetic', 'eager']],
    ['amazed', ['awe', 'astonished']],
    ['confused', ['perplexed', 'disillusioned']],
    ['startled', ['dismayed', 'shocked']],
  ]],
  ['bad', [
    ['tired', ['unfocused', 'sleepy']],
    ['stressed', ['out-of-control', 'overwhelmed']],
    ['busy', ['rushed', 'pressured']],
    ['bored', ['apathetic', 'indifferent']],
  ]],
].map(([id, feelings]) => ({
  id,
  children: feelings.map(([key, specifics]) => ({
    id: `${id}.${key}`,
    children: specifics.map((specific) => ({
      id: `${id}.${key}.${specific}`, children: [],
    })),
  })),
}));

export function findPath(ids) {
  let level = families;
  return ids.map((id) => {
    const node = level.find((candidate) => candidate.id === id);
    if (!node) throw new RangeError(`Invalid wheel path: ${ids.join(' / ')}`);
    level = node.children;
    return node;
  });
}

export function validateLocale(locale, fallback) {
  const ids = new Set();
  if (fallback) {
    for (const key of Object.keys(fallback.ui)) {
      if (!locale.ui[key]?.trim()) throw new Error(`Missing UI text: ${key}`);
    }
  }
  function visit(nodes, depth) {
    for (const { id, children } of nodes) {
      if (ids.has(id)) throw new Error(`Duplicate feeling: ${id}`);
      ids.add(id);
      const text = locale.feelings[id];
      if (!Array.isArray(text) || text.length !== 2 ||
          ![text[0], text[1]].every((value) => typeof value === 'string' && value.trim())) {
        throw new Error(`Missing label or description: ${id}`);
      }
      const shouldBeLeaf = depth === wheelDepth;
      const isLeaf = children.length === 0;
      if (shouldBeLeaf !== isLeaf) {
        throw new Error(`Invalid depth: ${id}`);
      }
      visit(children, depth + 1);
    }
  }
  visit(families, 1);
}
