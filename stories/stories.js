(function (global) {
  "use strict";

  const FINISHED = [
    {
      id: "kite",
      title: "The Kite That Remembered",
      blurb: "A red kite slips its string in a storm, and finds the hill again by morning.",
      swatch: "linear-gradient(160deg, #f0b15a, #c4533a 55%, #3d6d8c)",
      scenes: [
        {
          setting: "hill-dusk",
          caption:
            "On the high hill above the town, Mira held a red kite and waited for the wind to notice her.",
          cast: [
            { kind: "child", x: 34, y: 78, motion: "bob" },
            { kind: "kite", x: 62, y: 42, motion: "fly" },
          ],
        },
        {
          setting: "hill-day",
          caption:
            "The kite climbed until the town looked like a handful of buttons. Mira laughed, and the string hummed.",
          cast: [
            { kind: "child", x: 30, y: 80, motion: "bob" },
            { kind: "kite", x: 68, y: 28, motion: "fly" },
          ],
        },
        {
          setting: "hill-storm",
          caption:
            "Clouds stacked up like dark books. The wind yanked. The string slipped from her hand.",
          cast: [
            { kind: "child", x: 32, y: 80, motion: "bob" },
            { kind: "kite", x: 74, y: 24, motion: "drift" },
          ],
        },
        {
          setting: "sea-storm",
          caption:
            "Far over the water, the kite tumbled. It remembered the warm pull of the string, and it turned toward home.",
          cast: [{ kind: "kite", x: 58, y: 36, motion: "drift" }],
        },
        {
          setting: "hill-morning",
          caption:
            "At sunrise the red kite drifted back over the hill and settled in the grass beside Mira's shoes.",
          cast: [
            { kind: "child", x: 36, y: 78, motion: "bob" },
            { kind: "kite", x: 58, y: 62, motion: "rest" },
          ],
        },
      ],
    },
    {
      id: "moon",
      title: "Pip's Moon Garden",
      blurb: "A small robot keeps one seed alive through the long lunar night.",
      swatch: "linear-gradient(160deg, #d9e4ef, #7d8ea3 50%, #1c2430)",
      scenes: [
        {
          setting: "moon",
          caption:
            "On a quiet moon, a small robot named Pip found one seed in a crack of silver dust.",
          cast: [{ kind: "robot", x: 42, y: 78, motion: "bob" }],
        },
        {
          setting: "moon",
          caption:
            "Pip watered it with a cup of melted frost, once at dusk and once before the long night.",
          cast: [
            { kind: "robot", x: 38, y: 78, motion: "bob" },
            { kind: "sprout", x: 58, y: 80, motion: "glow" },
          ],
        },
        {
          setting: "moon-night",
          caption:
            "The night lasted many sleeps. Pip sat beside the seed and kept the frost from covering it.",
          cast: [
            { kind: "robot", x: 36, y: 80, motion: "rest" },
            { kind: "sprout", x: 56, y: 82, motion: "glow" },
          ],
        },
        {
          setting: "moon-night",
          caption:
            "A thin green stem rose, then branches, then tiny lights that blinked like patient eyes.",
          cast: [
            { kind: "robot", x: 30, y: 80, motion: "bob" },
            { kind: "tree", x: 62, y: 78, motion: "glow" },
          ],
        },
        {
          setting: "moon-garden",
          caption:
            "Other machines came across the dust and sat under the tree. The moon was no longer quiet, and that was better.",
          cast: [
            { kind: "tree", x: 50, y: 76, motion: "glow" },
            { kind: "robot", x: 28, y: 82, motion: "bob" },
            { kind: "robot", x: 72, y: 82, motion: "bob" },
          ],
        },
      ],
    },
    {
      id: "harbor",
      title: "The Harbor Lantern",
      blurb: "A keeper holds a failing light until a lost boat can share its last match.",
      swatch: "linear-gradient(160deg, #1b3148, #c9843a 62%, #f0d7a2)",
      scenes: [
        {
          setting: "harbor-night",
          caption:
            "Keeper Alden climbed the harbor stair each night and lit the lantern, even when the oil was low.",
          cast: [
            { kind: "keeper", x: 28, y: 74, motion: "bob" },
            { kind: "lantern", x: 70, y: 58, motion: "glow" },
          ],
        },
        {
          setting: "sea-storm",
          caption:
            "One storm, a small boat lost the shore. Its people watched the black water and hoped for a light.",
          cast: [{ kind: "boat", x: 54, y: 70, motion: "drift" }],
        },
        {
          setting: "harbor-night",
          caption:
            "The lantern flame shrank. Alden cupped it with both hands and would not let the wind take it.",
          cast: [
            { kind: "keeper", x: 46, y: 76, motion: "bob" },
            { kind: "lantern", x: 68, y: 56, motion: "flicker" },
          ],
        },
        {
          setting: "harbor-night",
          caption:
            "The boat reached the steps. A sailor struck their last match and gave the flame back to the lantern.",
          cast: [
            { kind: "boat", x: 30, y: 78, motion: "rest" },
            { kind: "keeper", x: 58, y: 74, motion: "bob" },
            { kind: "lantern", x: 76, y: 54, motion: "glow" },
          ],
        },
        {
          setting: "harbor-dawn",
          caption:
            "By dawn the harbor was gold. The boat was tied fast, and the lantern still burned, smaller, but enough.",
          cast: [
            { kind: "boat", x: 32, y: 76, motion: "rest" },
            { kind: "lantern", x: 72, y: 52, motion: "glow" },
          ],
        },
      ],
    },
  ];

  const CHARACTERS = [
    { keys: ["fox"], kind: "fox", name: "the fox" },
    { keys: ["cat", "kitten"], kind: "cat", name: "the cat" },
    { keys: ["rabbit", "bunny"], kind: "rabbit", name: "the rabbit" },
    { keys: ["bird", "owl", "robin"], kind: "bird", name: "the bird" },
    { keys: ["robot", "machine"], kind: "robot", name: "the robot" },
    { keys: ["whale"], kind: "whale", name: "the whale" },
    { keys: ["boat", "sailor", "ship"], kind: "boat", name: "the boat" },
    { keys: ["kite"], kind: "kite", name: "the kite" },
    { keys: ["keeper", "lantern"], kind: "keeper", name: "the keeper" },
    { keys: ["girl", "mira"], kind: "child", name: "the girl" },
    { keys: ["boy"], kind: "child", name: "the boy" },
    { keys: ["child", "kid"], kind: "child", name: "the child" },
  ];

  const PLACES = [
    { keys: ["moon", "space", "star"], setting: "moon", night: "moon-night", name: "the quiet moon" },
    { keys: ["sea", "ocean", "harbor", "boat"], setting: "sea-storm", night: "harbor-night", name: "the wide sea" },
    { keys: ["forest", "wood", "tree"], setting: "forest", night: "forest-night", name: "the deep forest" },
    { keys: ["hill", "mountain", "wind"], setting: "hill-day", night: "hill-dusk", name: "the high hill" },
    { keys: ["garden", "flower", "seed"], setting: "meadow", night: "meadow-night", name: "the small garden" },
    { keys: ["town", "city", "street", "piano", "music", "school"], setting: "town", night: "town-night", name: "the lamplit town" },
  ];

  function cleanIdea(raw) {
    return String(raw || "")
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);
  }

  function findMatch(list, text) {
    const lower = text.toLowerCase();
    return list.find((item) => item.keys.some((key) => lower.includes(key))) || null;
  }

  function titleFromIdea(idea) {
    const clipped = idea.replace(/[.?!]+$/, "");
    if (clipped.length <= 42) return clipped.charAt(0).toUpperCase() + clipped.slice(1);
    return clipped.slice(0, 39).trim() + "…";
  }

  function weaveStory(rawIdea) {
    const idea = cleanIdea(rawIdea);
    if (!idea) return null;

    const character = findMatch(CHARACTERS, idea) || {
      kind: "child",
      name: "a young traveler",
    };
    const place = findMatch(PLACES, idea) || {
      setting: "meadow",
      night: "meadow-night",
      name: "the open meadow",
    };
    const friendKind = character.kind === "bird" ? "child" : "bird";
    const subject = idea.charAt(0).toLowerCase() + idea.slice(1);
    const wantsPiano = /piano|music|song|sing/.test(idea.toLowerCase());
    const piano = wantsPiano ? [{ kind: "piano", x: 68, y: 80, motion: "rest" }] : [];

    return {
      id: "woven-" + Date.now(),
      title: titleFromIdea(idea),
      blurb: "A short staged from your idea.",
      woven: true,
      idea,
      swatch: "linear-gradient(160deg, #e2a14a, #1f6f78)",
      scenes: [
        {
          setting: place.setting,
          caption:
            "This tale begins with " +
            subject +
            ". " +
            character.name.charAt(0).toUpperCase() +
            character.name.slice(1) +
            " lived beside " +
            place.name +
            " and carried that wish into the morning.",
          cast: [{ kind: character.kind, x: 36, y: 82, motion: "bob" }].concat(piano),
        },
        {
          setting: place.setting,
          caption:
            "The first try went crooked. What " +
            character.name +
            " wanted stayed just out of reach, and the day grew long.",
          cast: [{ kind: character.kind, x: 58, y: 84, motion: "bob" }].concat(
            wantsPiano ? [{ kind: "piano", x: 32, y: 80, motion: "rest" }] : []
          ),
        },
        {
          setting: place.night,
          caption:
            "Night came on. " +
            character.name.charAt(0).toUpperCase() +
            character.name.slice(1) +
            " kept practicing anyway, quietly, where no one was keeping score.",
          cast: [{ kind: character.kind, x: 46, y: 84, motion: "rest" }].concat(
            wantsPiano ? [{ kind: "piano", x: 68, y: 80, motion: "glow" }] : []
          ),
        },
        {
          setting: place.night,
          caption:
            "A friend noticed. Together they found a smaller way to begin, and the wish no longer felt so far.",
          cast: [
            { kind: character.kind, x: 34, y: 84, motion: "bob" },
            { kind: friendKind, x: 58, y: 70, motion: "fly" },
          ].concat(wantsPiano ? [{ kind: "piano", x: 74, y: 80, motion: "rest" }] : []),
        },
        {
          setting: place.setting,
          caption:
            "By the next light, " +
            character.name +
            " could do the thing they had hoped for, not perfectly, but truly. " +
            place.name.charAt(0).toUpperCase() +
            place.name.slice(1) +
            " seemed to listen.",
          cast: [
            { kind: character.kind, x: 40, y: 82, motion: "bob" },
            { kind: friendKind, x: 62, y: 68, motion: "fly" },
          ].concat(piano),
        },
      ],
    };
  }

  global.LanternStories = {
    finished: FINISHED,
    cleanIdea,
    weaveStory,
  };
})(window);
