/* Put Levels 1 to 10 together. The map (map.js) supplies names, standards and skills; the level files supply the lessons. */
LEVELS[0].gr = 'Grades 3 to 5'; LEVELS[1].gr = 'Grades 3 to 6'; LEVELS.push(...MAP_LEVELS);
{ const made = id => { const L = NEW[id], M1 = MAP[id], b = L.beats.slice(); b.splice(2, 0, { k: 'words', list: L.words, title: L.words.length > 1 ? 'Words for what you just did' : 'A word for what you just did' }); return { ...M1, icon: L.icon, beats: b, teach: L.teach, words: L.words, explain: L.explain, listen: L.listen }; };
  const after = { bignum: 'place', facts: 'multiply', longer: 'bigger', fracstory: 'divfrac' };
  for (const id in after) MODS.splice(MODS.findIndex(m => m.id === after[id]) + 1, 0, made(id));
  for (const id in MAP) if (!after[id]) MODS.push(made(id)); }
MODS.forEach(m => { m.topic = LESSON_TOPICS[m.id]; });
