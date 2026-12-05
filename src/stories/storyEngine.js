export function newStoryState(story) {
  return { node: story.start, stats: { ...story.stats } };
}

export function chooseStory(story, state, index) {
  const node = story.nodes[state.node];
  const choice = node?.choices?.[index];
  if (!choice) throw new Error(`Choix d'histoire invalide : ${state.node}, ${index}.`);

  const stats = { ...state.stats };
  for (const [key, change] of Object.entries(choice.effects ?? {})) {
    if (!(key in stats) || !Number.isFinite(change)) throw new Error(`Statistique d'histoire invalide : ${key}.`);
    stats[key] = Math.max(0, Math.min(100, stats[key] + change));
  }
  const next = typeof choice.next === 'function' ? choice.next(stats) : choice.next;
  if (!story.nodes[next]) throw new Error(`Scène d'histoire inconnue : ${next}.`);
  state.stats = stats;
  state.node = next;
}
