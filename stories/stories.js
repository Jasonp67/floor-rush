(function (global) {
  "use strict";

  const FINISHED = [
    {
      id: "kite",
      title: "The Kite That Remembered",
      blurb: "A red kite slips its string in a storm, and finds the hill again by morning.",
      swatch: "linear-gradient(160deg, #f0b15a, #c4533a 55%, #3d6d8c)",
      character: { kind: "child", name: "Mira" },
      place: { setting: "hill-day", night: "hill-dusk", name: "the high hill" },
      scenes: [
        {
          setting: "hill-dusk",
          caption:
            "On the high hill above the town, Mira held a red kite and waited for the wind to notice her.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "On the high hill above the town, Mira held a red kite and waited for the wind to notice her.",
            },
            { speaker: "child", name: "Mira", text: "Please, wind. Just once. Notice me." },
          ],
          cast: [
            { kind: "child", x: 34, y: 78, motion: "bob" },
            { kind: "kite", x: 62, y: 42, motion: "fly" },
          ],
        },
        {
          setting: "hill-day",
          caption:
            "The kite climbed until the town looked like a handful of buttons. Mira laughed, and the string hummed.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "The kite climbed until the town looked like a handful of buttons. Mira laughed, and the string hummed.",
            },
            { speaker: "child", name: "Mira", text: "Look how high we are. The town is tiny!" },
          ],
          cast: [
            { kind: "child", x: 30, y: 80, motion: "bob" },
            { kind: "kite", x: 68, y: 28, motion: "fly" },
          ],
        },
        {
          setting: "hill-storm",
          caption:
            "Clouds stacked up like dark books. The wind yanked. The string slipped from her hand.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "Clouds stacked up like dark books. The wind yanked. The string slipped from her hand.",
            },
            { speaker: "child", name: "Mira", text: "Wait. Don't go. Come back!" },
          ],
          cast: [
            { kind: "child", x: 32, y: 80, motion: "bob" },
            { kind: "kite", x: 74, y: 24, motion: "drift" },
          ],
        },
        {
          setting: "sea-storm",
          caption:
            "Far over the water, the kite tumbled. It remembered the warm pull of the string, and it turned toward home.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "Far over the water, the kite tumbled. It remembered the warm pull of the string, and it turned toward home.",
            },
            { speaker: "kite", name: "The kite", text: "Home. The hill. The warm pull of the string." },
          ],
          cast: [{ kind: "kite", x: 58, y: 36, motion: "drift" }],
        },
        {
          setting: "hill-morning",
          caption:
            "At sunrise the red kite drifted back over the hill and settled in the grass beside Mira's shoes.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "At sunrise the red kite drifted back over the hill and settled in the grass beside Mira's shoes.",
            },
            { speaker: "child", name: "Mira", text: "You came back. I knew you remembered." },
          ],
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
      character: { kind: "robot", name: "Pip" },
      place: { setting: "moon", night: "moon-night", name: "the quiet moon" },
      scenes: [
        {
          setting: "moon",
          caption:
            "On a quiet moon, a small robot named Pip found one seed in a crack of silver dust.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "On a quiet moon, a small robot named Pip found one seed in a crack of silver dust.",
            },
            { speaker: "robot", name: "Pip", text: "A seed. Here, of all places. I will keep it." },
          ],
          cast: [{ kind: "robot", x: 42, y: 78, motion: "bob" }],
        },
        {
          setting: "moon",
          caption:
            "Pip watered it with a cup of melted frost, once at dusk and once before the long night.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "Pip watered it with a cup of melted frost, once at dusk and once before the long night.",
            },
            { speaker: "robot", name: "Pip", text: "A little frost now. A little more before the dark." },
          ],
          cast: [
            { kind: "robot", x: 38, y: 78, motion: "bob" },
            { kind: "sprout", x: 58, y: 80, motion: "glow" },
          ],
        },
        {
          setting: "moon-night",
          caption:
            "The night lasted many sleeps. Pip sat beside the seed and kept the frost from covering it.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "The night lasted many sleeps. Pip sat beside the seed and kept the frost from covering it.",
            },
            { speaker: "robot", name: "Pip", text: "Sleep if you need to. I will stay." },
          ],
          cast: [
            { kind: "robot", x: 36, y: 80, motion: "rest" },
            { kind: "sprout", x: 56, y: 82, motion: "glow" },
          ],
        },
        {
          setting: "moon-night",
          caption:
            "A thin green stem rose, then branches, then tiny lights that blinked like patient eyes.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "A thin green stem rose, then branches, then tiny lights that blinked like patient eyes.",
            },
            { speaker: "robot", name: "Pip", text: "You grew. You really grew." },
          ],
          cast: [
            { kind: "robot", x: 30, y: 80, motion: "bob" },
            { kind: "tree", x: 62, y: 78, motion: "glow" },
          ],
        },
        {
          setting: "moon-garden",
          caption:
            "Other machines came across the dust and sat under the tree. The moon was no longer quiet, and that was better.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "Other machines came across the dust and sat under the tree. The moon was no longer quiet, and that was better.",
            },
            { speaker: "robot", name: "Pip", text: "Sit with us. There is room under the lights." },
            { speaker: "robot", name: "Another robot", text: "The moon sounds kinder now." },
          ],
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
      character: { kind: "keeper", name: "the keeper" },
      place: { setting: "sea-storm", night: "harbor-night", name: "the wide sea" },
      scenes: [
        {
          setting: "harbor-night",
          caption:
            "Keeper Alden climbed the harbor stair each night and lit the lantern, even when the oil was low.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "Keeper Alden climbed the harbor stair each night and lit the lantern, even when the oil was low.",
            },
            { speaker: "keeper", name: "Alden", text: "One more night. The harbor still needs this light." },
          ],
          cast: [
            { kind: "keeper", x: 28, y: 74, motion: "bob" },
            { kind: "lantern", x: 70, y: 58, motion: "glow" },
          ],
        },
        {
          setting: "sea-storm",
          caption:
            "One storm, a small boat lost the shore. Its people watched the black water and hoped for a light.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "One storm, a small boat lost the shore. Its people watched the black water and hoped for a light.",
            },
            { speaker: "sailor", name: "Sailor", text: "I cannot see the shore. Is there any light at all?" },
          ],
          cast: [{ kind: "boat", x: 54, y: 70, motion: "drift" }],
        },
        {
          setting: "harbor-night",
          caption:
            "The lantern flame shrank. Alden cupped it with both hands and would not let the wind take it.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "The lantern flame shrank. Alden cupped it with both hands and would not let the wind take it.",
            },
            { speaker: "keeper", name: "Alden", text: "Stay lit. Someone out there is looking for you." },
          ],
          cast: [
            { kind: "keeper", x: 46, y: 76, motion: "bob" },
            { kind: "lantern", x: 68, y: 56, motion: "flicker" },
          ],
        },
        {
          setting: "harbor-night",
          caption:
            "The boat reached the steps. A sailor struck their last match and gave the flame back to the lantern.",
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "The boat reached the steps. A sailor struck their last match and gave the flame back to the lantern.",
            },
            { speaker: "sailor", name: "Sailor", text: "Your light found us. Take this match. Keep it burning." },
            { speaker: "keeper", name: "Alden", text: "Then we will keep it together." },
          ],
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
          lines: [
            {
              speaker: "narrator",
              name: "Narrator",
              text: "By dawn the harbor was gold. The boat was tied fast, and the lantern still burned, smaller, but enough.",
            },
            { speaker: "keeper", name: "Alden", text: "Smaller, but enough. We made it to morning." },
          ],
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

  function hasWord(text, key) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const plural = /(?:s|x|z|ch|sh)$/i.test(key) ? "(?:es)?" : "s?";
    const stem = /y$/i.test(key) ? escaped.slice(0, -1) + "(?:y|ies)" : escaped + plural;
    return new RegExp("(^|[^a-z])" + stem + "([^a-z]|$)", "i").test(text);
  }

  function findMatch(list, text) {
    return list.find((item) => item.keys.some((key) => hasWord(text, key))) || null;
  }

  function titleFromIdea(idea) {
    const clipped = idea.replace(/[.?!]+$/, "");
    if (clipped.length <= 42) return clipped.charAt(0).toUpperCase() + clipped.slice(1);
    return clipped.slice(0, 39).trim() + "…";
  }

  function spokenName(character) {
    return character.name.replace(/^the /, "").replace(/^a /, "").replace(/^an /, "");
  }

  function weaveStory(rawIdea, options) {
    const idea = cleanIdea(rawIdea);
    if (!idea) return null;
    const opts = options || {};

    const character = opts.character ||
      findMatch(CHARACTERS, idea) || {
        kind: "child",
        name: "a young traveler",
      };
    const place = opts.place ||
      findMatch(PLACES, idea) || {
        setting: "meadow",
        night: "meadow-night",
        name: "the open meadow",
      };
    const friendKind = character.kind === "bird" ? "child" : "bird";
    const friendName = friendKind === "child" ? "a child" : "a bird";
    const hero = spokenName(character);
    const subject = idea.charAt(0).toLowerCase() + idea.slice(1);
    const wantsPiano = ["piano", "music", "song", "sing", "singing"].some((key) => hasWord(idea, key));
    const piano = wantsPiano ? [{ kind: "piano", x: 68, y: 80, motion: "rest" }] : [];
    const title = opts.title || titleFromIdea(idea);

    const open = opts.character
      ? character.name.charAt(0).toUpperCase() +
        character.name.slice(1) +
        " lived beside " +
        place.name +
        " and carried that wish into the morning."
      : "This tale begins with " +
        subject +
        ". " +
        character.name.charAt(0).toUpperCase() +
        character.name.slice(1) +
        " lived beside " +
        place.name +
        " and carried that wish into the morning.";
    const stumble =
      "The first try went crooked. What " +
      character.name +
      " wanted stayed just out of reach, and the day grew long.";
    const night =
      "Night came on. " +
      character.name.charAt(0).toUpperCase() +
      character.name.slice(1) +
      " kept practicing anyway, quietly, where no one was keeping score.";
    const help = "A friend noticed. Together they found a smaller way to begin, and the wish no longer felt so far.";
    const close =
      "By the next light, " +
      character.name +
      " could do the thing they had hoped for, not perfectly, but truly. " +
      place.name.charAt(0).toUpperCase() +
      place.name.slice(1) +
      " seemed to listen.";

    return {
      id: "woven-" + Date.now(),
      title: title,
      blurb: "A short staged from your idea.",
      woven: true,
      idea: idea,
      character: character,
      place: place,
      swatch: "linear-gradient(160deg, #e2a14a, #1f6f78)",
      scenes: [
        {
          setting: place.setting,
          caption: open,
          lines: [
            { speaker: "narrator", name: "Narrator", text: open },
            { speaker: character.kind, name: hero, text: "I want this. I am going to try." },
          ],
          cast: [{ kind: character.kind, x: 36, y: 82, motion: "bob" }].concat(piano),
        },
        {
          setting: place.setting,
          caption: stumble,
          lines: [
            { speaker: "narrator", name: "Narrator", text: stumble },
            { speaker: character.kind, name: hero, text: "That went crooked. I will not stop yet." },
          ],
          cast: [{ kind: character.kind, x: 58, y: 84, motion: "bob" }].concat(
            wantsPiano ? [{ kind: "piano", x: 32, y: 80, motion: "rest" }] : []
          ),
        },
        {
          setting: place.night,
          caption: night,
          lines: [
            { speaker: "narrator", name: "Narrator", text: night },
            { speaker: character.kind, name: hero, text: "Quietly, then. One more try before morning." },
          ],
          cast: [{ kind: character.kind, x: 46, y: 84, motion: "rest" }].concat(
            wantsPiano ? [{ kind: "piano", x: 68, y: 80, motion: "glow" }] : []
          ),
        },
        {
          setting: place.night,
          caption: help,
          lines: [
            { speaker: "narrator", name: "Narrator", text: help },
            { speaker: friendKind, name: friendName, text: "Start smaller. I will stay with you." },
            { speaker: character.kind, name: hero, text: "Then show me the first small step." },
          ],
          cast: [
            { kind: character.kind, x: 34, y: 84, motion: "bob" },
            { kind: friendKind, x: 58, y: 70, motion: "fly" },
          ].concat(wantsPiano ? [{ kind: "piano", x: 74, y: 80, motion: "rest" }] : []),
        },
        {
          setting: place.setting,
          caption: close,
          lines: [
            { speaker: "narrator", name: "Narrator", text: close },
            { speaker: character.kind, name: hero, text: "I did it. Not perfectly, but I did it." },
          ],
          cast: [
            { kind: character.kind, x: 40, y: 82, motion: "bob" },
            { kind: friendKind, x: 62, y: 68, motion: "fly" },
          ].concat(piano),
        },
      ],
    };
  }

  function changeStory(rawPrompt, current) {
    const prompt = cleanIdea(rawPrompt);
    if (!prompt) return null;
    const wantsChange = /^(change|make|turn|rewrite|switch|replace|now)\b/i.test(prompt);
    if (!wantsChange || !current) return weaveStory(prompt);

    const baseIdea = current.idea || current.title || "";
    const character = findMatch(CHARACTERS, prompt) || current.character || findMatch(CHARACTERS, baseIdea);
    const place = findMatch(PLACES, prompt) || current.place || findMatch(PLACES, baseIdea);
    const who = (character && character.name) || "a young traveler";
    const where = (place && place.name) || "the open meadow";
    const pianoCue = ["piano", "music", "song", "sing", "singing"].some(function (key) {
      return hasWord(prompt, key) || hasWord(baseIdea, key);
    });
    const rewritten = who + " beside " + where + (pianoCue ? " with a piano" : "");
    return weaveStory(rewritten, {
      character: character,
      place: place,
      title: titleFromIdea(rewritten),
    });
  }

  global.LanternStories = {
    finished: FINISHED,
    cleanIdea,
    weaveStory,
    changeStory,
  };
})(window);
