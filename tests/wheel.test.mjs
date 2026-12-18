import assert from 'node:assert/strict';
import { test } from 'node:test';
import en from '../locales/en.mjs';
import { families, findPath, validateLocale } from '../wheel.mjs';

test('all labels and branches match the Calm reference clockwise from the top', () => {
  validateLocale(en, en);
  const label = (node) => en.feelings[node.id][0];
  const outline = families.flatMap((family) => [
    label(family),
    ...family.children.map((node) => `  ${label(node)}: ${node.children.map(label).join(', ')}`),
  ]).join('\n');
  assert.equal(outline, `Fearful
  Scared: Helpless, Frightened
  Anxious: Overwhelmed, Worried
  Insecure: Inadequate, Inferior
  Weak: Worthless, Insignificant
  Rejected: Excluded, Persecuted
  Threatened: Nervous, Exposed
Angry
  Let down: Betrayed, Resentful
  Humiliated: Disrespected, Ridiculed
  Bitter: Indignant, Violated
  Mad: Furious, Jealous
  Aggressive: Provoked, Hostile
  Frustrated: Infuriated, Annoyed
  Distant: Withdrawn, Numb
  Critical: Sceptical, Dismissive
Disgusted
  Disapproving: Judgmental, Embarrassed
  Disappointed: Appalled, Revolted
  Awful: Nauseated, Detestable
  Repelled: Horrified, Hesitant
Sad
  Hurt: Embarrassed, Disappointed
  Depressed: Inferior, Empty
  Guilty: Remorseful, Ashamed
  Despair: Powerless, Grief
  Vulnerable: Fragile, Victimised
  Lonely: Abandoned, Isolated
Happy
  Optimistic: Inspired, Hopeful
  Trusting: Intimate, Sensitive
  Peaceful: Thankful, Loving
  Powerful: Creative, Courageous
  Accepted: Valued, Respected
  Proud: Confident, Successful
  Interested: Inquisitive, Curious
  Content: Joyful, Free
  Playful: Cheeky, Aroused
Surprised
  Excited: Energetic, Eager
  Amazed: Awe, Astonished
  Confused: Perplexed, Disillusioned
  Startled: Dismayed, Shocked
Bad
  Tired: Unfocused, Sleepy
  Stressed: Out of control, Overwhelmed
  Busy: Rushed, Pressured
  Bored: Apathetic, Indifferent`);
});

test('locale validation rejects a missing description', () => {
  const incomplete = structuredClone(en);
  incomplete.feelings['angry.let-down.betrayed'][1] = ' ';
  assert.throws(() => validateLocale(incomplete, en), /angry\.let-down\.betrayed/);
  delete incomplete.feelings['angry.let-down.betrayed'][1];
  assert.throws(() => validateLocale(incomplete, en), /angry\.let-down\.betrayed/);
});

test('drilldown distinguishes duplicated labels and rejects invalid paths', () => {
  const path = ['angry', 'angry.let-down', 'angry.let-down.betrayed'];
  assert.deepEqual(findPath(path).map(({ id }) => id), path);
  assert.throws(() => findPath(['angry', 'sad.hurt']), RangeError);
  assert.throws(() => findPath(['angry', 'angry.let-down.betrayed']), RangeError);
  const sad = findPath(['sad', 'sad.hurt', 'sad.hurt.embarrassed']).at(-1);
  const disgusted = findPath(['disgusted', 'disgusted.disapproving', 'disgusted.disapproving.embarrassed']).at(-1);
  assert.equal(en.feelings[sad.id][0], en.feelings[disgusted.id][0]);
  assert.notEqual(en.feelings[sad.id][1], en.feelings[disgusted.id][1]);
});
