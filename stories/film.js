(function (global) {
  "use strict";

  const MODEL = "fal-ai/pixverse/v6/text-to-video";
  const QUEUE = "https://queue.fal.run/" + MODEL;
  const KEY_STORE = "lantern-fal-key";
  const FILM_STORE = "lantern-film-on";
  const DB_NAME = "lantern-films";
  const DB_STORE = "clips";

  function readKey() {
    try {
      return localStorage.getItem(KEY_STORE) || "";
    } catch (err) {
      return "";
    }
  }

  function writeKey(value) {
    const key = String(value || "").trim();
    try {
      if (key) localStorage.setItem(KEY_STORE, key);
      else localStorage.removeItem(KEY_STORE);
    } catch (err) {
      /* storage may be blocked */
    }
    return key;
  }

  function filmEnabled() {
    try {
      return localStorage.getItem(FILM_STORE) === "1" && !!readKey();
    } catch (err) {
      return false;
    }
  }

  function setFilmEnabled(on) {
    try {
      localStorage.setItem(FILM_STORE, on ? "1" : "0");
    } catch (err) {
      /* storage may be blocked */
    }
  }

  function styleName(look) {
    return look === "cel" ? "comic" : "3d_animation";
  }

  function lookPrompt(look) {
    if (look === "cel") {
      return "Cel-shaded 3D comic animation, bold black outlines, flat colors, expressive faces, cinematic camera moves, warm practical light.";
    }
    return "Cinematic stylized 3D animated short, soft film lighting, expressive cartoon characters, detailed faces, shallow depth of field, gentle camera move.";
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
    return [look, story.title || "", index, scene.caption || ""].join("|");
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

  function authHeaders(key) {
    return {
      Authorization: "Key " + key,
      "Content-Type": "application/json",
    };
  }

  function readError(response, body) {
    if (response.status === 401 || response.status === 403) {
      return "fal.ai rejected that key. Check the key and try again.";
    }
    const detail = body && (body.detail || body.error || body.message);
    if (typeof detail === "string" && detail) return detail;
    return "PixVerse could not film this scene.";
  }

  async function requestJson(url, options) {
    const response = await fetch(url, options);
    let body = null;
    try {
      body = await response.json();
    } catch (err) {
      body = null;
    }
    if (!response.ok) {
      const error = new Error(readError(response, body));
      error.status = response.status;
      throw error;
    }
    return body;
  }

  async function waitForResult(job, key, signal) {
    const statusUrl = job.status_url || QUEUE + "/requests/" + job.request_id + "/status";
    const resultUrl = job.response_url || QUEUE + "/requests/" + job.request_id;
    const started = Date.now();
    while (Date.now() - started < 180000) {
      if (signal && signal.aborted) throw new Error("Film cancelled.");
      const status = await requestJson(statusUrl, {
        headers: authHeaders(key),
        signal: signal,
      });
      if (status.status === "COMPLETED") {
        return requestJson(resultUrl, { headers: authHeaders(key), signal: signal });
      }
      if (status.status === "FAILED" || status.status === "CANCELLED") {
        throw new Error("PixVerse could not film this scene.");
      }
      await new Promise(function (resolve) {
        setTimeout(resolve, 2000);
      });
    }
    throw new Error("PixVerse took too long to film this scene.");
  }

  async function filmScene(story, index, look, signal) {
    const key = readKey();
    if (!key) throw new Error("Add a fal.ai key to film this story.");
    const id = cacheKey(story, index, look);
    const cached = await readClip(id);
    if (cached) return URL.createObjectURL(cached);

    const scene = story.scenes[index];
    const job = await requestJson(QUEUE, {
      method: "POST",
      headers: authHeaders(key),
      signal: signal,
      body: JSON.stringify({
        prompt: scenePrompt(story, scene, look),
        aspect_ratio: "16:9",
        resolution: "720p",
        duration: 8,
        style: styleName(look),
        generate_audio_switch: false,
        generate_multi_clip_switch: true,
        negative_prompt: "text, subtitles, watermark, logo, extra fingers, deformed hands, blurry",
      }),
    });
    const result = job.video ? job : await waitForResult(job, key, signal);
    const url = result && result.video && result.video.url;
    if (!url) throw new Error("PixVerse finished without a video.");
    const file = await fetch(url, { signal: signal });
    if (!file.ok) throw new Error("The filmed scene could not be downloaded.");
    const blob = await file.blob();
    await writeClip(id, blob);
    return URL.createObjectURL(blob);
  }

  global.LanternFilm = {
    readKey: readKey,
    writeKey: writeKey,
    filmEnabled: filmEnabled,
    setFilmEnabled: setFilmEnabled,
    filmScene: filmScene,
    scenePrompt: scenePrompt,
  };
})(window);
