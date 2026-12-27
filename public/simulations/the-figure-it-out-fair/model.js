/* THE FIGURE-IT-OUT FAIR: every question, every wrong answer, and how it adapts. No page in here, so tests can load it. */
/* The Figure-It-Out Fair: the learning model. No DOM in this file, so the page and the checks run the same code. */
const RULE = { need: 3, ribbonLen: 5, ribbonPass: 4, breakAfter: 3 };

/* ---------- helpers ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pickOne = (r, a) => a[Math.floor(r() * a.length)];
function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const sgn = n => (n > 0 ? '+' + n : '\u2212' + Math.abs(n));

/* ---------- lesson 1: word analogies ---------- */
/* say: which sentence is the strong bridge? m = loose (true, but doesn't say how) | some (can happen, not the main way) | back (backwards) */
const SAY = [
  ['pencil', 'write', 'You use a pencil to write.', ['Pencils and writing are both at school.', 'loose'], ['A pencil can break while you write.', 'some']],
  ['wheel', 'bike', 'A wheel is part of a bike.', ['A wheel and a bike can both get muddy.', 'loose'], ['A bike is part of a wheel.', 'back']],
  ['loud', 'quiet', 'Loud is the opposite of quiet.', ['Loud and quiet are both words in a song.', 'loose'], ['A loud room can turn quiet.', 'some']],
  ['chef', 'kitchen', 'A chef works in a kitchen.', ['A chef and a kitchen can both be busy.', 'loose'], ['A chef sweeps the kitchen.', 'some']],
  ['apple', 'fruit', 'An apple is a kind of fruit.', ['A fruit is a kind of apple.', 'back'], ['Apples and fruit are both at the store.', 'loose']],
  ['hat', 'head', 'You wear a hat on your head.', ['A hat and a head are both at the bus stop.', 'loose'], ['A hat can fall off your head.', 'some']],
  ['page', 'book', 'A page is part of a book.', ['A book is part of a page.', 'back'], ['A page and a book both have words.', 'loose']],
  ['scissors', 'cut', 'You use scissors to cut.', ['Scissors and cutting are both in art class.', 'loose'], ['Scissors can get dull when you cut.', 'some']],
  ['author', 'story', 'An author writes a story.', ['An author reads a story out loud.', 'some'], ['An author and a story are both at the library.', 'loose']],
  ['fish', 'water', 'A fish lives in water.', ['A fish and water are both at the lake.', 'loose'], ['A fish splashes the water.', 'some']],
  ['huge', 'big', 'Huge means very big.', ['Huge and big are both words in a book.', 'loose'], ['A huge dog can have a big bowl.', 'some']],
  ['calf', 'cow', 'A calf is a baby cow.', ['A cow is a baby calf.', 'back'], ['A calf and a cow both eat grass.', 'loose']],
  ['key', 'lock', 'A key opens a lock.', ['A key and a lock can both be shiny.', 'loose'], ['A key gets stuck in a lock.', 'some']],
  ['compass', 'direction', 'A compass shows you a direction.', ['A direction shows you a compass.', 'back'], ['A compass and a direction are both on a hike.', 'loose']],
  ['bakery', 'bread', 'A bakery sells bread.', ['A bakery and bread both smell good.', 'loose'], ['You can drop bread in a bakery.', 'some']],
  ['towel', 'dry', 'You use a towel to get dry.', ['A towel gets lost when it\u2019s dry.', 'some'], ['Towels and dry are both words on a sign.', 'loose']],
  ['branch', 'tree', 'A branch is part of a tree.', ['A tree is part of a branch.', 'back'], ['A branch and a tree can both be tall.', 'loose']],
  ['tiny', 'small', 'Tiny means very small.', ['A tiny bug can sit on a small leaf.', 'some'], ['Tiny and small are both words in a story.', 'loose']],
  ['photographer', 'camera', 'A photographer uses a camera to do the job.', ['A photographer drops a camera.', 'some'], ['A photographer and a camera are both at the party.', 'loose']],
  ['drought', 'rain', 'A drought is a long time without rain.', ['A drought and rain are both on the news.', 'loose'], ['Rain is a long time without a drought.', 'back']]
];
/* find: twins. The same third word and the same four choices show up with two different first pairs, so nobody can answer
   without reading the first pair. [third word, choices [word, as said], [first pair a, b, sentence, sentence with _, which choice] x 2] */
const TWIN = [
  ['bird', [['fly'], ['feathers'], ['nest', 'a nest'], ['egg', 'an egg']], ['fish', 'swim', 'To get around, a fish will swim.', 'To get around, a bird will _.', 0], ['snake', 'scales', 'A snake is covered in scales.', 'A bird is covered in _.', 1]],
  ['tree', [['oak', 'an oak'], ['forest', 'a forest'], ['leaf', 'a leaf'], ['shade', 'shade']], ['dog', 'poodle', 'One kind of dog is a poodle.', 'One kind of tree is _.', 0], ['book', 'library', 'You see lots of books in a library.', 'You see lots of trees in _.', 1]],
  ['painter', [['brush', 'a brush'], ['picture', 'a picture'], ['museum', 'a museum'], ['color', 'a color']], ['carpenter', 'hammer', 'One tool a carpenter uses is a hammer.', 'One tool a painter uses is _.', 0], ['poet', 'poem', 'What a poet makes is a poem.', 'What a painter makes is _.', 1]],
  ['car', [['road', 'a road'], ['driver', 'a driver'], ['garage', 'a garage'], ['horn', 'a horn']], ['train', 'track', 'A train travels on a track.', 'A car travels on _.', 0], ['airplane', 'pilot', 'The person who steers an airplane is a pilot.', 'The person who steers a car is _.', 1]],
  ['hand', [['finger', 'a finger'], ['glove', 'a glove'], ['arm', 'an arm'], ['wave', 'a wave']], ['foot', 'toe', 'One part of a foot is a toe.', 'One part of a hand is _.', 0], ['foot', 'sock', 'You can cover a foot with a sock.', 'You can cover a hand with _.', 1]],
  ['rain', [['umbrella', 'an umbrella'], ['cloud', 'a cloud'], ['puddle', 'a puddle'], ['thunder', 'thunder']], ['sun', 'sunscreen', 'One thing that blocks the sun is sunscreen.', 'One thing that blocks the rain is _.', 0], ['lava', 'volcano', 'Lava comes out of a volcano.', 'Rain comes out of _.', 1]],
  ['clock', [['time', 'the time'], ['tick', 'a tick'], ['wall', 'a wall'], ['numbers', 'numbers']], ['thermometer', 'temperature', 'A thermometer tells you the temperature.', 'A clock tells you _.', 0], ['duck', 'quack', 'The sound a duck makes is a quack.', 'The sound a clock makes is _.', 1]],
  ['winter', [['spring', 'spring'], ['coat', 'a coat'], ['snow', 'snow'], ['cold', 'cold']], ['summer', 'fall', 'The season right after summer is fall.', 'The season right after winter is _.', 0], ['summer', 'swimsuit', 'One thing you wear in summer is a swimsuit.', 'One thing you wear in winter is _.', 1]],
  ['teacher', [['classroom', 'a classroom'], ['student', 'a student'], ['lesson', 'a lesson'], ['desk', 'a desk']], ['judge', 'courtroom', 'The room a judge works in is a courtroom.', 'The room a teacher works in is _.', 0], ['coach', 'player', 'The person a coach helps is a player.', 'The person a teacher helps is _.', 1]],
  ['hungry', [['starving'], ['full'], ['eat'], ['kitchen']], ['cold', 'freezing', 'When you\u2019re very cold, you\u2019re freezing.', 'When you\u2019re very hungry, you\u2019re _.', 0], ['cold', 'hot', 'The opposite of cold is hot.', 'The opposite of hungry is _.', 1]],
  ['plant', [['seed', 'a seed'], ['water', 'water'], ['garden', 'a garden'], ['pot', 'a pot']], ['chicken', 'egg', 'A chicken starts out as an egg.', 'A plant starts out as _.', 0], ['car', 'gas', 'Many cars need gas to keep going.', 'Plants need _ to keep going.', 1]],
  ['problem', [['solution', 'a solution'], ['solve', 'solve it'], ['trouble', 'trouble'], ['math', 'math']], ['mystery', 'explanation', 'What clears up a mystery is an explanation.', 'What clears up a problem is _.', 0], ['song', 'sing', 'The thing you do with a song is sing it.', 'The thing you do with a problem is _.', 1]]
];
/* pair: same words, order matters */
const PAIR = [
  ['lamb', 'sheep', 'A lamb is a baby sheep.', ['kitten', 'cat', 'A kitten is a baby cat.'], ['cat', 'kitten', 'A cat is a baby kitten.', 'flip'], ['sheep', 'wool', 'A sheep is a baby wool.', 'near'], ['sheep', 'goat', 'A sheep is a baby goat.', 'same']],
  ['lid', 'jar', 'A lid is the top of a jar.', ['roof', 'house', 'A roof is the top of a house.'], ['house', 'roof', 'A house is the top of a roof.', 'flip'], ['jar', 'jam', 'A jar is the top of the jam.', 'near'], ['lid', 'kitchen', 'A lid is the top of a kitchen.', 'near']],
  ['salmon', 'fish', 'A salmon is a kind of fish.', ['robin', 'bird', 'A robin is a kind of bird.'], ['bird', 'robin', 'A bird is a kind of robin.', 'flip'], ['fish', 'pond', 'A fish is a kind of pond.', 'near'], ['salmon', 'river', 'A salmon is a kind of river.', 'near']],
  ['baker', 'cake', 'A baker makes a cake.', ['tailor', 'suit', 'A tailor makes a suit.'], ['suit', 'tailor', 'A suit makes a tailor.', 'flip'], ['cake', 'birthday', 'A cake makes a birthday.', 'near'], ['baker', 'oven', 'A baker makes an oven.', 'near']],
  ['chapter', 'novel', 'A chapter is part of a novel.', ['scene', 'play', 'A scene is part of a play.'], ['play', 'scene', 'A play is part of a scene.', 'flip'], ['novel', 'reader', 'A novel is part of a reader.', 'near'], ['chapter', 'title', 'A chapter is part of a title.', 'near']],
  ['tadpole', 'frog', 'A tadpole grows into a frog.', ['child', 'adult', 'A child grows into an adult.'], ['adult', 'child', 'An adult grows into a child.', 'flip'], ['frog', 'pond', 'A frog grows into a pond.', 'near'], ['tadpole', 'tail', 'A tadpole grows into a tail.', 'near']]
];
/* tight: two answers seem to fit until the sentence says more. Last line = why the tempting one is out */
const TIGHT = [
  ['petal', 'flower', 'feather', 'A petal grows on a flower.', 'A feather grows on _.', ['bird', 'a bird'], ['pillow', 'a pillow', 'tempt'], ['nest', 'a nest', 'near'], ['stem', 'a stem', 'first'], 'You can find feathers in a pillow, but they don\u2019t grow there.'],
  ['book', 'paper', 'tire', 'A book is made of paper.', 'A tire is made of _.', ['rubber', 'rubber'], ['car', 'a car', 'tempt'], ['road', 'a road', 'near'], ['page', 'a page', 'first'], 'A tire goes on a car, but it isn\u2019t made of one.'],
  ['caterpillar', 'butterfly', 'acorn', 'A caterpillar grows into a butterfly.', 'An acorn grows into _.', ['oak tree', 'an oak tree'], ['squirrel', 'a squirrel', 'tempt'], ['nut', 'a nut', 'near'], ['moth', 'a moth', 'first'], 'Squirrels love acorns, but an acorn doesn\u2019t grow into one.'],
  ['sentence', 'words', 'word', 'A sentence is made of words.', 'A word is made of _.', ['letters', 'letters'], ['sentences', 'sentences', 'tempt'], ['dictionary', 'a dictionary', 'near'], ['paragraph', 'a paragraph', 'first'], 'Sentences are made of words, not the other way around.'],
  ['drizzle', 'rain', 'breeze', 'A drizzle is a light rain.', 'A breeze is a light _.', ['wind', 'wind'], ['storm', 'storm', 'tempt'], ['kite', 'kite', 'near'], ['puddle', 'puddle', 'first'], 'A storm can have wind in it, but a breeze isn\u2019t a small storm.'],
  ['day', 'week', 'month', 'Days add up to make a week.', 'Months add up to make _.', ['year', 'a year'], ['calendar', 'a calendar', 'tempt'], ['January', 'January', 'near'], ['weekend', 'a weekend', 'first'], 'You see months on a calendar, but they don\u2019t add up to make one.'],
  ['coach', 'team', 'conductor', 'A coach leads a team.', 'A conductor leads _.', ['orchestra', 'an orchestra'], ['baton', 'a baton', 'tempt'], ['stage', 'a stage', 'near'], ['game', 'a game', 'first'], 'A conductor waves a baton, but leads the orchestra.'],
  ['swimmer', 'pool', 'skater', 'The place a swimmer practices is a pool.', 'The place a skater practices is _.', ['rink', 'a rink'], ['skates', 'skates', 'tempt'], ['helmet', 'a helmet', 'near'], ['towel', 'a towel', 'first'], 'A skater practices in skates, but skates aren\u2019t a place.'],
  ['shell', 'turtle', 'armor', 'A shell protects a turtle.', 'Armor protects _.', ['knight', 'a knight'], ['sword', 'a sword', 'tempt'], ['castle', 'a castle', 'near'], ['snail', 'a snail', 'first'], 'A knight carries a sword too, but the armor isn\u2019t there to protect it.'],
  ['needle', 'sew', 'shovel', 'The thing you do with a needle is sew.', 'The thing you do with a shovel is _.', ['dig', 'dig'], ['dirt', 'dirt', 'tempt'], ['bucket', 'a bucket', 'near'], ['thread', 'thread', 'first'], 'A shovel moves dirt, but dirt isn\u2019t something you do.'],
  ['oven', 'heat', 'refrigerator', 'An oven\u2019s job is to heat food.', 'A refrigerator\u2019s job is to _ food.', ['cool', 'cool'], ['freeze', 'freeze', 'tempt'], ['snack', 'snack', 'near'], ['cook', 'cook', 'first'], 'Freezing is the freezer\u2019s job. The refrigerator just keeps things cool.'],
  ['inch', 'length', 'pound', 'You count inches to measure length.', 'You count pounds to measure _.', ['weight', 'weight'], ['scale', 'a scale', 'tempt'], ['ounce', 'an ounce', 'near'], ['ruler', 'a ruler', 'first'], 'A scale is the tool. Weight is the thing you\u2019re measuring.'],
  ['lock', 'thief', 'sunscreen', 'A lock protects you from a thief.', 'Sunscreen protects you from _.', ['sunburn', 'a sunburn'], ['beach', 'the beach', 'tempt'], ['lotion', 'lotion', 'near'], ['key', 'a key', 'first'], 'You wear sunscreen at the beach, but the beach isn\u2019t what it protects you from.'],
  ['recipe', 'cook', 'map', 'A recipe guides a cook.', 'A map guides _.', ['traveler', 'a traveler'], ['road', 'a road', 'tempt'], ['globe', 'a globe', 'near'], ['oven', 'an oven', 'first'], 'A map shows you a road, but the road isn\u2019t the one following it.'],
  ['famous', 'unknown', 'ancient', 'Famous is the opposite of unknown.', 'Ancient is the opposite of _.', ['modern', 'modern'], ['old', 'old', 'tempt'], ['pyramid', 'a pyramid', 'near'], ['popular', 'popular', 'first'], 'Ancient means very old. We need the opposite.']
];
/* gold: the hardest ones, after the ribbon */
const GOLD = [
  ['glance', 'stare', 'nibble', 'If you don\u2019t just glance, you stare.', 'If you don\u2019t just nibble, you _.', ['devour', 'devour'], ['taste', 'taste', 'tempt'], ['crumb', 'crumb', 'near'], ['peek', 'peek', 'first'], 'Tasting is a small bite too. We need the big version of nibbling.'],
  ['virus', 'fever', 'joke', 'A virus can cause a fever.', 'A joke can cause _.', ['laughter', 'laughter'], ['comedian', 'a comedian', 'tempt'], ['punch line', 'a punch line', 'near'], ['cough', 'a cough', 'first'], 'A comedian tells the joke. The joke doesn\u2019t cause the comedian.'],
  ['curious', 'asking', 'generous', 'Curious people are good at asking.', 'Generous people are good at _.', ['sharing', 'sharing'], ['gifts', 'gifts', 'tempt'], ['wealth', 'wealth', 'near'], ['answering', 'answering', 'first'], 'Gifts are what they give. The thing they\u2019re good at is sharing.'],
  ['island', 'water', 'oasis', 'What\u2019s all around an island is water.', 'What\u2019s all around an oasis is _.', ['desert', 'desert'], ['shade', 'shade', 'tempt'], ['camel', 'a camel', 'near'], ['beach', 'a beach', 'first'], 'There\u2019s shade inside an oasis. All around it is desert.'],
  ['telescope', 'distant', 'microscope', 'A telescope helps you see things that are distant.', 'A microscope helps you see things that are _.', ['tiny', 'tiny'], ['gigantic', 'gigantic', 'tempt'], ['scientific', 'scientific', 'near'], ['starry', 'starry', 'first'], 'Things look gigantic in a microscope, but they\u2019re really tiny.'],
  ['clue', 'detective', 'symptom', 'The person who studies a clue is a detective.', 'The person who studies a symptom is _.', ['doctor', 'a doctor'], ['illness', 'an illness', 'tempt'], ['medicine', 'medicine', 'near'], ['criminal', 'a criminal', 'first'], 'A symptom is a sign of an illness. We need the person who studies it.'],
  ['rare', 'common', 'temporary', 'Rare is the opposite of common.', 'Temporary is the opposite of _.', ['permanent', 'permanent'], ['brief', 'brief', 'tempt'], ['substitute', 'a substitute', 'near'], ['unusual', 'unusual', 'first'], 'Brief things are temporary too. We need the opposite.'],
  ['criticize', 'praise', 'shrink', 'Criticize is the opposite of praise.', 'Shrink is the opposite of _.', ['expand', 'expand'], ['tiny', 'tiny', 'tempt'], ['laundry', 'laundry', 'near'], ['compliment', 'compliment', 'first'], 'Tiny is what you get when things shrink. We need the opposite.'],
  ['foundation', 'building', 'roots', 'A foundation holds up a building.', 'Roots hold up _.', ['tree', 'a tree'], ['soil', 'the soil', 'tempt'], ['seeds', 'seeds', 'near'], ['bricks', 'bricks', 'first'], 'Roots grow down in the soil. What they hold up is the tree.'],
  ['thaw', 'freeze', 'ascend', 'Thaw is the opposite of freeze.', 'Ascend is the opposite of _.', ['descend', 'descend'], ['climb', 'climb', 'tempt'], ['staircase', 'a staircase', 'near'], ['melt', 'melt', 'first'], 'To ascend is to climb. We need the opposite.'],
  ['whisper', 'shout', 'stroll', 'If you don\u2019t just whisper, you shout.', 'If you don\u2019t just stroll, you _.', ['sprint', 'sprint'], ['walk', 'walk', 'tempt'], ['sidewalk', 'sidewalk', 'near'], ['yell', 'yell', 'first'], 'Strolling already is walking. We need the much faster version.'],
  ['earthquake', 'destruction', 'practice', 'An earthquake can cause destruction.', 'Practice can cause _.', ['improvement', 'improvement'], ['coach', 'a coach', 'tempt'], ['uniform', 'a uniform', 'near'], ['tremor', 'a tremor', 'first'], 'A coach runs practice. Practice doesn\u2019t cause the coach.'],
  ['sculptor', 'clay', 'tailor', 'The material a sculptor starts with is clay.', 'The material a tailor starts with is _.', ['fabric', 'fabric'], ['jacket', 'a jacket', 'tempt'], ['mirror', 'a mirror', 'near'], ['statue', 'a statue', 'first'], 'A jacket is what a tailor ends up with. Fabric comes first.'],
  ['fragile', 'break', 'flexible', 'Something fragile is easy to break.', 'Something flexible is easy to _.', ['bend', 'bend'], ['rubber', 'rubber', 'tempt'], ['gymnast', 'gymnast', 'near'], ['shatter', 'shatter', 'first'], 'Rubber can be flexible, but it isn\u2019t something you do.'],
  ['prologue', 'novel', 'appetizer', 'A prologue comes at the start of a novel.', 'An appetizer comes at the start of _.', ['meal', 'a meal'], ['dessert', 'dessert', 'tempt'], ['menu', 'a menu', 'near'], ['chapter', 'a chapter', 'first'], 'Dessert is part of a meal too. What an appetizer starts is the whole meal.'],
  ['optimist', 'hope', 'skeptic', 'An optimist is full of hope.', 'A skeptic is full of _.', ['doubt', 'doubt'], ['trust', 'trust', 'tempt'], ['evidence', 'evidence', 'near'], ['cheer', 'cheer', 'first'], 'Trust is the opposite. A skeptic isn\u2019t quick to believe things.'],
  ['gallon', 'liquid', 'acre', 'You count gallons to measure liquid.', 'You count acres to measure _.', ['land', 'land'], ['farmer', 'a farmer', 'tempt'], ['tractor', 'a tractor', 'near'], ['milk', 'milk', 'first'], 'A farmer may own acres, but what the acres measure is the land.'],
  ['annoyed', 'furious', 'happy', 'Furious is a much stronger word than annoyed.', '_ is a much stronger word than happy.', ['thrilled', 'thrilled'], ['pleased', 'pleased', 'tempt'], ['smile', 'smile', 'near'], ['angry', 'angry', 'first'], 'Pleased is about as strong as happy. We need a much stronger word.'],
  ['oar', 'rowboat', 'pedal', 'You push an oar to move a rowboat.', 'You push a pedal to move _.', ['bicycle', 'a bicycle'], ['foot', 'a foot', 'tempt'], ['helmet', 'a helmet', 'near'], ['paddle', 'a paddle', 'first'], 'Your foot pushes the pedal. The thing that moves is the bicycle.'],
  ['hero', 'courage', 'scholar', 'A hero is known for courage.', 'A scholar is known for _.', ['knowledge', 'knowledge'], ['library', 'a library', 'tempt'], ['pencils', 'pencils', 'near'], ['villain', 'a villain', 'first'], 'Scholars use libraries, but knowledge is what they\u2019re known for.']
];
const cap = s => s[0].toUpperCase() + s.slice(1);
const fillS = (t, said) => cap(t.replace('_', said));
function wordItem(r, obj, used) {
  const pools = [
    SAY.map((x, i) => ['say', i, x]),
    [...TWIN.flatMap((x, i) => [['find', i + 'a', x], ['find', i + 'b', x]]), ...PAIR.map((x, i) => ['pair', i, x])],
    TIGHT.map((x, i) => ['tight', i, x]),
    GOLD.map((x, i) => ['gold', i, x])
  ][obj];
  let left = pools.filter(p => !used.has(p[0] + p[1]));
  if (!left.length) { pools.forEach(p => used.delete(p[0] + p[1])); left = pools; }
  const [kind, i, x] = pickOne(r, left); used.add(kind + i);
  const base = { id: kind + i, lesson: 'words', obj, kind };
  if (kind === 'say') return { ...base, a: x[0], b: x[1], right: x[2], opts: shuffle(r, [{ t: x[2], ok: 1, full: x[2] }, ...x.slice(3).map(o => ({ t: o[0], m: o[1], full: o[0] }))]) };
  if (kind === 'pair') return { ...base, a: x[0], b: x[1], s1: x[2], right: x[3][2], opts: shuffle(r, x.slice(3).map((o, k) => ({ t: o[0] + ' \u2192 ' + o[1], full: o[2], ok: k ? 0 : 1, m: o[3] }))) };
  if (kind === 'find') { const f = x[i.endsWith('a') ? 2 : 3], g = x[i.endsWith('a') ? 3 : 2], ch = x[1]; return { ...base, a: f[0], b: f[1], c: x[0], s1: f[2], s2: f[3], ans: ch[f[4]][0], right: fillS(f[3], ch[f[4]][1] || ch[f[4]][0]), opts: shuffle(r, ch.map((o, k) => ({ t: o[0], ok: k === f[4] ? 1 : 0, m: k === f[4] ? undefined : 'near', full: fillS(f[3], o[1] || o[0]) }))) }; }
  const mk = (o, ok) => ({ t: o[0], ok, m: o[2], full: fillS(x[4], o[1] || o[0]) });
  return { ...base, a: x[0], b: x[1], c: x[2], s1: x[3], s2: x[4], right: fillS(x[4], x[5][1] || x[5][0]), ans: x[5][0], loose: x[9], opts: shuffle(r, [mk(x[5], 1), ...x.slice(6, 9).map(o => mk(o, 0))]) };
}

/* ---------- lesson 2: number series ---------- */
function numItem(r, obj, used) {
  for (let g = 0; g < 500; g++) {
    let jumps, type, start, n, item0;
    if (obj === 0) { type = 'steady'; let d = pickOne(r, [2, 3, 4, 5, 6, 7, 8, 9, 10]); if (r() < .4) d = -d; start = d > 0 ? int(r, 1, 30) : int(r, 5 * -d + 2, 5 * -d + 30); n = 5; jumps = Array(n).fill(d); }
    else if (obj === 1) {
      type = 'turns'; const p = int(r, 3, 9); let q = r() < .7 ? -int(r, 1, p - 1) : int(r, 1, 9); if (q === p) continue; const flip = r() < .3; const two = flip ? [q, p] : [p, q];
      start = int(r, 4, 25); n = r() < .5 ? 5 : 6; jumps = Array.from({ length: n }, (_, i) => two[i % 2]);
    } else if (obj === 3) {
      const T = ['half', 'more', 'two', 'three', 'triple']; let left = T.filter(t => !used.has('t:' + t)); if (!left.length || g > 60) { T.forEach(t => used.delete('t:' + t)); left = T; } type = pickOne(r, left);
      if (type === 'half') { const e = pickOne(r, [3, 4, 5, 6, 7, 8, 9]); n = 4; start = e * 16; jumps = [8, 4, 2, 1].map(k => -e * k); }
      else if (type === 'more') { const c = pickOne(r, [1, 2, 3, -1]); start = int(r, 2, 6); n = 5; jumps = []; let v = start; for (let i = 0; i < n; i++) { const w = 2 * v + c; jumps.push(w - v); v = w; } if (jumps[0] === jumps[1]) continue; item0 = c; }
      else if (type === 'triple') { start = int(r, 1, 3); n = 4; jumps = []; let v = start; for (let i = 0; i < n; i++) { jumps.push(2 * v); v *= 3; } }
      else if (type === 'three') { const a = int(r, 2, 8), b = int(r, 2, 8), c = -int(r, 1, 6); if (a === b) continue; n = 7; start = int(r, 5, 20); jumps = Array.from({ length: n }, (_, i) => [a, b, c][i % 3]); }
      else { const p = int(r, 2, 5), q = -int(r, 2, 5), s2 = int(r, 30, 50); if (p === -q) continue; n = 6; start = int(r, 2, 12); const s = Array.from({ length: n + 1 }, (_, i) => i % 2 ? s2 + q * (i - 1) / 2 : start + p * i / 2); jumps = s.slice(1).map((v, i) => v - s[i]); }
    } else if (r() < .3) { type = 'double'; start = int(r, 2, 6); n = 4; jumps = []; let v = start; for (let i = 0; i < n; i++) { jumps.push(v); v *= 2; } }
    else { type = 'grow'; const k = int(r, 1, 4), inc = pickOne(r, [1, 1, 2]), down = r() < .3; n = 5; jumps = Array.from({ length: n }, (_, i) => (k + i * inc) * (down ? -1 : 1)); start = down ? int(r, 45, 80) : int(r, 1, 20); }
    const seq = [start]; jumps.forEach(j => seq.push(seq[seq.length - 1] + j));
    if (seq.some(v => v < 0 || v > 200)) continue;
    const id = 'n' + seq.join(','); if (used.has(id)) continue;
    const ans = seq[n], last = seq[n - 1], j = jumps[n - 1], pj = jumps[n - 2];
    const cand = {
      steady: [[last + 2 * j, 'skip'], [ans + (r() < .5 ? 1 : -1), 'count'], [last - j, 'back']],
      turns: [[last + pj, 'other'], [last + j + pj, 'both'], [ans + (r() < .5 ? 1 : -1), 'count']],
      grow: [[last + pj, 'samejump'], [ans + (j - pj), 'far'], [ans + (j > 0 ? -1 : 1) * (Math.abs(j - pj) === 1 ? 2 : 1), 'count'], [ans + (j > 0 ? 3 : -3), 'count']],
      double: [[last + pj, 'samejump'], [ans + (r() < .5 ? 2 : -2), 'calc'], [last + start, 'other2']],
      half: [[last + pj, 'samejump'], [ans + 1, 'calc'], [Math.max(0, ans - 2), 'calc']],
      more: [[last + pj, 'samejump'], [2 * last, 'plain2'], [ans + 2, 'calc']],
      triple: [[last + pj, 'samejump'], [last * 2, 'plain2'], [ans + 3, 'calc']],
      three: [[last + jumps[(n) % 3], 'turn'], [last + jumps[(n + 1) % 3], 'turn'], [ans + 1, 'count']],
      two: [[last + pj, 'repeat'], [seq[n - 1] + (seq[n - 1] - seq[n - 3]), 'wrongline'], [ans + 1, 'count']]
    }[type];
    const opts = [{ v: ans, ok: 1 }];
    cand.forEach(([v, m]) => { if (opts.length < 4 && v >= 0 && !opts.some(o => o.v === v)) opts.push({ v, m }); });
    for (let k = 3; opts.length < 4 && k < 12; k++) if (ans - k >= 0 && !opts.some(o => o.v === ans - k)) opts.push({ v: ans - k, m: 'count' });
    if (opts.length < 4) continue;
    used.add(id); if (obj === 3) used.add('t:' + type);
    return { id, lesson: 'numbers', obj, kind: 'series', type, shown: seq.slice(0, n), jumps, ans, extra: item0, opts: shuffle(r, opts).map(o => ({ ...o, t: String(o.v) })) };
  }
}

/* ---------- lesson 3: paper folding ---------- */
/* 4 x 4 cells. A fold keeps some cells and lays the rest on top of them. ref() is the mirror. */
const FOLDS = {
  R: { say: 'right side over to the left', keep: (x, y) => x < 2, ref: ([x, y]) => [4 - x, y], line: [[2, 0], [2, 4]], poly: [[0, 0], [2, 0], [2, 4], [0, 4]] },
  L: { say: 'left side over to the right', keep: (x, y) => x > 2, ref: ([x, y]) => [4 - x, y], line: [[2, 0], [2, 4]], poly: [[2, 0], [4, 0], [4, 4], [2, 4]] },
  B: { say: 'bottom up to the top', keep: (x, y) => y < 2, ref: ([x, y]) => [x, 4 - y], line: [[0, 2], [4, 2]], poly: [[0, 0], [4, 0], [4, 2], [0, 2]] },
  T: { say: 'top down to the bottom', keep: (x, y) => y > 2, ref: ([x, y]) => [x, 4 - y], line: [[0, 2], [4, 2]], poly: [[0, 2], [4, 2], [4, 4], [0, 4]] },
  D: { say: 'corner to corner', keep: (x, y) => x + y < 3.9, ref: ([x, y]) => [4 - y, 4 - x], line: [[4, 0], [0, 4]], poly: [[0, 0], [4, 0], [0, 4]] },
  E: { say: 'corner to corner', keep: (x, y) => x - y > .1, ref: ([x, y]) => [y, x], line: [[0, 0], [4, 4]], poly: [[0, 0], [4, 0], [4, 4]] }
};
const cellC = ([c, w]) => [c + .5, w + .5];
const key = p => Math.floor(p[0]) + ',' + Math.floor(p[1]);
const CELLS = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) CELLS.push([x + .5, y + .5]);
const uniqP = a => { const m = new Map(); a.forEach(p => m.set(key(p), p)); return [...m.values()]; };
const setKey = a => uniqP(a).map(key).sort().join('|');
function clip(poly, f) { /* the kept half of a convex shape */
  const [[x1, y1], [x2, y2]] = f.line, side = p => (x2 - x1) * (p[1] - y1) - (y2 - y1) * (p[0] - x1);
  const c = f.poly.reduce((s, p) => [s[0] + p[0] / f.poly.length, s[1] + p[1] / f.poly.length], [0, 0]), want = Math.sign(side(c)), out = [];
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = side(p) * want, b = side(q) * want; if (a >= -1e-9) out.push(p); if (a * b < -1e-9) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
  return out;
}
const FULL = [[0, 0], [4, 0], [4, 4], [0, 4]];
function foldShapes(folds) { const s = [FULL]; folds.forEach(k => s.push(clip(s[s.length - 1], FOLDS[k]))); return s; }
function openStages(folds, punches) { const out = [punches]; for (let i = folds.length - 1; i >= 0; i--) out.push(uniqP([...out[out.length - 1], ...out[out.length - 1].map(FOLDS[folds[i]].ref)])); return out; }
function foldItem(r, obj, used, forcePick) {
  for (let g = 0; g < 500; g++) {
    const orth = ['R', 'L', 'B', 'T'];
    const folds = obj === 0 ? [pickOne(r, orth)] : obj === 1 ? [pickOne(r, orth)] : obj === 3 && r() < .6 ? [pickOne(r, ['D', 'E'])] : (r() < .5 ? [pickOne(r, ['R', 'L']), pickOne(r, ['B', 'T'])] : [pickOne(r, ['B', 'T']), pickOne(r, ['R', 'L'])]);
    const vis = CELLS.filter(([x, y]) => folds.every(k => FOLDS[k].keep(x, y)));
    const np = obj === 1 || obj === 3 ? 2 : (obj === 2 && r() < .3 ? 2 : 1);
    const punches = shuffle(r, vis).slice(0, np);
    const id = 'f' + folds.join('') + setKey(punches); if (used.has(id)) continue;
    const stages = openStages(folds, punches), ans = stages[stages.length - 1];
    if (ans.length === 16) continue;
    /* what each common mix-up would look like */
    const slide = uniqP(folds.reduceRight((h, k) => { const f = FOLDS[k], dx = k === 'R' ? 2 : k === 'L' ? -2 : 0, dy = k === 'B' ? 2 : k === 'T' ? -2 : 0; return (k === 'D' || k === 'E') ? [...h, ...h.map(([x, y]) => [4 - x, 4 - y])] : [...h, ...h.map(([x, y]) => [x + dx, y + dy])]; }, punches));
    const missing = folds.length === 2 ? stages[1] : punches;
    const axis = uniqP([...missing, ...missing.map(p => ('RL'.includes(folds[0]) ? FOLDS.B : 'BT'.includes(folds[0]) ? FOLDS.R : folds[0] === 'D' ? FOLDS.E : FOLDS.D).ref(p))]);
    const nudged = uniqP(ans.map((p, i) => i === ans.length - 1 ? [p[0], p[1] > 2 ? p[1] - 1 : p[1] + 1] : p));
    const nudged2 = uniqP(ans.map((p, i) => i === ans.length - 1 ? [p[0] > 2 ? p[0] - 1 : p[0] + 1, p[1]] : p));
    const seen = new Set([setKey(ans)]), opts = [{ holes: ans, ok: 1 }];
    [[slide, 'slide'], [missing, 'missing'], [axis, 'axis'], [nudged, 'place'], [nudged2, 'place']].forEach(([h, m]) => { if (opts.length < 4 && !seen.has(setKey(h))) { seen.add(setKey(h)); opts.push({ holes: h, m }); } });
    if (opts.length < 4) continue;
    used.add(id);
    return { id, lesson: 'shapes', obj, kind: forcePick ? 'pick' : 'mark', folds, punches, stages, ans, wrong: { slide: setKey(slide), axis: setKey(axis) }, opts: shuffle(r, opts) };
  }
  used.clear(); return foldItem(r, obj, used, forcePick); /* every ticket seen: start the pile again */
}
function judgeMark(item, marked) {
  const k = setKey(marked); if (k === setKey(item.ans)) return { ok: true };
  const have = new Set(marked.map(key)), need = item.ans.map(key);
  if (item.punches.some(p => !have.has(key(p)))) return { ok: false, m: 'spot' };
  if (marked.length < need.length && [...have].every(h => need.includes(h))) return { ok: false, m: 'missing' };
  if (k === item.wrong.slide) return { ok: false, m: 'slide' };
  if (k === item.wrong.axis) return { ok: false, m: 'axis' };
  if (marked.length > need.length) return { ok: false, m: 'extra' };
  return { ok: false, m: 'place' };
}

/* ---------- lesson 4: word groups ---------- */
/* name: which name fits all three? big = true of them, but lets in almost anything | few = leaves one out */
const GNAME = [
  [['robin', 'eagle', 'owl'], 'Birds', 'Living things', 'Birds that hoot'],
  [['violin', 'guitar', 'harp'], 'Instruments with strings', 'Things that make noise', 'Instruments you play with a bow'],
  [['soccer', 'basketball', 'tennis'], 'Sports with a ball', 'Things people do', 'Sports with a racket'],
  [['square', 'triangle', 'pentagon'], 'Shapes with straight sides', 'Things you can draw', 'Shapes with four sides'],
  [['January', 'April', 'July'], 'Months of the year', 'Words about time', 'Summer months'],
  [['milk', 'juice', 'water'], 'Things you drink', 'Things in a kitchen', 'Drinks made from fruit'],
  [['boots', 'sandals', 'sneakers'], 'Things you wear on your feet', 'Things you can buy', 'Shoes for the beach'],
  [['carrot', 'potato', 'radish'], 'Vegetables that grow underground', 'Things you can eat', 'Orange vegetables'],
  [['whisper', 'shout', 'mumble'], 'Ways to talk', 'Things people do', 'Quiet ways to talk'],
  [['bus', 'train', 'ferry'], 'Things that carry lots of people', 'Things that are bigger than you', 'Things that run on tracks'],
  [['bee', 'ant', 'beetle'], 'Kinds of insects', 'Living things', 'Insects that make honey'],
  [['river', 'lake', 'ocean'], 'Bodies of water', 'Places on a map', 'Water that\u2019s salty'],
  [['hammer', 'saw', 'drill'], 'Tools for building', 'Things you can hold', 'Tools that cut'],
  [['nurse', 'doctor', 'dentist'], 'People who take care of your health', 'People with jobs', 'People who clean teeth'],
  [['sad', 'angry', 'excited'], 'Feelings', 'Words in a story', 'Feelings that hurt'],
  [['maple', 'oak', 'pine'], 'Kinds of trees', 'Living things', 'Trees with needles'],
  [['cup', 'pint', 'gallon'], 'Ways to measure liquid', 'Words in a cookbook', 'Things you drink out of'],
  [['run', 'skip', 'crawl'], 'Ways to move', 'Things people do', 'Fast ways to move'],
  [['Mars', 'Venus', 'Saturn'], 'Planets', 'Things far away', 'Planets with big rings'],
  [['mitten', 'scarf', 'coat'], 'Things you wear when it\u2019s cold', 'Things you can fold', 'Things you wear on your hands']
];
/* fit: twins. The same four choices, two different groups */
const GFIT = [
  [['salmon', 'net', 'boat', 'lake'], [['trout', 'tuna', 'bass'], 'kinds of fish', 0], [['river', 'pond', 'ocean'], 'bodies of water', 3]],
  [['nurse', 'hospital', 'bandage', 'fever'], [['teacher', 'farmer', 'chef'], 'jobs', 0], [['school', 'library', 'bakery'], 'buildings', 1]],
  [['knife', 'butter', 'sandwich', 'plate'], [['spoon', 'fork', 'chopsticks'], 'tools you eat with', 0], [['cheese', 'yogurt', 'cream'], 'foods made from milk', 1]],
  [['petal', 'wasp', 'garden', 'vase'], [['stem', 'leaf', 'root'], 'parts of a plant', 0], [['bee', 'fly', 'moth'], 'insects that fly', 1]],
  [['puppy', 'bark', 'leash', 'bone'], [['kitten', 'calf', 'lamb'], 'baby animals', 0], [['meow', 'moo', 'oink'], 'sounds animals make', 1]],
  [['crayon', 'red', 'paper', 'drawing'], [['pencil', 'marker', 'chalk'], 'things you draw with', 0], [['blue', 'green', 'yellow'], 'colors', 1]],
  [['pilot', 'airport', 'wing', 'suitcase'], [['bus driver', 'ship captain', 'cab driver'], 'people who steer something', 0], [['harbor', 'bus stop', 'train station'], 'places where a trip can start', 1]],
  [['hail', 'umbrella', 'puddle', 'thunder'], [['rain', 'snow', 'sleet'], 'things that fall from clouds', 0], [['raincoat', 'tent', 'awning'], 'things that keep you dry', 1]],
  [['inch', 'ruler', 'line', 'tall'], [['foot', 'yard', 'mile'], 'units for measuring length', 0], [['scale', 'thermometer', 'clock'], 'tools that measure', 1]],
  [['goalie', 'soccer', 'net', 'whistle'], [['pitcher', 'catcher', 'quarterback'], 'players with a special spot', 0], [['hockey', 'tennis', 'basketball'], 'sports', 1]],
  [['sailboat', 'island', 'anchor', 'captain'], [['canoe', 'ferry', 'submarine'], 'things that travel by water', 0], [['mountain', 'valley', 'canyon'], 'kinds of land', 1]],
  [['author', 'chapter', 'library', 'bookmark'], [['painter', 'composer', 'sculptor'], 'people who create things', 0], [['scene', 'verse', 'act'], 'parts of a longer work', 1]],
  [['ear', 'song', 'loud', 'listen'], [['nose', 'elbow', 'chin'], 'parts of the body', 0], [['poem', 'story', 'joke'], 'things somebody makes up', 1]],
  [['hot', 'oven', 'cookie', 'flour'], [['warm', 'freezing', 'cool'], 'words for temperature', 0], [['stove', 'toaster', 'microwave'], 'things that heat food', 1]]
];
/* tight: one choice fits the loose name but not the tight one */
const GTIGHT = [
  [['eagle', 'hawk', 'owl'], 'birds', 'birds that hunt', 'falcon', 'parrot', 'nest', '~dove', 'A parrot is a bird, but it eats seeds and fruit. These three hunt.'],
  [['cello', 'banjo', 'ukulele'], 'instruments', 'instruments with strings', 'violin', 'trumpet', 'concert', '~drum', 'A trumpet is an instrument, but it doesn\u2019t have strings.'],
  [['mustard', 'lemon', 'corn'], 'foods', 'yellow foods', 'banana', 'cucumber', 'peel', '~strawberry', 'A cucumber is a food, but these three are all yellow.'],
  [['snake', 'worm', 'eel'], 'animals', 'animals with no legs', 'slug', 'lizard', 'slither', '~frog', 'A lizard looks a lot like a snake, but it has legs.'],
  [['two', 'eight', 'ten'], 'numbers', 'even numbers', 'six', 'seven', 'count', '~nine', 'Seven is a number, but it isn\u2019t even.'],
  [['kite', 'airplane', 'butterfly'], 'things you see outside', 'things that fly', 'helicopter', 'bicycle', 'airport', '~bench', 'You see bicycles outside, but they don\u2019t fly.'],
  [['igloo', 'snowball', 'ice cube'], 'cold-weather words', 'things made of frozen water', 'icicle', 'mitten', 'penguin', '~boots', 'Mittens are for cold days, but they aren\u2019t made of frozen water.'],
  [['lamp', 'candle', 'flashlight'], 'things in a house', 'things that make light', 'lantern', 'mirror', 'dark', '~pillow', 'A mirror is shiny, but it only bounces light. It doesn\u2019t make any.'],
  [['sprint', 'race', 'dash'], 'ways to move', 'ways to move fast', 'zoom', 'stroll', 'track', '~crawl', 'A stroll is a way to move, but it\u2019s a slow one.'],
  [['gigantic', 'huge', 'enormous'], 'words about size', 'words that mean very big', 'massive', 'tiny', 'elephant', '~small', 'Tiny is about size too, but it\u2019s the other end.'],
  [['cactus', 'rose bush', 'porcupine'], 'living things', 'living things with sharp points', 'hedgehog', 'daisy', 'desert', '~butterfly', 'A daisy is a living thing, but it won\u2019t poke you.'],
  [['scissors', 'knife', 'saw'], 'tools', 'tools that cut', 'ax', 'hammer', 'paper', '~wrench', 'A hammer is a tool, but it doesn\u2019t cut.'],
  [['whale', 'dolphin', 'seal'], 'animals that live in the sea', 'sea animals that come up to breathe air', 'walrus', 'shark', 'wave', '~crab', 'A shark lives in the sea, but it can stay under. It doesn\u2019t need to come up for air.'],
  [['butter', 'ice cream', 'crayon'], 'things you can hold', 'things that melt in the sun', 'chocolate', 'rock', 'summer', '~spoon', 'You can hold a rock, but it won\u2019t melt in the sun.'],
  [['sponge', 'towel', 'mop'], 'things for cleaning', 'things that soak up water', 'napkin', 'broom', 'puddle', '~dustpan', 'A broom is for cleaning, but it doesn\u2019t soak anything up.']
];
const GGOLD = [
  [['triangle', 'tricycle', 'triceratops'], 'words for things', 'things named for having three of something', 'tripod', 'bicycle', 'dinosaur', 'wheel', 'A bicycle is named for two. These are all named for three.'],
  [['unhappy', 'undo', 'unlock'], 'words that start with u-n', 'words where \u201cun\u201d flips the meaning', 'unpack', 'uncle', 'key', '~unicorn', 'Uncle starts with u-n, but there\u2019s no \u201ccle\u201d for it to flip.'],
  [['knight', 'gnat', 'wrist'], 'words', 'words that start with a silent letter', 'knob', 'king', 'armor', '~nickel', 'You can hear the k in king.'],
  [['level', 'radar', 'noon'], 'words', 'words that read the same backward', 'kayak', 'evening', 'mirror', '~morning', 'Spell each one backward. Evening doesn\u2019t match.'],
  [['bat', 'ring', 'trunk'], 'things', 'words with two different meanings', 'bark', 'elephant', 'cave', '~broccoli', 'An elephant is always an elephant. A bat can fly, or hit a ball.'],
  [['honesty', 'kindness', 'courage'], 'things you can\u2019t touch', 'good qualities in a person', 'patience', 'jealousy', 'hero', '~anger', 'Jealousy is a quality too, but it isn\u2019t one people hope for.'],
  [['evaporate', 'vanish', 'fade'], 'ways to change', 'ways to go away', 'disappear', 'grow', 'steam', '~stretch', 'Growing is a change, but nothing goes away.'],
  [['rumor', 'yawn', 'cold'], 'things people have', 'things that spread from person to person', 'laughter', 'headache', 'tissue', '~birthday', 'People get headaches, but you can\u2019t catch one from a friend.'],
  [['bridge', 'translator', 'glue'], 'things that help', 'things that bring two sides together', 'zipper', 'fence', 'river', '~wall', 'A fence is useful, but it keeps two sides apart.'],
  [['bald', 'silent', 'empty'], 'words that describe', 'words that mean something is missing', 'barefoot', 'crowded', 'hair', '~noisy', 'Crowded describes a place, but nothing is missing.'],
  [['echo', 'reflection', 'photocopy'], 'things you notice', 'things that repeat something else', 'replay', 'original', 'cave', 'paper', 'The original comes first. These are all repeats.'],
  [['seed', 'foundation', 'first draft'], 'parts of making something', 'things that come at the start', 'blueprint', 'harvest', 'garden', 'pencil', 'A harvest is part of growing something, but it comes at the end.'],
  [['octopus', 'spider', 'stop sign'], 'things you can see', 'things with eight of something', 'octagon', 'beetle', 'web', '~triangle', 'A beetle has six legs, not eight.'],
  [['glance', 'nibble', 'tap'], 'things you do', 'small versions of something bigger', 'sip', 'gulp', 'cracker', '~shout', 'A gulp is the big version. These are all small.']
];
/* ---------- lesson 7: sentence completion ---------- */
/* clue: which words help you most? [sentence, word that goes in, clue, not a clue, not a clue] */
const SCLUE = [
  ['The little plant by the window got no water, so its leaves were _.', 'dry', 'got no water', 'The little plant by the window', 'so its leaves were'],
  ['My brother Luis carried the box slowly because it was full of glass and very _.', 'fragile', 'full of glass', 'My brother Luis', 'carried the box'],
  ['On Tuesday, the library was so quiet that we had to _.', 'whisper', 'so quiet', 'On Tuesday', 'that we had to'],
  ['The tall man in the blue coat forgot his glasses, so the sign looked _.', 'blurry', 'forgot his glasses', 'The tall man in the blue coat', 'so the sign looked'],
  ['At the corner store, Nia counted her coins twice to be _.', 'sure', 'counted her coins twice', 'At the corner store', 'to be'],
  ['The bread in the yellow bag was three weeks old and very _.', 'stale', 'three weeks old', 'in the yellow bag', 'and very'],
  ['Our neighbor Mr. Cho ran up ten flights of stairs and was out of _.', 'breath', 'ran up ten flights of stairs', 'Our neighbor', 'and was out'],
  ['The red kite by the lake shot up fast because the wind was so _.', 'strong', 'shot up fast', 'The red kite by the lake', 'because the wind was'],
  ['Before lunch on Monday, Tess shared her crayons with everyone, which was very _.', 'kind', 'shared her crayons', 'Before lunch on Monday', 'which was very'],
  ['The baby in the stroller hadn\u2019t slept all day, so she was _.', 'cranky', 'hadn\u2019t slept all day', 'The baby in the stroller', 'so she was'],
  ['The path behind the school was covered in ice, so we walked _.', 'carefully', 'covered in ice', 'The path behind the school', 'so we walked'],
  ['The soup in the green bowl had just come off the stove, so it was too _ to eat.', 'hot', 'just come off the stove', 'The soup in the green bowl', 'to eat'],
  ['Last spring, Grandpa told the same story five times, and we were a little _.', 'bored', 'the same story five times', 'Last spring', 'and we were'],
  ['The detective in the long coat checked every footprint twice because she was so _.', 'careful', 'checked every footprint twice', 'in the long coat', 'because she was'],
  ['The small shop on Main Street sold its last umbrella, so the shelf was _.', 'empty', 'sold its last umbrella', 'The small shop on Main Street', 'so the shelf was'],
  ['Eli\u2019s alarm didn\u2019t go off, so he got to the bus stop too _.', 'late', 'alarm didn\u2019t go off', 'so he got to the bus stop', 'too']
];
/* turn: twins. One small word (so, and, but) sends the same sentence two different ways. [choices, [sentence, which, turning word] x 2] */
const STURN = [
  [['smooth', 'shaky', 'short', 'far away'], ['Ana practiced all week, so her solo sounded _.', 0, 'so'], ['Ana practiced all week, but her solo still sounded _.', 1, 'but']],
  [['hard', 'easy', 'fun', 'strange'], ['The box looked heavy, and it really was _ to lift.', 0, 'and'], ['The box looked heavy, but it was _ to lift.', 1, 'but']],
  [['umbrella', 'sunglasses', 'backpack', 'lunchbox'], ['The sky was dark gray, so Sam took his _.', 0, 'so'], ['The sky was dark gray, but Sam wore his _ anyway.', 1, 'but']],
  [['finished', 'working', 'hungry', 'tall'], ['Most of the class was done, and Ben was _ too.', 0, 'and'], ['Most of the class was done, but Ben was still _.', 1, 'but']],
  [['laughed', 'groaned', 'sneezed', 'moved'], ['The joke was a good one, so the crowd _.', 0, 'so'], ['The joke was supposed to be good, but the crowd _.', 1, 'but']],
  [['quick', 'endless', 'cold', 'sandy'], ['The trail was short, so the hike felt _.', 0, 'so'], ['The trail was short, but the hike felt _.', 1, 'but']],
  [['silent', 'chatty', 'hungry', 'tall'], ['Rosa is usually quiet, and today she was _ again.', 0, 'and'], ['Rosa is usually quiet, but today she was _.', 1, 'but']],
  [['napped', 'raced', 'barked', 'dug'], ['The puppy was tired, so it _ on the rug all afternoon.', 0, 'so'], ['The puppy was tired, but it still _ across the yard after the ball.', 1, 'but']],
  [['avoided', 'crossed', 'painted', 'drew'], ['The old bridge looked weak, so everyone _ it.', 0, 'so'], ['The old bridge looked weak, but everyone still _ it.', 1, 'but']],
  [['gloomy', 'joyful', 'bumpy', 'warm'], ['We thought our team would lose, and they did. The bus ride home was _.', 0, 'and'], ['We thought our team would lose, but they didn\u2019t. The bus ride home was _.', 1, 'but']],
  [['simple', 'tricky', 'loud', 'dusty'], ['The directions were clear, so building the shelf was _.', 0, 'so'], ['The directions were clear, but building the shelf was still _.', 1, 'but']],
  [['quickly', 'slowly', 'outside', 'quietly'], ['The puzzle was easy, so Jo finished it _.', 0, 'so'], ['The puzzle was easy, but Jo finished it _ to make the fun last.', 1, 'but']]
];
/* whole: one choice sounds fine until you read the rest. [sentence, right, tempting, no, no, why the tempting one is out] */
const SWHOLE = [
  ['Kai was so _ about the trip that he packed a week early and grinned all day.', 'excited', 'worried', 'sleepy', 'lost', 'Worried people might pack early, but they don\u2019t grin all day.'],
  ['The cave was dark, but Elena\u2019s flashlight was so _ that we could see every rock.', 'bright', 'heavy', 'dim', 'muddy', 'A flashlight can be heavy, but that doesn\u2019t help anybody see.'],
  ['The runner was tired, yet she _ until she crossed the finish line.', 'kept going', 'rested', 'sat down', 'vanished', 'Tired runners rest. The word \u201cyet\u201d tells you she didn\u2019t.'],
  ['The cat is friendly at home but _ around strangers, so it hides under the bed.', 'shy', 'playful', 'furry', 'striped', 'A playful cat would come out. This one hides.'],
  ['The museum was closed, so we _ our plans and went to the park instead.', 'changed', 'followed', 'measured', 'visited', 'If they followed their plans, they wouldn\u2019t be at the park instead.'],
  ['The shirt was too _, so Dad traded it for a bigger one.', 'small', 'large', 'folded', 'early', 'Large sounds fine until you see that he wanted a bigger one.'],
  ['The scientist ran the test again because she wanted to be _ that her answer was right.', 'certain', 'surprised', 'famous', 'finished', 'People don\u2019t run a test again to be surprised. They want to be sure.'],
  ['Even though the puzzle had 500 pieces, the twins found it _ and finished in an hour.', 'easy', 'difficult', 'red', 'missing', '500 pieces sounds difficult. \u201cEven though\u201d tells you it wasn\u2019t.'],
  ['The tree is _ in winter, but by June it\u2019s covered in leaves.', 'bare', 'green', 'old', 'noisy', 'Green doesn\u2019t change by June. The word \u201cbut\u201d says something does.'],
  ['If your backpack is too _, your shoulders will ache by lunch.', 'heavy', 'light', 'empty', 'early', 'A light bag wouldn\u2019t make your shoulders ache.'],
  ['Nobody in the back could hear the guide, so he _ his voice.', 'raised', 'lowered', 'sold', 'counted', 'If he lowered it, even fewer people could hear.'],
  ['The bridge was built to _ for a hundred years, and it\u2019s still standing today.', 'last', 'close', 'swim', 'whisper', 'The end says it\u2019s still standing. That\u2019s what \u201clast\u201d means.'],
  ['The directions were so _ that we got lost twice.', 'confusing', 'clear', 'printed', 'purple', 'Clear directions don\u2019t get you lost.'],
  ['The desert gets very little _, so the plants there store water in their stems.', 'rain', 'sun', 'sand', 'cactus', 'A desert gets plenty of sun. Water is what the plants are saving.'],
  ['The clown\u2019s shoes were so _ that he kept tripping over them.', 'long', 'shiny', 'red', 'quiet', 'Shiny shoes stand out, but shine doesn\u2019t make you trip.'],
  ['Ruby is the youngest of all the cousins, so everyone else is _ than she is.', 'older', 'younger', 'earlier', 'sweeter', 'If Ruby is the youngest, nobody can be younger.']
];
const SGOLD = [
  ['The witness was _ to answer, so the lawyer had to ask three times.', 'reluctant', 'eager', 'guilty', 'polite', 'Somebody eager would answer the first time.'],
  ['A little rain brought only _ relief to the farms. By Friday the fields were dry again.', 'temporary', 'permanent', 'wooden', 'nervous', 'Permanent means it lasts. By Friday it was over.'],
  ['The sisters look exactly alike, but their personalities are complete _.', 'opposites', 'matches', 'faces', 'mirrors', 'The word \u201cbut\u201d tells you their personalities don\u2019t match.'],
  ['The inventor was _. After ninety failed tries, she started on the next one.', 'persistent', 'discouraged', 'wealthy', 'forgetful', 'Somebody discouraged would have stopped.'],
  ['The map was so _ that it showed every tree in the park.', 'detailed', 'colorful', 'vague', 'wrinkled', 'A map can be colorful and still leave things out.'],
  ['His excuse was so _ that nobody believed a word of it.', 'far-fetched', 'convincing', 'truthful', 'helpful', 'If it were convincing, people would believe it.'],
  ['The valley is so _ that almost anything you plant there will grow.', 'fertile', 'barren', 'crowded', 'distant', 'Barren means almost nothing grows.'],
  ['The evidence was _, so the jury needed two more days to decide.', 'unclear', 'obvious', 'delicious', 'polite', 'If it were obvious, they\u2019d be done.'],
  ['Some people were insulted by the comedian, but others found her _.', 'hilarious', 'rude', 'absent', 'expensive', 'Rude is how the insulted people felt. \u201cBut\u201d sends you the other way.'],
  ['She didn\u2019t just like the book. She _ it.', 'adored', 'enjoyed', 'closed', 'shelved', 'Enjoyed is about the same as liked. \u201cDidn\u2019t just\u201d tells you it\u2019s more.'],
  ['The speaker\u2019s voice was so _ that people in the back had to _ to hear him.', 'soft, strain', 'booming, strain', 'soft, relax', 'booming, leave', 'Read it with both words in. If he\u2019s booming, nobody has to strain.'],
  ['The coat was so _ that she stayed _ all through the snowstorm.', 'thick, warm', 'thin, warm', 'thick, frozen', 'thin, sunny', 'Read it with both words in. A thin coat won\u2019t do that in a snowstorm.'],
  ['At first the trail was _, but then it got so steep that we had to _.', 'flat, climb', 'steep, climb', 'flat, nap', 'steep, sing', 'It says \u201cat first\u201d and then it changed. It can\u2019t start out steep.'],
  ['He _ the soup because it was much too _.', 'sent back, salty', 'finished, salty', 'sent back, tasty', 'finished, late', 'Read it with both words in. Nobody finishes soup because it\u2019s much too salty.'],
  ['The team had lost every game, so the coach was _ when they finally _.', 'thrilled, won', 'upset, won', 'thrilled, lost', 'bored, won', 'After that many losses, nobody\u2019s upset about a win.'],
  ['If you want the plant to _, don\u2019t _ to water it.', 'grow, forget', 'wilt, forget', 'grow, remember', 'sneeze, forget', 'Plants need water to grow, so you wouldn\u2019t want to forget.']
];
/* ---------- lessons 4 to 9: making the questions ---------- */
function drawFrom(r, pool, used) { let left = pool.filter(p => !used.has(p[0])); if (!left.length) { pool.forEach(p => used.delete(p[0])); left = pool; } const p = pickOne(r, left); used.add(p[0]); return p; }
const lowFirst = s => s[0].toLowerCase() + s.slice(1);
function groupItem(r, obj, used) {
  if (obj === 0) { const [id, x] = drawFrom(r, GNAME.map((x, i) => ['gname' + i, x]), used); return { id, lesson: 'wclass', obj, kind: 'name', trio: x[0], name: x[1], opts: shuffle(r, [{ t: x[1], ok: 1 }, { t: x[2], m: 'big' }, { t: x[3], m: 'few' }]) }; }
  if (obj === 1) { const [id, x, k] = drawFrom(r, GFIT.flatMap((x, i) => [['gfit' + i + 'a', x, 1], ['gfit' + i + 'b', x, 2]]), used), g = x[k], other = x[3 - k][2]; return { id, lesson: 'wclass', obj, kind: 'fit', trio: g[0], name: g[1], opts: shuffle(r, x[0].map((t, i) => i === g[2] ? { t, ok: 1 } : { t, m: 'goeswith' })) }; }
  const B = obj === 2 ? GTIGHT : GGOLD, [id, x] = drawFrom(r, B.map((x, i) => [(obj === 2 ? 'gtight' : 'ggold') + i, x]), used);
  return { id, lesson: 'wclass', obj, kind: 'tightg', trio: x[0], loose: x[1], name: x[2], why: x[7], opts: shuffle(r, [{ t: x[3], ok: 1 }, { t: x[4], m: 'loosefit' }, { t: x[5], m: 'goeswith' }, x[6][0] === '~' ? { t: x[6].slice(1), m: 'loosefit', two: 1 } : { t: x[6], m: 'goeswith' }]) };
}
const fillB = (s, t) => { const p = t.split(', '); let i = 0; return s.replace(/_/g, () => p[Math.min(i++, p.length - 1)]); };
function sentItem(r, obj, used) {
  const L = 'sentence';
  if (obj === 0) { const [id, x] = drawFrom(r, SCLUE.map((x, i) => ['sclue' + i, x]), used); return { id, lesson: L, obj, kind: 'clue', s: x[0], ans: x[1], clue: x[2], opts: shuffle(r, [{ t: x[2], ok: 1 }, { t: x[3], m: 'noclue' }, { t: x[4], m: 'noclue' }]) }; }
  if (obj === 1) { const [id, x, k] = drawFrom(r, STURN.flatMap((x, i) => [['sturn' + i + 'a', x, 1], ['sturn' + i + 'b', x, 2]]), used), g = x[k], o = x[3 - k][1]; return { id, lesson: L, obj, kind: 'turn', s: g[0], turn: g[2], ans: x[0][g[1]], opts: shuffle(r, x[0].map((t, i) => i === g[1] ? { t, ok: 1 } : { t, m: i === o ? 'missturn' : 'nofit' })) }; }
  const B = obj === 2 ? SWHOLE : SGOLD, [id, x] = drawFrom(r, B.map((x, i) => [(obj === 2 ? 'swhole' : 'sgold') + i, x]), used), two = x[1].includes(', ');
  return { id, lesson: L, obj, kind: 'whole', two, s: x[0], ans: x[1], why: x[5], opts: shuffle(r, [{ t: x[1], ok: 1 }, { t: x[2], m: 'halfread' }, { t: x[3], m: two ? 'halfread' : 'nofit' }, { t: x[4], m: two ? 'halfread' : 'nofit' }]) };
}
/* number machines: the same rule turns every number on the left into the one on the right */
const RUL = { add: k => ({ f: n => n + k, say: k > 0 ? `add ${k}` : `take away ${-k}`, chip: sgn(k), work: n => `${n} ${k > 0 ? '+' : '\u2212'} ${Math.abs(k)} = ${n + k}` }),
  mul: m => ({ f: n => n * m, say: m === 2 ? 'double it' : `multiply by ${m}`, chip: '\u00d7' + m, work: n => `${n} \u00d7 ${m} = ${n * m}` }),
  half: () => ({ f: n => n / 2, say: 'cut it in half', chip: 'half', work: n => `Half of ${n} is ${n / 2}` }),
  two: (m, k) => ({ f: n => n * m + k, say: `${m === 2 ? 'double it' : 'multiply by ' + m}, then ${k > 0 ? 'add ' + k : 'take away ' + -k}`, chip: `\u00d7${m}, ${sgn(k)}`, work: n => `${n} \u00d7 ${m} = ${n * m}, and ${n * m} ${k > 0 ? '+' : '\u2212'} ${Math.abs(k)} = ${n * m + k}` }),
  halfadd: k => ({ f: n => n / 2 + k, say: `cut it in half, then add ${k}`, chip: `half, ${sgn(k)}`, work: n => `Half of ${n} is ${n / 2}, and ${n / 2} + ${k} = ${n / 2 + k}` }),
  sq: k => ({ f: n => n * n + k, say: `multiply it by itself${k ? `, then add ${k}` : ''}`, chip: `itself${k ? ', ' + sgn(k) : ''}`, work: n => `${n} \u00d7 ${n} = ${n * n}${k ? `, and ${n * n} + ${k} = ${n * n + k}` : ''}` }),
  from: t => ({ f: n => t - n, say: `find what\u2019s left to make ${t}`, chip: `to ${t}`, work: n => `${n} + ${t - n} = ${t}` }) };
function machItem(r, obj, used) {
  for (let g = 0; g < 900; g++) {
    let R, ins, rt, a = [], x, y; const T = pickOne(r, obj === 0 ? ['add'] : obj === 1 ? ['mul', 'mul', 'half', 'addlook', 'addlook'] : obj === 2 ? ['two', 'two', 'two', 'halfadd'] : ['sq', 'sq1', 'from', 'two3', 'half4']);
    if (obj === 3) { const all = ['sq', 'sq1', 'from', 'two3', 'half4']; if (used.has('m:' + T)) { if (all.every(t => used.has('m:' + t))) all.forEach(t => used.delete('m:' + t)); else continue; } }
    if (T === 'add') { let k = int(r, 2, 12); if (r() < .4) k = -k; rt = ['add', k]; ins = [int(r, 1, 30), int(r, 1, 30), int(r, 1, 30)].map(n => k < 0 ? n - k : n); }
    else if (T === 'mul') { const m = pickOne(r, [2, 2, 3, 4]); rt = ['mul', m]; ins = shuffle(r, [2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3); }
    else if (T === 'half') { rt = ['half']; ins = shuffle(r, [4, 6, 8, 10, 12, 14, 16, 18, 20]).slice(0, 3); }
    else if (T === 'addlook') { const k = int(r, 2, 9); rt = ['add', k]; ins = [k, ...shuffle(r, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).filter(n => n !== k).slice(0, 2)]; } /* the first pair looks like doubling */
    else if (T === 'two') { const m = pickOne(r, [2, 2, 3]), k = pickOne(r, [1, 2, 3, -1, -2]); rt = ['two', m, k]; ins = shuffle(r, [2, 3, 4, 5, 6, 7, 8]).slice(0, 3); }
    else if (T === 'halfadd') { rt = ['halfadd', int(r, 1, 3)]; ins = shuffle(r, [4, 6, 8, 10, 12, 14, 16]).slice(0, 3); }
    else if (T === 'sq' || T === 'sq1') { rt = ['sq', T === 'sq' ? 0 : 1]; ins = shuffle(r, [2, 3, 4, 5, 6, 7]).slice(0, 4); }
    else if (T === 'from') { rt = ['from', pickOne(r, [10, 20, 50, 100])]; const t = rt[1]; ins = [int(r, 1, t - 1), int(r, 1, t - 1), int(r, 1, t - 1)]; if (new Set(ins).size < 3 || ins.some(n => 2 * n === t)) continue; }
    else if (T === 'two3') { rt = ['two', pickOne(r, [3, 4, 5]), pickOne(r, [2, 3, -2, -3])]; ins = shuffle(r, [2, 3, 4, 5, 6, 7]).slice(0, 3); }
    else { rt = ['halfadd', int(r, 4, 9)]; ins = shuffle(r, [6, 8, 12, 14, 16, 18, 20, 24]).slice(0, 3); }
    if (new Set(ins).size < ins.length) continue; R = RUL[rt[0]](...rt.slice(1)); const outs = ins.map(R.f), n = ins.length - 1; if (outs.some((o, i) => o < 0 || o === ins[i])) continue; if (rt[0] === 'two' && outs[0] - ins[0] ** 2 === outs[1] - ins[1] ** 2) continue; /* never let two different rules both fit */ if (obj === 0 && outs[0] === 2 * ins[0] || obj === 0 && outs[1] === 2 * ins[1]) continue;
    const id = 'm' + rt.join('_') + '|' + ins.join(','); if (used.has(id)) continue; const c = ins[n], ans = outs[n], d1 = outs[0] - ins[0], d2 = outs[n - 1] - ins[n - 1];
    const C = T === 'add' ? [[c - d1, 'wrongway'], [outs[1], 'copy'], [ans + (r() < .5 ? 1 : -1), 'count'], [ans + (r() < .5 ? 10 : -10), 'count']]
      : T === 'addlook' ? [[2 * c, 'onepair'], [c - d1, 'wrongway'], [ans + (r() < .5 ? 1 : -1), 'count'], [outs[1], 'copy']]
      : T === 'mul' || T === 'half' ? [[c + d1, 'onepair'], [c + d2, 'onepair'], [ans + (r() < .5 ? 1 : -1), 'calc2'], [outs[1], 'copy']]
      : T === 'two' || T === 'two3' ? [[c * rt[1], 'halfrule'], [c + d2, 'onepair'], [c * rt[1] - rt[2], 'flipstep'], [c + d1, 'onepair'], [ans + 1, 'calc2']]
      : T === 'halfadd' || T === 'half4' ? [[c / 2, 'halfrule'], [c + d2, 'onepair'], [c / 2 - rt[1], 'flipstep'], [ans + 1, 'calc2'], [ans + 2, 'calc2']]
      : T === 'from' ? [[c + d1, 'onepair'], [c + d2, 'onepair'], [ans + 10, 'calc2'], [ans + 1, 'calc2'], [outs[1], 'copy']]
      : [[2 * c, 'onepair'], [c + d2, 'onepair'], [T === 'sq1' ? c * c : c * c + 1, T === 'sq1' ? 'halfrule' : 'calc2'], [ans - 2, 'calc2']];
    if (obj < 2) { const near = r() < .34; if (!near) for (let i = C.length - 1; i >= 0; i--) if (Math.abs(C[i][0] - ans) === 1) C.splice(i, 1); if (!C.length) continue; if (near || r() < .5) C.splice(1, 0, near ? [ans + (r() < .5 ? 1 : -1), 'count'] : [C[0][0] + (r() < .5 ? 1 : -1), C[0][1]]); C.push([outs[0], 'copy'], [outs[1], 'copy'], [C[0][0] + 2, C[0][1]], [ans + 5, 'count']); if (!near && C.slice(0, 3).some(q => Math.abs(q[0] - ans) === 1)) continue; }
    let C2 = C; if (obj > 1) { const all = []; [...C, [ans + 2, 'calc2'], [ans - 2, 'calc2'], [ans - 3, 'calc2'], [ans + 3, 'calc2'], [ans - 5, 'calc2'], [ans + 5, 'calc2'], [ans + 10, 'calc2']].forEach(([v, m]) => { if (v >= 0 && Number.isInteger(v) && v !== ans && !all.some(q => q[0] === v)) all.push([v, m]); }); const lowN = int(r, 0, 3), lo = all.filter(q => q[0] < ans).slice(0, lowN), hi = all.filter(q => q[0] > ans).slice(0, 3 - lowN); if (lo.length + hi.length < 3) continue; C2 = [...lo, ...hi]; if (!C2.some(q => ['halfrule', 'onepair', 'flipstep'].includes(q[1]))) continue; }
    const opts = [{ v: ans, ok: 1 }]; C2.forEach(([v, m]) => { if (opts.length < 4 && v >= 0 && Number.isInteger(v) && !opts.some(o => o.v === v)) opts.push({ v, m }); }); if (opts.length < 4) continue;
    used.add(id); if (obj === 3) used.add('m:' + T); return { id, lesson: 'nanalog', obj, kind: 'mach', type: T, rt, ins, outs, ans, opts: shuffle(r, opts).map(o => ({ ...o, t: String(o.v) })) };
  }
  used.clear(); return machItem(r, obj, used);
}
const ruleOf = it => RUL[it.rt[0]](...it.rt.slice(1));
/* balance puzzles. A side is a list like [8, '+', 4]; '?' is the hole; 'S' and 'C' are the star and the circle */
const sideVal = (side, env) => { let v = null, op = '+'; side.forEach(x => { if ('+\u2212\u00d7'.includes(x) && typeof x === 'string') op = x; else { const n = typeof x === 'number' ? x : env[x]; v = v === null ? n : op === '+' ? v + n : op === '\u00d7' ? v * n : v - n; } }); return v; };
function balItem(r, obj, used) {
  for (let g = 0; g < 900; g++) {
    let L, Rr, env = {}, ans, defs = [], C = []; const pm = () => (r() < .5 ? 1 : -1);
    if (obj === 0) { const a = int(r, 3, 15), b = int(r, 3, 15), t = a + b, k = int(r, 0, 3); if (a === b) continue;
      if (k === 0) { L = ['?', '+', b]; Rr = [t]; ans = a; C = [[t + b, 'addall'], [t, 'stop']]; } else if (k === 1) { L = [t]; Rr = [a, '+', '?']; ans = b; C = [[t + a, 'addall'], [t, 'stop']]; } else if (k === 2) { L = [t, '\u2212', '?']; Rr = [a]; ans = b; C = [[t + a, 'addall'], [a, 'stop']]; } else { L = ['?', '\u2212', b]; Rr = [a]; ans = t; C = [[Math.abs(a - b), 'minusfirst'], [a, 'stop']]; } }
    else if (obj === 1) { const a = int(r, 4, 14), b = int(r, 3, 12), k = r() < .7; const t = k ? a + b : a + b, c = int(r, 2, t - 1), minus = !k; if (minus) { L = [t + b, '\u2212', b]; } else L = [a, '+', b]; const tot = sideVal(L, {}); if (c >= tot) continue; ans = tot - c; Rr = r() < .5 ? ['?', '+', c] : [c, '+', '?']; if ([a, b, c].includes(ans)) continue; C = [[tot, 'stop'], [tot + c, 'addall']]; if (r() < .35) [L, Rr] = [Rr, L]; }
    else if (obj === 2) { const s = int(r, 3, 12), a = int(r, 2, 12), tot = s + a, c = int(r, 2, tot - 1); ans = tot - c; if ([s, a, c, tot].includes(ans) || s === a) continue; env.S = s; defs = [['S', [s]]]; L = r() < .5 ? ['S', '+', a] : [a, '+', 'S']; Rr = r() < .5 ? ['?', '+', c] : [c, '+', '?']; C = [[tot, 'stop'], [Math.abs(a - c), 'nosym'], [tot + c, 'addall']]; if (r() < .35) [L, Rr] = [Rr, L]; }
    else { const k = pickOne(r, ['times', 'chain', 'double'].filter(t => !used.has('b:' + t)).concat(['times', 'chain', 'double'].every(t => used.has('b:' + t)) ? ['times', 'chain', 'double'] : [])); if (['times', 'chain', 'double'].every(t => used.has('b:' + t))) ['times', 'chain', 'double'].forEach(t => used.delete('b:' + t));
      if (k === 'times') { const m = int(r, 3, 6), q = int(r, 3, 9), t = m * q, a = int(r, 2, t - 2); ans = q; L = [m, '\u00d7', '?']; Rr = [a, '+', t - a]; C = [[t, 'stop'], [Math.abs(t - m), 'opmix'], [ans + 1, 'count'], [ans - 1, 'count']]; }
      else if (k === 'chain') { const c = int(r, 2, 9), p = int(r, 2, 8), s = c + p, x = int(r, 2, 9), t = s + x; ans = x; if ([s, c, p].includes(ans)) continue; env = { C: c, S: s }; defs = [['C', [c]], ['S', ['C', '+', p]]]; L = ['S', '+', '?']; Rr = [t]; C = [[t, 'stop'], [t - p, 'nosym'], [t - c, 'nosym'], [t + s, 'addall']]; }
      else { const s = int(r, 3, 9), a = int(r, 2, 9), t = 2 * s + a; ans = a; if (ans === s) continue; env.S = s; defs = [['S', [s]]]; L = ['S', '+', 'S', '+', '?']; Rr = [t]; C = [[t - s, 'onesym'], [t, 'stop'], [ans + 1, 'count'], [ans + 2, 'count']]; }
      used.add('b:' + k); }
    const id = 'b' + [L, Rr, JSON.stringify(defs)].join('='); if (used.has(id) || ans < 1) continue; const opts = [{ v: ans, ok: 1 }], all = []; [...C, [ans + pm(), 'count'], [ans + 2, 'count'], [ans - 2, 'count'], [ans - 1, 'count'], [ans + 1, 'count'], [ans - 3, 'count'], [ans + 3, 'count']].forEach(([v, m]) => { if (v > 0 && v !== ans && !all.some(o => o.v === v)) all.push({ v, m }); });
    /* how many wrong choices sit below the right one changes every time, so its place in line gives nothing away */
    const lowN = pickOne(r, [0, 1, 1, 2, 2, 3]), lows = all.filter(o => o.v < ans).slice(0, lowN), highs = all.filter(o => o.v > ans).slice(0, 3 - lowN); if (lows.length + highs.length < 3) continue; opts.push(...lows, ...highs); if (!opts.some(o => o.m && o.m !== 'count') && r() < .8) continue;
    used.add(id); return { id, lesson: 'npuzzle', obj, kind: 'bal', L, R: Rr, env, defs, ans, opts: shuffle(r, opts).map(o => ({ ...o, t: String(o.v) })) };
  }
  used.clear(); return balItem(r, obj, used);
}
/* shapes: n = sides (0 is a circle), f = fill, s = size (2 big, 1 small), b = beads underneath, i = shape inside, d = which way it points */
const SHN = { 0: 'circle', 3: 'triangle', 4: 'square', 5: 'pentagon', 6: 'hexagon', arrow: 'arrow' }, FN = { solid: 'solid', stripe: 'striped', empty: 'empty', dots: 'dotted' }, DN = ['up', 'right', 'down', 'left'];
const shSay = o => `${o.s === 1 ? 'small ' : o.s === 2 ? 'big ' : ''}${o.i != null ? '' : FN[o.f] + ' '}${SHN[o.n]}${o.n === 'arrow' ? ' pointing ' + DN[o.d] : ''}${o.i != null ? ` with a ${SHN[o.i]} inside` : ''}${o.b ? ` with ${o.b} ${o.b === 1 ? 'bead' : 'beads'}` : ''}`;
const shKey = o => [o.n, o.f, o.s, o.b || 0, o.i ?? '', o.d ?? ''].join();
const NS = [0, 3, 4, 5, 6], FS = ['solid', 'stripe', 'empty', 'dots'];
const shFeat = o => { const F = ['n' + o.n, 'f' + (o.i != null ? '-' : o.f), 's' + o.s, 'b' + (o.b || 0)]; if (o.b && o.b === o.n) F.push('match'); if (o.i != null) F.push(o.i === o.n ? 'nest' : o.i > o.n && o.n >= 3 ? 'more' : o.i >= 3 ? 'less' : 'round'); return F; };
const FEAT = { n: v => ({ 0: 'are circles', 3: 'have three sides', 4: 'have four sides', 5: 'have five sides', 6: 'have six sides' })[v], f: v => ({ solid: 'are solid', stripe: 'have stripes', empty: 'are empty inside', dots: 'are filled with dots' })[v], s: v => (v == 1 ? 'are small' : 'are big'), b: v => (v == 0 ? 'have no beads' : `have ${v} ${v == 1 ? 'bead' : 'beads'}`) };
const featSay = k => ({ match: 'have one bead for every side', nest: 'have the same shape inside and out', more: 'have a shape inside with more sides than the outside' })[k] || FEAT[k[0]](k.slice(1));
/* other true things a careful kid could say about three shapes. None may point away from the answer. */
const EXTRA = [o => o.b > 0, o => o.b > 1, o => o.n !== 0, o => o.f !== 'empty', o => o.f !== 'solid', o => o.n >= 4, o => o.n >= 5, o => o.n > 0 && o.n < 5, o => o.b < 3, o => o.b < 2, o => o.f === 'stripe' || o.f === 'dots', o => o.b % 2 === 1, o => o.n === 0 || o.n > 3];
const common = L => shFeat(L[0]).filter(k => k !== 'f-' && L.every(o => shFeat(o).includes(k)));
function shGroupItem(r, obj, used) {
  const rnd = (o = {}) => ({ n: pickOne(r, NS), f: pickOne(r, FS), s: pickOne(r, [1, 2]), b: pickOne(r, [0, 1, 2, 3]), ...o });
  for (let g = 0; g < 4000; g++) {
    let trio, rule, ans, bad = [], loud = null;
    if (obj < 3) {
      const keys = shuffle(r, obj === 2 ? ['n', 'f', 'b', 's'] : ['n', 'f', 'b']).slice(0, obj === 2 ? 2 : 1), base = rnd(), fix = Object.fromEntries(keys.map(k => [k, base[k]])); if (fix.b === 0) continue;
      trio = [rnd(fix), rnd(fix), rnd(fix)]; ans = rnd(fix); rule = keys.map(k => k + base[k]); const com = common(trio); if (com.length !== keys.length || !keys.every(k => com.includes(k + base[k]))) continue;
      if (obj === 0 && new Set(trio.map(shKey)).size < 3) continue;
      if (obj === 1) { const ok = ['n', 'f', 'b'].filter(k => k !== keys[0]); loud = ok.find(k => { const v = trio.map(o => o[k]); return new Set(v).size === 2 && !(k === 'b' && v.filter(z => z === 0).length === 2); }); if (!loud) continue; const v = trio.map(o => o[loud]), top = v.find((z, i) => v.indexOf(z) !== i); if (ans[loud] === top) continue; bad.push([{ ...rnd(), [loud]: top }, 'loud'], [{ ...rnd(), [loud]: top }, 'loud']); }
      if (obj === 2) { const v = rnd(); if (keys.some(k => v[k] === base[k])) continue; const w = k => ({ [k]: v[k] }); bad.push([{ ...ans, ...w(keys[1]) }, 'onefeat'], [{ ...ans, ...w(keys[0]) }, 'onefeat'], [{ ...ans, ...w(keys[0]), ...w(keys[1]) }, 'nofeat']); }
      const t = pickOne(r, trio); if (obj < 2) bad.push([{ ...t, [keys[0]]: rnd()[keys[0]] }, 'lookalike']); for (let k = 0; k < 6; k++) bad.push([rnd(), 'nofeat']);
    } else {
      const K = ['match', 'nest', 'more'], left = K.filter(k => !used.has('g:' + k)), k = pickOne(r, left.length ? left : K); if (!left.length) K.forEach(z => used.delete('g:' + z)); rule = [k];
      const mk = k === 'match' ? n => rnd({ n, b: n }) : k === 'nest' ? n => ({ n, i: n, f: 'empty', s: pickOne(r, [1, 2]), b: 0 }) : n => ({ n, i: pickOne(r, [4, 5, 6].filter(z => z > n)), f: 'empty', s: pickOne(r, [1, 2]), b: 0 });
      const pool = shuffle(r, k === 'match' ? [3, 4, 5, 6] : k === 'nest' ? [0, 3, 4, 5, 6] : [3, 4, 5, 3, 4]); trio = pool.slice(0, 3).map(mk); ans = mk(pool[3]); const com = common(trio).filter(z => z !== 'b0'); if (com.length !== 1 || com[0] !== k) continue;
      if (k === 'match') bad = [[{ ...ans, b: ans.b === 3 ? 4 : ans.b - 1 }, 'offone'], [rnd({ n: trio[0].n, b: trio[1].n }), 'lookalike'], [rnd({ n: trio[1].n, b: trio[2].n }), 'lookalike']]; else for (let q = 0; q < 8; q++) { const n = pickOne(r, NS), i = pickOne(r, NS); bad.push([{ n, i, f: 'empty', s: pickOne(r, [1, 2]), b: 0 }, k === 'more' && i < n ? 'offone' : 'lookalike']); }
    }
    const com = common(trio), seen = new Set([...trio.map(shKey)]); if (seen.has(shKey(ans)) || !com.every(k => shFeat(ans).includes(k))) continue; seen.add(shKey(ans)); const opts = [{ sh: ans, ok: 1 }];
    bad.forEach(([o, m]) => { if (opts.length < 4 && !seen.has(shKey(o)) && !com.every(k => shFeat(o).includes(k)) && !rule.every(k => shFeat(o).includes(k))) { seen.add(shKey(o)); opts.push({ sh: o, m }); } }); if (opts.length < 4) continue;
    if (obj === 2 && opts.filter(o => o.m === 'onefeat').length < 2) continue; if (obj === 1 && !opts.some(o => o.m === 'loud')) continue;
    if (obj < 3 && EXTRA.some(f => trio.every(f) && !f(ans) && opts.some(o => !o.ok && f(o.sh)))) continue; if (obj === 3 && trio[0].i != null && trio.every(o => o.i === trio[0].i) && ans.i !== trio[0].i) continue;
    const id = 'g' + trio.map(shKey).join('/') + '>' + shKey(ans); if (used.has(id)) continue; used.add(id); if (obj === 3) used.add('g:' + rule[0]);
    const two = loud ? loud + (v => v.find((z, i) => v.indexOf(z) !== i))(trio.map(o => o[loud])) : null;
    return { id, lesson: 'fclass', obj, kind: 'shg', trio, rule, loud: two, opts: shuffle(r, opts).map(o => ({ ...o, t: shSay(o.sh) })) };
  }
  used.clear(); return shGroupItem(r, obj, used);
}
/* quilts: each patch follows one rule going across and one going down */
function quiltItem(r, obj, used) {
  const ORD = { f: () => shuffle(r, FS), s: () => shuffle(r, [1, 2]), n: () => shuffle(r, NS), b: () => (r() < .5 ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4]) };
  for (let g = 0; g < 4000; g++) {
    let N = 2, cell, how = {}, bad = [];
    const base = { n: pickOne(r, NS), f: pickOne(r, FS), s: 2, b: 0 };
    if (obj < 2) { const ks = shuffle(r, ['f', 's', 'b']).slice(0, obj + 1), rows = shuffle(r, NS), v = {}; ks.forEach(k => { v[k] = k === 'b' ? (r() < .5 ? [1, 2] : [0, 2]) : ORD[k](); how[k] = 'col'; }); how.n = 'row'; cell = (y, x) => { const o = { ...base, n: rows[y] }; ks.forEach(k => { o[k] = v[k][x]; }); return o; };
      const A = cell(1, 1), L = cell(1, 0), U = cell(0, 1); bad = obj === 0 ? [[L, 'nochange'], [U, 'wrongrow'], [cell(0, 0), 'wrongrow']] : [[{ ...A, [ks[0]]: L[ks[0]] }, 'onechange'], [{ ...A, [ks[1]]: L[ks[1]] }, 'onechange'], [L, 'nochange']]; }
    else if (obj === 2) { N = 3; const down = pickOne(r, ['n', 'f']), across = pickOne(r, ['f', 'n', 'b'].filter(k => k !== down)), dv = ORD[down](), av = ORD[across](); how[down] = 'row'; how[across] = 'col'; cell = (y, x) => ({ ...base, [down]: dv[y], [across]: av[x] }); bad = [[cell(2, 1), 'nochange'], [cell(1, 2), 'wrongrow'], [cell(1, 1), 'wrongrow']]; }
    else { N = 3; const T = ['latin', 'spin', 'count'], left = T.filter(t => !used.has('q:' + t)), t = pickOne(r, left.length ? left : T); if (!left.length) T.forEach(z => used.delete('q:' + z)); how.t = t;
      if (t === 'latin') { const nv = ORD.n(), fv = ORD.f(), dir = r() < .5 ? 1 : 2; how.n = 'latin'; how.f = 'row'; how.b = 'col'; const bv = ORD.b(), beads = r() < .5; cell = (y, x) => ({ ...base, n: nv[(y * dir + x) % 3], f: fv[beads ? y : (y * (3 - dir) + x) % 3], b: beads ? bv[x] : 0 }); if (!beads) { how.f = 'latin'; how.b = null; } const A = cell(2, 2), z = cell(2, pickOne(r, [0, 1])), w = beads ? { b: cell(2, 1).b } : { f: z.f }; bad = [[{ ...A, n: z.n }, 'repeatp'], [{ ...A, ...w }, beads ? 'nochange' : 'repeatp'], [{ ...A, n: z.n, ...w }, 'repeatp']]; }
      else if (t === 'spin') { const fv = ORD.f(), st = int(r, 0, 3), a = pickOne(r, [1, 3]), d = pickOne(r, [0, 1]); how.d = a === 1 ? 'right' : 'left'; how.f = 'row'; cell = (y, x) => ({ n: 'arrow', f: fv[y], s: 2, b: 0, d: (st + y * d + x * a) % 4 }); const A = cell(2, 2), z = { d: r() < .5 ? cell(2, 1).d : (A.d + a) % 4 }, fw = { f: fv[pickOne(r, [0, 1])] }, zm = z.d === cell(2, 1).d ? 'nochange' : 'spinoff'; bad = [[{ ...A, ...z }, zm], [{ ...A, ...fw }, 'wrongrow'], [{ ...A, ...z, ...fw }, 'wrongrow']]; }
      else { const nv = ORD.n(), up = pickOne(r, [1, 2]), st = pickOne(r, [0, 1]); how.n = 'row'; how.b = 'count'; how.up = up; if (st + 2 + 2 * up > 6) continue; cell = (y, x) => ({ ...base, n: nv[y], b: st + y + x * up }); const A = cell(2, 2), k = pickOne(r, [-up, 1]), nw = { n: nv[pickOne(r, [0, 1])] }; if (A.b + k > 6) continue; bad = [[{ ...A, b: A.b + k }, k > 0 ? 'toofar' : 'nochange'], [{ ...A, ...nw }, 'wrongrow'], [{ ...A, b: A.b + k, ...nw }, 'wrongrow']]; } used.add('q:' + t); }
    const grid = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => cell(y, x))), ans = grid[N - 1][N - 1], seen = new Set([shKey(ans)]), opts = [{ sh: ans, ok: 1 }];
    if (obj === 2 && new Set(grid.flat().map(shKey)).size < 9) continue; bad.forEach(([o, m]) => { if (opts.length < 4 && !seen.has(shKey(o))) { seen.add(shKey(o)); opts.push({ sh: o, m }); } }); if (opts.length < 4) continue;
    const id = 'q' + grid.flat().map(shKey).join('/'); if (used.has(id)) continue; used.add(id); return { id, lesson: 'matrix', obj, kind: 'quilt', N, grid, how, ans, opts: shuffle(r, opts).map(o => ({ ...o, t: how.s ? shSay(o.sh) : shSay(o.sh).replace('big ', '') })) };
  }
  used.clear(); return quiltItem(r, obj, used);
}
const MAKE = { words: wordItem, numbers: numItem, shapes: foldItem, wclass: groupItem, nanalog: machItem, fclass: shGroupItem, sentence: sentItem, npuzzle: balItem, matrix: quiltItem };
/* ---------- the nine booths ---------- */
const BOOTHS = [
  { id: 'words', part: 'Words', name: 'Word analogies', blurb: 'Two words go together. Find two more that go together the same way.', open: 1,
    can: ['I can say how two words go together.', 'I can find the same connection in a new pair.', 'I can check my sentence when two answers seem to fit.'] },
  { id: 'numbers', part: 'Numbers', name: 'Number series', blurb: 'The numbers follow a rule. Work out what comes next.', open: 1,
    can: ['I can check every jump before I name the rule.', 'I can spot two jumps that take turns.', 'I can spot jumps that keep changing.'] },
  { id: 'shapes', part: 'Shapes', name: 'Paper folding', blurb: 'Fold it, punch it, open it. Know where the holes will be.', open: 1,
    can: ['I can find where a hole\u2019s twin lands.', 'I can give two holes their twins.', 'I can unfold two folds, one at a time.'] },
  { id: 'wclass', part: 'Words', name: 'Word groups', blurb: 'Three words share something. Name it, and find one more that belongs.', open: 1,
    can: ['I can name what a group shares.', 'I can find the word that belongs.', 'I can make the name tighter when two words seem to fit.'] },
  { id: 'nanalog', part: 'Numbers', name: 'Number analogies', blurb: 'A number goes in and a new one comes out. Work out what the machine did.', open: 1,
    can: ['I can find what happened to a number.', 'I can test my rule on every pair.', 'I can find a rule with two steps.'] },
  { id: 'fclass', part: 'Shapes', name: 'Shape groups', blurb: 'Three shapes share something. Find the one that belongs with them.', open: 1,
    can: ['I can find the one thing all the shapes share.', 'I can tell what matters from what just stands out.', 'I can find two things they share at once.'] },
  { id: 'sentence', part: 'Words', name: 'Sentence completion', blurb: 'One word is missing. The rest of the sentence tells you what it is.', open: 1,
    can: ['I can find the clue words.', 'I can notice when a small word turns the sentence.', 'I can check my word with the whole sentence.'] },
  { id: 'npuzzle', part: 'Numbers', name: 'Number puzzles', blurb: 'Both sides have to weigh the same. Find the number that balances them.', open: 1,
    can: ['I can find a missing number anywhere in a number sentence.', 'I can balance two sides that both have work to do.', 'I can swap a symbol for its number.'] },
  { id: 'matrix', part: 'Shapes', name: 'Shape patterns', blurb: 'One patch is missing from the quilt. The patches around it tell you what goes there.', open: 1,
    can: ['I can say what changes going across.', 'I can catch two changes at once.', 'I can check across, then check down.'] }
];
function makeItem(lesson, r, obj, used, pick) { return MAKE[lesson](r, obj, used, pick); }

/* ---------- the adaptive part ---------- */
/* help 0 = on your own, 1 = a hint is showing, 2 = do one together. Only help 0 fills a bulb. */
function newRun(lesson) { return { lesson, obj: 0, fill: 0, lit: [0, 0, 0], help: 0, miss: 0, together: 0, phase: 'practice', q: 0, ribbon: null, tries: [0, 0, 0], own: [0, 0, 0], rounds: 0, mix: {}, rested: false }; }
function step(run, res) { /* res = {ok, m}; returns what just happened */
  const s = run, o = s.phase === 'ribbon' ? s.ribbon.plan[s.ribbon.i] : s.obj; s.q++;
  if (!res.ok && res.m) s.mix[res.m] = (s.mix[res.m] || 0) + 1;
  if (s.phase === 'ribbon') {
    s.ribbon.got.push(!!res.ok); s.ribbon.i++;
    if (s.ribbon.i < RULE.ribbonLen) return 'ribbon-next';
    const right = s.ribbon.got.filter(Boolean).length; s.rounds++;
    if (right >= RULE.ribbonPass) { s.phase = 'done'; return 'won'; }
    const missed = [0, 0, 0]; s.ribbon.plan.forEach((p, i) => { if (!s.ribbon.got[i]) missed[p]++; });
    s.obj = missed.indexOf(Math.max(...missed)); s.lit[s.obj] = 0; [0, 1, 2].forEach(k => { if (missed[k] === s.ribbon.plan.filter(p => p === k).length) s.lit[k] = 0; }); s.fill = 1; s.help = 1; s.miss = 0; s.together = 0; s.phase = 'practice'; return 'back';
  }
  if (s.help === 2) { s.help = 1; s.together++; if (s.together === RULE.breakAfter) { s.together = 0; return 'break'; } return 'together'; }
  if (s.help === 1) { s.help = res.ok ? 0 : 2; return res.ok ? 'ready' : 'more-help'; }
  s.tries[o]++; s.was = s.fill;
  if (res.ok) {
    s.own[o]++; s.miss = 0; s.fill++;
    if (s.fill < RULE.need) return 'filled';
    s.lit[o] = 1; s.fill = 0; s.together = 0; const next = s.lit.indexOf(0);
    if (next < 0) { s.phase = 'ribbon-ready'; return 'all-lit'; }
    s.obj = next; return 'lit';
  }
  s.fill = Math.max(0, s.fill - 1); s.miss++; s.help = s.miss > 1 ? 2 : 1; return 'help';
}
function startRibbon(run, r) { run.phase = 'ribbon'; run.ribbon = { plan: shuffle(r, [0, 1, 2, 2, 2]), i: 0, got: [] }; }
if (typeof module !== 'undefined') module.exports = { GNAME, GFIT, GTIGHT, GGOLD, SCLUE, STURN, SWHOLE, SGOLD, sideVal, ruleOf, common, shFeat, shKey, featSay, shSay, fillB, RULE, rng, SAY, TWIN, TIGHT, GOLD, PAIR, FOLDS, CELLS, BOOTHS, makeItem, judgeMark, openStages, foldShapes, newRun, step, startRibbon, setKey, key, sgn, uniqP, shuffle };
