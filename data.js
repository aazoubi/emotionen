/* Content: the feelings and the facts, in English. Source for werkzeug/inhalt.mjs, not loaded by the page.
   After a change run `node werkzeug/inhalt.mjs`, it writes the texts into index.html. */
window.OCEAN_DATA = {
  /* Verses from belege/evidence.json beside the feelings, approved by Ahmad. Entries with review "pending" there
     stay hidden. false: no verse and no Arabic letter in index.html, and bauen.sh leaves the font out. */
  SHOW_EVIDENCE: true,
  /* Places in the body: 'ours' (bodyRegion below) or 'sabry' (sabry.place in belege/evidence.json, where it names one). */
  BODY_PLACES: 'sabry',

  /* Exactly ONE feeling per zone (AGENTS.md › Nordstern). Everything in the zone serves it. */
  emotions: {
    epi: {
      name: 'Lightness', zone: 'Sunlight zone, 0 to 200 m',
      text: 'Everything floats here. The light, the water, you.',
      sea: 'Phytoplankton in this layer makes about half of the oxygen on Earth.'
    },
    meso: {
      name: 'Stillness', zone: 'Twilight zone, 200 to 1,000 m',
      text: 'Not empty, only quiet. For the first time you can hear yourself.',
      sea: 'At 200 m about 1% of the sunlight is left; below about 1,000 m there is none.'
    },
    bathy: {
      name: 'Loneliness', zone: 'Midnight zone, 1,000 to 4,000 m',
      text: 'To be seen down here, you have to make your own light.',
      sea: 'In some anglerfish the tiny male fuses with the female for life. Encounters are that rare.'
    },
    abysso: {
      name: 'Awe', zone: 'Abyssal plain, 4,000 to 6,000 m',
      text: 'Life that never needed the sun.',
      sea: 'Whole communities at hydrothermal vents live on chemosynthesis instead of light.'
    },
    roots: {
      name: 'Comfort', zone: 'Hadal zone, 6,000 to 10,935 m',
      text: 'The tree has let everything go. The roots stay.',
      sea: 'Even in the Challenger Deep, at more than 1,000 bar, there are amphipods and single-celled foraminifera.'
    }
  },

  /* Facts for zones + animals. meta of an animal = name of its zone in werkzeug/inhalt.mjs */
  info: {
    'zone-epi': {
      meta: 'Zone', title: 'Epipelagic, the sunlight zone',
      body: 'The top layer of the ocean gets enough light for photosynthesis. Phytoplankton here makes about half of the oxygen on Earth. The layer holds only a tiny share of the ocean’s volume, yet most of the marine animals we know live in it.',
      stats: [['Light', '100% to ~1%'], ['Temperature', 'up to ~30 °C, depending on latitude'], ['Pressure', '1 to 21 bar']]
    },
    'zone-meso': {
      meta: 'Zone', title: 'Mesopelagic, the twilight zone',
      body: 'Too little light for photosynthesis, but enough to see by. The daily vertical migration happens here: billions of animals rise at night to feed and sink back in the morning. Many of them use counterillumination, lighting up their bellies to hide their own silhouette.',
      stats: [['Light', '~1% to 0'], ['Temperature', '~4 to 15 °C'], ['Pressure', '21 to 101 bar']]
    },
    'zone-bathy': {
      meta: 'Zone', title: 'Bathypelagic, the midnight zone',
      body: 'No sunlight any more. The only light is bioluminescence, made when luciferin reacts with luciferase. A study off California found that about 76% of the animals observed in the water column can produce light. Food is scarce, so many animals have enormous mouths and stomachs that stretch.',
      stats: [['Light', 'bioluminescence only'], ['Temperature', '~4 °C'], ['Pressure', '101 to 401 bar']]
    },
    'zone-abysso': {
      meta: 'Zone', title: 'Abyssopelagic, the abyssal plain',
      body: 'The wide plains of the deep sea cover a large part of the planet. The water is close to freezing, and almost all food arrives as marine snow from above. Hydrothermal vents, mostly along mid-ocean ridges, are the exception: oases that run on chemosynthesis instead of sunlight.',
      stats: [['Light', 'none'], ['Temperature', '~2 to 3 °C'], ['Pressure', '401 to 601 bar']]
    },
    'zone-hadal': {
      meta: 'Zone', title: 'Hadal zone, the deep-sea trenches',
      body: 'Named after Hades. Trenches form where one tectonic plate slides beneath another. The deepest known point is the Challenger Deep in the Mariana Trench, at about 10,935 m. Jacques Piccard and Don Walsh were the first to reach it, in 1960, aboard the Trieste.',
      stats: [['Light', 'none'], ['Temperature', '~1 to 4 °C'], ['Pressure', 'up to ~1,100 bar']]
    },
    sardines: {
      meta: 'Sunlight zone', title: 'Sardine school',
      body: 'Schools confuse predators: with thousands of identical bodies, it is hard to fix on a single one. Each fish follows its nearest neighbours by eye and lateral line. There is no leader.',
      stats: [['Depth', '0 to ~100 m'], ['Strategy', 'safety in numbers']]
    },
    turtle: {
      meta: 'Sunlight zone', title: 'Green sea turtle',
      body: 'Chelonia mydas travels thousands of kilometres between feeding and nesting grounds, and often returns to lay its eggs on the beach where it hatched. Adults live mainly on seagrass and algae.',
      stats: [['Depth', 'mostly above 50 m'], ['Age', 'can live more than 70 years']]
    },
    coral: {
      meta: 'Sunlight zone', title: 'Coral reef',
      body: 'Reef-building corals live in symbiosis with algae, the zooxanthellae, which feed them through photosynthesis. That is why they need light. Reefs cover less than 1% of the sea floor but are home to about a quarter of all marine species.',
      stats: [['Depth', 'mostly above 50 m'], ['Threat', 'bleaching as the water warms']]
    },
    whale: {
      meta: 'Twilight zone', title: 'Sperm whale',
      body: 'The largest toothed whale regularly dives below 1,000 m to hunt squid, and a dive can last more than an hour. It finds its way by echolocation; its clicks are among the loudest sounds any animal makes.',
      stats: [['Dive depth', 'often 400 to 1,200 m, sometimes deeper'], ['Length', 'up to ~16 m (males)']]
    },
    siphonophore: {
      meta: 'Twilight zone', title: 'Siphonophore',
      body: 'Not one animal but a colony of specialised individuals called zooids. Some swim, some feed, some reproduce. A few species grow longer than 40 m, which puts them among the longest living things on Earth.',
      stats: [['Depth', 'surface to deep sea'], ['Peculiarity', 'a “we” instead of an “I”']]
    },
    lanternfish: {
      meta: 'Twilight zone', title: 'Lanternfish',
      body: 'Myctophids are among the most abundant vertebrates on Earth. Their light organs, the photophores, form patterns unique to each species. At night they rise close to the surface to feed, and so carry carbon down into the deep.',
      stats: [['Depth', '~300 to 1,500 m by day'], ['Size', 'mostly 2 to 15 cm']]
    },
    angler: {
      meta: 'Midnight zone', title: 'Deep-sea anglerfish',
      body: 'The female carries a glowing lure, the esca, in which symbiotic bacteria make light. In some species the tiny males bite into the female and fuse with her for good. Biologists call it sexual parasitism.',
      stats: [['Depth', 'mostly 1,000 to 4,000 m'], ['Light', 'borrowed from bacteria']]
    },
    atolla: {
      meta: 'Midnight zone', title: 'Atolla jellyfish',
      body: 'Under attack it sends waves of blue light circling around its bell, the so-called burglar alarm. The idea is that the light draws an even larger predator, which then eats the attacker.',
      stats: [['Depth', '~1,000 to 4,000 m'], ['Signal', 'circling waves of blue light']]
    },
    vampire: {
      meta: 'Midnight zone', title: 'Vampire squid',
      body: 'Vampyroteuthis infernalis is neither a vampire nor a true squid but an ancient branch of its own. Instead of ink it releases a cloud of glowing mucus when threatened. It lives where oxygen is low and feeds peacefully on marine snow.',
      stats: [['Depth', '~600 to 1,200 m'], ['Food', 'marine snow']]
    },
    dumbo: {
      meta: 'Abyssal plain', title: 'Dumbo octopus',
      body: 'The genus Grimpoteuthis owes its nickname to the ear-like fins it uses to fly through the water. Dumbo octopuses are among the deepest-living octopuses and have been seen at about 7,000 m.',
      stats: [['Depth', '~1,000 to 7,000 m'], ['Size', 'mostly 20 to 30 cm']]
    },
    vent: {
      meta: 'Abyssal plain', title: 'Black smoker',
      body: 'Seawater seeps into the sea floor, is heated by magma and shoots back out rich in minerals. It is up to about 400 °C hot, yet the immense pressure keeps it liquid. The dissolved metal sulphides fall out and turn the water black.',
      stats: [['Water temperature', 'up to ~400 °C'], ['Discovered', '1977 (Galápagos Rift, submersible Alvin)']]
    },
    tubeworm: {
      meta: 'Abyssal plain', title: 'Giant tube worm',
      body: 'Riftia pachyptila grows more than 2 m long and has neither mouth nor gut. Bacteria inside its body turn hydrogen sulphide from the vents into food. The red of its plume comes from haemoglobin.',
      stats: [['Length', 'more than 2 m'], ['Energy', 'chemosynthesis']]
    },
    ctenophore: {
      meta: 'Midnight zone', title: 'Comb jelly',
      body: 'Ctenophores are not true jellyfish; they belong to one of the oldest animal lineages on Earth. The plates they row with split light into shimmering rainbows. When threatened, many species send out pulsing flashes of blue. They have no brain, but a complex, diffuse nervous system.',
      stats: [['Depth', '0 to ~3,000 m'], ['Peculiarity', 'one of the oldest bioluminescent lineages']]
    },
    seacucumber: {
      meta: 'Abyssal plain', title: 'Deep-sea cucumber',
      body: 'Holothurians dominate the deep-sea floor; in some abyssal regions they make up as much as 90% of the animals living there. Some species can swim. Some expel their guts when threatened and grow them back completely. Their droppings are an essential part of the nutrient cycle of the deep.',
      stats: [['Depth', '4,000 to 9,000 m'], ['Share of bottom fauna', 'up to 90% in some regions']]
    },
    snailfish: {
      meta: 'Hadal zone', title: 'Mariana snailfish',
      body: 'Pseudoliparis swirei lives at about 7,000 to 8,000 m in the Mariana Trench. Its body is gelatinous and its skeleton is only partly bone. Below about 8,200 to 8,400 m there seems to be a physiological limit for fish.',
      stats: [['Depth', '~6,900 to 8,000 m'], ['Record', 'deepest fish ever filmed, ~8,336 m (2022, a snailfish)']]
    },
    amphipod: {
      meta: 'Hadal zone', title: 'Deep-sea amphipod',
      body: 'Hirondellea gigas lives all the way down to the floor of the Challenger Deep. A special enzyme lets it digest wood, the remains of plants that have sunk from above, and it protects its shell with aluminium against the corrosive water of the deep.',
      stats: [['Depth', 'down to ~10,900 m'], ['Size', 'a few centimetres']]
    }
  }
};

/* The 24 feelings across 5 zones and 3 body regions. Order = GEFUEHLE in js/shader.js.
   id: deep link (/#grief). bodyRegion: face_neck | chest | abdomen, poetic, not medical.
   info: key of an animal in OCEAN_DATA.info that belongs to it.
   motion, intensity: how the water moves in this state; the law itself is gefuehl() in js/shader.js.
   motion completes the sentence "How the water moves: …". */
window.OCEAN_DATA.emotionTree = [
  // ── Sunlight zone, opening ────────────────────────────────────────
  { id: 'lightness', info: 'turtle', name: 'Lightness',
    family: 'Opening', zone: 'epi', bodyRegion: 'chest',
    creature: 'loose schools', motion: 'a soft glide', intensity: 0.35,
    text: 'It carries you without holding on.',
    sea: 'Phytoplankton makes about half of the oxygen on Earth.' },

  { id: 'curiosity', name: 'Curiosity',
    family: 'Opening', zone: 'epi', bodyRegion: 'face_neck',
    creature: 'silver fish', motion: 'coming close, stopping short', intensity: 0.4,
    text: 'The first look, before the verdict.' },

  { id: 'joy', name: 'Joy',
    family: 'Opening', zone: 'epi', bodyRegion: 'face_neck',
    creature: 'comb jellies', motion: 'opening, again and again', intensity: 0.45,
    text: 'Light that needs no reason.' },

  { id: 'playfulness', name: 'Playfulness',
    family: 'Opening', zone: 'epi', bodyRegion: 'face_neck',
    creature: 'a spiral of sardines', motion: 'unhurried circles', intensity: 0.3,
    text: 'Swimming for the sake of swimming.' },

  { id: 'excitement', info: 'sardines', name: 'Excitement',
    family: 'Opening', zone: 'epi', bodyRegion: 'chest',
    creature: 'a dense school of sardines', motion: 'streaming up and out', intensity: 0.5,
    text: 'The energy that pulls you upward.',
    sea: 'A school can number millions, and still move like one body.' },

  // ── Twilight zone, turning inward and toward each other ───────────
  { id: 'stillness', name: 'Stillness',
    family: 'Turning inward', zone: 'meso', bodyRegion: 'chest',
    creature: 'pulsing jellyfish', motion: 'one slow breath', intensity: 0.25,
    text: 'Not empty. Quiet.' },

  { id: 'shame', name: 'Shame',
    family: 'Turning inward', zone: 'meso', bodyRegion: 'face_neck',
    creature: 'schools that keep their distance', motion: 'turning away', intensity: 0.5,
    text: 'The face that wants to hide.' },

  { id: 'melancholy', name: 'Melancholy',
    family: 'Turning inward', zone: 'meso', bodyRegion: 'chest',
    creature: 'a slowly sinking jellyfish', motion: 'sinking at an even pace', intensity: 0.4,
    text: 'The faint echo of something past.',
    sea: 'Lanternfish sink at dawn, as if the deep were asking for its light back.' },

  { id: 'longing', info: 'siphonophore', name: 'Longing',
    family: 'Connection', zone: 'meso', bodyRegion: 'chest',
    creature: 'siphonophores', motion: 'one long pull', intensity: 0.55,
    text: 'A line to a place that is no longer there.' },

  { id: 'love', name: 'Love',
    family: 'Connection', zone: 'meso', bodyRegion: 'chest',
    creature: 'siphonophores circling each other', motion: 'a shared orbit', intensity: 0.45,
    text: 'Two currents finding the same direction.' },

  { id: 'compassion', info: 'whale', name: 'Compassion',
    family: 'Connection', zone: 'meso', bodyRegion: 'chest',
    creature: 'sperm whale', motion: 'quietly keeping pace', intensity: 0.35,
    text: 'Staying beside someone without trying to fix it.' },

  { id: 'belonging', info: 'lanternfish', name: 'Belonging',
    family: 'Connection', zone: 'meso', bodyRegion: 'chest',
    creature: 'lanternfish in formation', motion: 'gliding in time', intensity: 0.4,
    text: 'When many bodies feel the same thing.' },

  // ── Midnight zone, weight ─────────────────────────────────────────
  { id: 'loneliness', info: 'angler', name: 'Loneliness',
    family: 'Weight', zone: 'bathy', bodyRegion: 'chest',
    creature: 'a single silhouette', motion: 'slowly moving away', intensity: 0.6,
    text: 'To be seen down here, you have to make your own light.' },

  { id: 'grief', info: 'atolla', name: 'Grief',
    family: 'Weight', zone: 'bathy', bodyRegion: 'chest',
    creature: 'a heavy jellyfish', motion: 'a sinking weight', intensity: 0.7,
    text: 'Letting go, and the time it takes.' },

  { id: 'pain', name: 'Pain',
    family: 'Weight', zone: 'bathy', bodyRegion: 'chest',
    creature: 'a jellyfish pulling itself together', motion: 'contraction', intensity: 0.75,
    text: 'The body that cannot forget.' },

  { id: 'shock', info: 'vampire', name: 'Shock',
    family: 'Weight', zone: 'bathy', bodyRegion: 'face_neck',
    creature: 'a school bursting apart', motion: 'one sudden burst', intensity: 0.85,
    text: 'One second, and the body knows first.' },

  { id: 'anxiety', info: 'ctenophore', name: 'Anxiety',
    family: 'Weight', zone: 'bathy', bodyRegion: 'abdomen',
    creature: 'a restless group', motion: 'scattering', intensity: 0.75,
    text: 'Ready to run, even when nothing is chasing.' },

  { id: 'anger', name: 'Anger',
    family: 'Weight', zone: 'bathy', bodyRegion: 'abdomen',
    creature: 'pent-up energy', motion: 'sharp turns', intensity: 0.8,
    text: 'Energy with no way out.' },

  // ── Abyssal plain, letting go ─────────────────────────────────────
  { id: 'awe', info: 'vent', name: 'Awe',
    family: 'Letting go', zone: 'abysso', bodyRegion: 'abdomen',
    creature: 'one large, calm movement', motion: 'a wide pause', intensity: 0.4,
    text: 'Life that never needed the sun.' },

  { id: 'wonder', info: 'dumbo', name: 'Wonder',
    family: 'Letting go', zone: 'abysso', bodyRegion: 'face_neck',
    creature: 'dumbo octopus', motion: 'hovering', intensity: 0.35,
    text: 'When the unknown no longer needs a name.',
    sea: 'Dumbo octopuses have been seen below 7,000 m, deeper than any other octopus.' },

  { id: 'humility', info: 'tubeworm', name: 'Humility',
    family: 'Letting go', zone: 'abysso', bodyRegion: 'abdomen',
    creature: 'a slow current along the bottom', motion: 'the ego, sinking', intensity: 0.3,
    text: 'Growing smaller without disappearing.' },

  { id: 'gratitude', info: 'seacucumber', name: 'Gratitude',
    family: 'Letting go', zone: 'abysso', bodyRegion: 'chest',
    creature: 'deep-sea cucumber', motion: 'touching the ground, gently', intensity: 0.25,
    text: 'For what was given with nothing asked in return.' },

  { id: 'trust', info: 'snailfish', name: 'Trust',
    family: 'Letting go', zone: 'abysso', bodyRegion: 'chest',
    creature: 'a calm group', motion: 'carrying together', intensity: 0.35,
    text: 'Not sinking alone.' },

  // ── Hadal zone, ground ────────────────────────────────────────────
  { id: 'comfort', info: 'amphipod', name: 'Comfort',
    family: 'Ground', zone: 'roots', bodyRegion: 'abdomen',
    creature: 'roots', motion: 'holding', intensity: 0.2,
    text: 'What stays, holds.',
    sea: 'Even in the Challenger Deep, at more than 1,000 bar, there are amphipods and foraminifera.' },
];
