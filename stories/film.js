(function (global) {
  "use strict";

  const MODELS = ["pixverse/pixverse-v6", "bytedance/seedance-2.0", "kling-4.0-flash"];
  const DB_NAME = "lantern-films";
  const DB_STORE = "clips";

  function puterReady() {
    return !!(global.puter && global.puter.ai && global.puter.auth);
  }

  function signedIn() {
    try {
      return puterReady() && global.puter.auth.isSignedIn();
    } catch (err) {
      return false;
    }
  }

  function filmEnabled() {
    return puterReady();
  }

  function signIn() {
    if (!puterReady()) {
      return Promise.reject(new Error("The film service did not load. Check the connection and try again."));
    }
    if (signedIn()) return Promise.resolve();
    return global.puter.auth
      .signIn({ attempt_temp_user_creation: true })
      .then(function () {
        if (!signedIn()) throw new Error("Puter sign-in did not finish.");
      })
      .catch(function (err) {
        throw new Error(errorText(err));
      });
  }

  function lookPrompt(look) {
    if (look === "cel") {
      return "Cel-shaded 3D animation, clean ink outlines, flat color shapes, expressive faces, readable silhouettes, cinematic camera move, no live-action footage.";
    }
    return "Premium Pixar-style 3D animated short film. Soft cinematic lighting, expressive eyes, detailed hair and cloth, appealing character design, gentle camera move, shallow depth of field.";
  }

  function scenePrompt(story, scene, look) {
    const who = (story.character && story.character.name) || "the lead character";
    const where = (story.place && story.place.name) || "the story setting";
    const spoken = (scene.lines || [])
      .filter(function (line) {
        return line.speaker && line.speaker !== "narrator";
      })
      .map(function (line) {
        return (line.name || who) + " says: " + line.text;
      })
      .join(" ");
    const prompt = [
      lookPrompt(look),
      "A short scene from an original tale called " + (story.title || "a lantern story") + ".",
      "Character: " + who + ". Place: " + where + ".",
      scene.caption || "",
      spoken,
      "Keep the same character design. No on-screen text, subtitles, logos, or watermarks.",
    ]
      .filter(Boolean)
      .join(" ");
    return prompt.slice(0, 1800);
  }

  function cacheKey(story, index, look) {
    const scene = story.scenes[index] || {};
    return ["puter-v1", look, story.title || "", index, scene.caption || ""].join("|");
  }

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error("no-db"));
        return;
      }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = function () {
        request.result.createObjectStore(DB_STORE);
      };
      request.onsuccess = function () {
        resolve(request.result);
      };
      request.onerror = function () {
        reject(request.error || new Error("db"));
      };
    });
  }

  function readClip(key) {
    return openDb()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(DB_STORE, "readonly");
          const request = tx.objectStore(DB_STORE).get(key);
          request.onsuccess = function () {
            resolve(request.result || null);
          };
          request.onerror = function () {
            reject(request.error);
          };
        });
      })
      .catch(function () {
        return null;
      });
  }

  function writeClip(key, blob) {
    return openDb()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(DB_STORE, "readwrite");
          tx.objectStore(DB_STORE).put(blob, key);
          tx.oncomplete = function () {
            resolve();
          };
          tx.onerror = function () {
            reject(tx.error);
          };
        });
      })
      .catch(function () {
        return null;
      });
  }

  function errorText(err) {
    const code = err && (err.code || (err.error && err.error.code));
    const message = err && (err.message || err.msg || (err.error && err.error.message));
    if (code === "insufficient_funds") return "This Puter account is out of credits for another filmed scene.";
    if (
      code === "auth_canceled" ||
      code === "auth_window_closed" ||
      /authentication window was closed|authentication canceled/i.test(String(message || ""))
    ) {
      return "Puter sign-in was closed before the scene could be filmed.";
    }
    if (code === "popup_blocked") return "The browser blocked the Puter sign-in window. Allow popups and try again.";
    if (code === "moderation_flagged" || (err && err.errorCode === "moderation_flagged")) {
      return "The film service refused this scene. Change the prompt and try again.";
    }
    if (typeof message === "string" && message) return message;
    return "The film service could not make this scene.";
  }

  function modelMissing(err) {
    const message = String((err && (err.message || err.msg)) || "");
    return /model not found/i.test(message);
  }

  async function generate(prompt, model) {
    const options = {
      model: model,
      seconds: 8,
      size: "1280x720",
      generate_audio: false,
      negative_prompt: "text, subtitles, watermark, logo, extra fingers, deformed hands, blurry, low poly, primitive shapes",
    };
    try {
      return await global.puter.ai.txt2vid(prompt, options);
    } catch (err) {
      const message = String((err && (err.message || err.msg)) || "");
      if (!/seconds|duration|size|generate_audio|negative_prompt|bad_request/i.test(message) && err && err.code !== "bad_request") {
        throw err;
      }
      return global.puter.ai.txt2vid(prompt, { model: model });
    }
  }

  async function clipUrl(video) {
    const src = (video && video.src) || String(video || "");
    if (!src) throw new Error("The film service finished without a video.");
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("download");
      const blob = await response.blob();
      if (!blob || !blob.size) throw new Error("empty");
      return { blob: blob, url: URL.createObjectURL(blob), cached: true };
    } catch (err) {
      return { blob: null, url: src, cached: false };
    }
  }

  async function filmScene(story, index, look) {
    if (!puterReady()) throw new Error("The film service did not load. Check the connection and try again.");
    if (!signedIn()) throw new Error("Continue with Puter to film this story.");
    const id = cacheKey(story, index, look);
    const cached = await readClip(id);
    if (cached) return URL.createObjectURL(cached);

    const scene = story.scenes[index];
    const prompt = scenePrompt(story, scene, look);
    let lastError = null;
    for (let i = 0; i < MODELS.length; i += 1) {
      try {
        const video = await generate(prompt, MODELS[i]);
        const clip = await clipUrl(video);
        if (clip.blob) await writeClip(id, clip.blob);
        return clip.url;
      } catch (err) {
        lastError = err;
        if (!modelMissing(err)) break;
      }
    }
    const error = new Error(errorText(lastError));
    error.code = lastError && lastError.code;
    throw error;
  }

  global.LanternFilm = {
    filmEnabled: filmEnabled,
    signedIn: signedIn,
    signIn: signIn,
    filmScene: filmScene,
    scenePrompt: scenePrompt,
  };
})(window);
