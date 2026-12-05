import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseStory, newStoryState } from '../src/stories/storyEngine.js';
import trumpDate from '../src/stories/trumpDate.js';

const story = {
  start: 'intro',
  stats: { affection: 20, confiance: 20 },
  nodes: {
    intro: { choices: [
      { effects: { affection: 40, confiance: 30 }, next: (stats) => stats.affection >= 50 ? 'romance' : 'friends' },
      { effects: { affection: -50, confiance: 200 }, next: 'friends' },
    ] },
    romance: { ending: true },
    friends: { ending: true },
  },
};

test('choices change relationship stats and select an ending', () => {
  const state = newStoryState(story);
  chooseStory(story, state, 0);
  assert.deepEqual(state, { node: 'romance', stats: { affection: 60, confiance: 50 } });
  assert.deepEqual(story.stats, { affection: 20, confiance: 20 });
});

test('relationship stats stay between zero and one hundred', () => {
  const state = newStoryState(story);
  chooseStory(story, state, 1);
  assert.deepEqual(state, { node: 'friends', stats: { affection: 0, confiance: 100 } });
});

test('invalid choices and destinations fail without changing progress', () => {
  const state = newStoryState(story);
  assert.throws(() => chooseStory(story, state, 3), /Choix d'histoire invalide/);
  const broken = {
    ...story,
    nodes: { intro: { choices: [{ effects: { affection: 10 }, next: 'missing' }] } },
  };
  assert.throws(() => chooseStory(broken, state, 0), /Scène d'histoire inconnue/);
  assert.deepEqual(state, newStoryState(story));
});

test('a romantic date reaches a mutually agreed kiss and romantic ending', () => {
  const state = newStoryState(trumpDate);
  for (const index of [0, 0, 0, 0, 0, 0, 2, 0, 0]) chooseStory(trumpDate, state, index);
  assert.equal(state.node, 'moment');
  chooseStory(trumpDate, state, 0);
  assert.equal(state.node, 'kissYes');
  chooseStory(trumpDate, state, 0);
  assert.match(trumpDate.nodes.ending.text(state.stats), /deuxième rendez-vous/);
});

test('a less romantic date can decline a kiss and end as friends', () => {
  const state = newStoryState(trumpDate);
  for (const index of [0, 0, 1, 0, 0, 0, 2, 2, 0]) chooseStory(trumpDate, state, index);
  assert.equal(state.node, 'moment');
  chooseStory(trumpDate, state, 0);
  assert.equal(state.node, 'kissNo');
  chooseStory(trumpDate, state, 0);
  assert.match(trumpDate.nodes.ending.text(state.stats), /comme amis/);
});

test('holding hands depends on both characters being comfortable', () => {
  const warm = { node: 'moment', stats: { affection: 55, confiance: 35, etincelle: 45 } };
  const distant = { node: 'moment', stats: { affection: 20, confiance: 20, etincelle: 20 } };
  chooseStory(trumpDate, warm, 1);
  chooseStory(trumpDate, distant, 1);
  assert.equal(warm.node, 'handYes');
  assert.equal(distant.node, 'handNo');
});

test('taking things slowly never forces a physical gesture in the ending', () => {
  const state = newStoryState(trumpDate);
  for (const index of [0, 0, 0, 0, 0, 0, 2, 2, 0, 2, 0]) chooseStory(trumpDate, state, index);
  assert.equal(state.node, 'ending');
  assert.match(trumpDate.nodes.ending.text(state.stats), /deuxième rendez-vous/);
  assert.doesNotMatch(trumpDate.nodes.ending.text(state.stats), /main|baiser/);
});

test('the island conversation hints at a future invitation and returns to the date', () => {
  for (const friendChoice of [0, 1]) {
    for (const islandChoice of [0, 1, 2]) {
      const state = { node: 'oldFriend', stats: { ...trumpDate.stats } };
      chooseStory(trumpDate, state, friendChoice);
      chooseStory(trumpDate, state, 0);
      assert.equal(state.node, 'islandTalk');
      chooseStory(trumpDate, state, islandChoice);
      assert.match(state.node, /^island(Curious|Maybe|Decline)$/);
      chooseStory(trumpDate, state, 0);
      assert.equal(state.node, 'dance');
    }
  }
  const skip = { node: 'oldFriend', stats: { ...trumpDate.stats } };
  chooseStory(trumpDate, skip, 2);
  assert.equal(skip.node, 'dance');
});

test('every date choice leads to an existing scene for low and high relationship stats', () => {
  for (const [node, scene] of Object.entries(trumpDate.nodes)) {
    for (const [index] of (scene.choices ?? []).entries()) {
      for (const value of [0, 100]) {
        const stats = Object.fromEntries(Object.keys(trumpDate.stats).map((key) => [key, value]));
        assert.doesNotThrow(() => chooseStory(trumpDate, { node, stats }, index), `${node} choice ${index}`);
      }
    }
  }
});
