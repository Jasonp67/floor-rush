(function (global) {
  "use strict";

  const SERVICES = [
    {
      name: "LTX Video",
      base: "https://lightricks-ltx-video-distilled.hf.space",
      apiName: "text_to_video",
      data: function (prompt) {
        return [
          prompt,
          "worst quality, inconsistent motion, blurry, jittery, distorted, text, watermark, subtitles, logo, low poly, primitive shapes",
          null,
          null,
          512,
          896,
          "text-to-video",
          8,
          33,
          7,
          true,
          3,
          true,
        ];
      },
    },
    {
      name: "Wan",
      base: "https://upsampler-wan-2-2-5b-video.hf.space",
      apiName: "generate_video",
      data: function (prompt) {
        return [
          null,
          prompt,
          480,
          832,
          "text, watermark, subtitles, blurry, worst quality, deformed, low poly, primitive shapes, still picture",
          5,
          0,
          4,
          7,
          true,
        ];
      },
    },
  ];

  const DB_NAME = "lantern-films";
  const DB_STORE = "clips";
  const pending = new Map();
  const fnIndex = new Map();
  const remoteClips = new Map();

  function filmEnabled() {
    return true;
  }

  function lookPrompt(look) {
    if (look === "cel") {
      return "Cel-shaded 3D animation like a stylized toon short. Clean black outlines, flat color shapes, large simple expressive faces, readable silhouettes, warm practical light, cinematic camera move. Not live action.";
    }
    return "Premium Pixar-style 3D animated film. Stylized characters, expressive eyes, detailed hair and cloth, soft cinematic lighting, shallow depth of field, gentle camera move. Not live action, not a video game screenshot.";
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
    return prompt.slice(0, 1500);
  }

  function cacheKey(story, index, look) {
    const scene = story.scenes[index] || {};
    return ["film-v2", look, story.title || "", index, scene.caption || ""].join("|");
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

  function plainError(text) {
    return String(text || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function friendlyError(text) {
    const message = plainError(text);
    if (/zero ?gpu runs limit|quota/i.test(message)) {
      return "The free animation service is out of turns for now. Try filming again in a little while.";
    }
    if (/no gpu was available|queue timeout/i.test(message)) {
      return "The animation service had no free GPU. Try filming again.";
    }
    if (message) return message;
    return "The animation service could not film this scene.";
  }

  function videoUrl(base, output) {
    const data = output && output.data;
    const first = Array.isArray(data) ? data[0] : data;
    const file = first && (first.video || first);
    if (!file) return "";
    if (typeof file === "string") {
      if (/^https?:/i.test(file)) return file;
      return base + "/gradio_api/file=" + file;
    }
    if (file.url) return file.url;
    if (file.path) return base + "/gradio_api/file=" + file.path;
    return "";
  }

  async function endpointIndex(service) {
    if (fnIndex.has(service.base)) return fnIndex.get(service.base);
    const response = await fetch(service.base + "/config");
    if (!response.ok) throw new Error(service.name + " did not answer.");
    const config = await response.json();
    const match = (config.dependencies || []).find(function (item) {
      return item.api_name === service.apiName;
    });
    if (!match) throw new Error(service.name + " has no video endpoint.");
    fnIndex.set(service.base, match.id);
    return match.id;
  }

  function waitForVideo(service, session, onStatus) {
    return new Promise(function (resolve, reject) {
      const source = new EventSource(service.base + "/gradio_api/queue/data?session_hash=" + session);
      const timer = global.setTimeout(function () {
        source.close();
        reject(new Error(service.name + " took too long to film this scene."));
      }, 180000);
      source.onmessage = function (event) {
        let message = null;
        try {
          message = JSON.parse(event.data);
        } catch (err) {
          return;
        }
        if (!message || !message.msg) return;
        if (message.msg === "estimation" && onStatus) {
          onStatus("Waiting for " + service.name + " to film this scene…");
        }
        if (message.msg === "process_starts" && onStatus) {
          onStatus(service.name + " is filming this scene. This can take a minute.");
        }
        if (message.msg === "log" && message.log && onStatus) {
          onStatus(plainError(message.log));
        }
        if (message.msg === "process_completed") {
          global.clearTimeout(timer);
          source.close();
          if (!message.success) {
            const detail = message.output && (message.output.error || message.title);
            reject(new Error(friendlyError(detail)));
            return;
          }
          const url = videoUrl(service.base, message.output);
          if (!url) reject(new Error(service.name + " finished without a video."));
          else resolve(url);
        }
      };
      source.onerror = function () {
        global.clearTimeout(timer);
        source.close();
        reject(new Error(service.name + " stopped before the scene was filmed."));
      };
    });
  }

  async function generate(service, prompt, onStatus) {
    const index = await endpointIndex(service);
    const session = "lantern-" + Math.random().toString(36).slice(2);
    if (onStatus) onStatus("Sending this scene to " + service.name + "…");
    const response = await fetch(service.base + "/gradio_api/queue/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: service.data(prompt),
        fn_index: index,
        session_hash: session,
      }),
    });
    if (!response.ok) throw new Error(service.name + " rejected the scene.");
    return waitForVideo(service, session, onStatus);
  }

  async function clipFromUrl(url) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("download");
      const blob = await response.blob();
      if (!blob || !blob.size) throw new Error("empty");
      return { blob: blob, url: URL.createObjectURL(blob) };
    } catch (err) {
      return { blob: null, url: url };
    }
  }

  async function renderClip(story, index, look, onStatus) {
    const id = cacheKey(story, index, look);
    const cached = await readClip(id);
    if (cached) return URL.createObjectURL(cached);
    if (remoteClips.has(id)) return remoteClips.get(id);
    const prompt = scenePrompt(story, story.scenes[index], look);
    let lastError = null;
    for (let i = 0; i < SERVICES.length; i += 1) {
      try {
        const remote = await generate(SERVICES[i], prompt, onStatus);
        const clip = await clipFromUrl(remote);
        if (clip.blob) await writeClip(id, clip.blob);
        else remoteClips.set(id, clip.url);
        return clip.url;
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError || new Error("The animation service could not film this scene.");
  }

  function filmScene(story, index, look, onStatus) {
    const id = cacheKey(story, index, look);
    if (pending.has(id)) return pending.get(id);
    const job = renderClip(story, index, look, onStatus).finally(function () {
      pending.delete(id);
    });
    pending.set(id, job);
    return job;
  }

  global.LanternFilm = {
    filmEnabled: filmEnabled,
    filmScene: filmScene,
    scenePrompt: scenePrompt,
  };
})(window);
