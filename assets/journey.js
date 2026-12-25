/* 「季節を取り戻す旅」のアニメーションとサウンド。site.js（ストアのリンク・トレイラー・拡大表示）とは分けてあり、
   このファイルが動かなくてもページは色のついた画像とテキストで読める。
   スプライトと音声のデータは assets/journey-data.js（tools/build-assets.py が作る）から読む。 */
(() => {
  "use strict";

  const root = document.documentElement;
  const data = window.TAMERS_JOURNEY_DATA || null;
  const motion = root.classList.contains("has-motion");
  // journey-ok: スクロール連動のシーンを使える環境。journey: いま使っている（画面の高さが足りるあいだだけ付く）。
  const journey = root.classList.contains("journey-ok");
  const journeyActive = () => root.classList.contains("journey");
  const assetBase = new URL(".", document.currentScript.src);
  const monsters = new Map((data ? data.monsters : []).map((monster) => [monster.id, monster]));

  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const smooth = (from, to, value) => {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const make = (tag, className) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    return element;
  };

  // object-fit: cover で切り抜かれた画像の中の点（0〜1）が、host の中のどこ（px）に表示されているか。
  const pointInCover = (image, nx, ny, host) => {
    const box = image.getBoundingClientRect();
    const naturalWidth = image.naturalWidth;
    const naturalHeight = image.naturalHeight;
    if (!naturalWidth || !box.width) return null;
    const scale = Math.max(box.width / naturalWidth, box.height / naturalHeight);
    const [px, py] = getComputedStyle(image).objectPosition.split(" ").map((part) => parseFloat(part) / 100);
    const hostBox = host.getBoundingClientRect();
    return {
      x: box.left + (box.width - naturalWidth * scale) * px + nx * naturalWidth * scale - hostBox.left,
      y: box.top + (box.height - naturalHeight * scale) * py + ny * naturalHeight * scale - hostBox.top,
    };
  };

  /* ---------- サウンド。押すまで何も読み込まない ---------- */
  const sound = (() => {
    const button = document.querySelector("[data-sound]");
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const api = { on: false, play() {} };
    if (!button || !AudioContextClass || !data || !data.audio) return api;

    const MASTER_FADE = 0.5;
    const RESUME_TIMEOUT = 4000; // ブラウザが再生を止めているときに待ち続けない
    const LOAD_TIMEOUT = 40000;
    const BGM_LEVEL = 0.5;
    const BGM_DUCKED = 0.12;
    const SFX_LEVEL = 0.9;
    let context = null;
    let master = null;
    let bgmGain = null;
    let sfxGain = null;
    let bgmNode = null;
    let buffers = null;
    let busy = false;
    const holds = new Set(); // 再生中の動画（トレイラー）。再生中は BGM を止める。

    const status = document.querySelector("[data-sound-status]");
    const ERROR_SHOWN_FOR = 5000;
    const setState = () => button.setAttribute("aria-pressed", String(api.on));
    const showError = () => {
      if (!status) return;
      status.textContent = status.dataset.error;
      status.hidden = false;
      window.setTimeout(() => { status.hidden = true; }, ERROR_SHOWN_FOR);
    };
    const within = (promise, ms) => Promise.race([
      promise,
      new Promise((_, reject) => { window.setTimeout(() => reject(new Error("timeout")), ms); }),
    ]);
    const load = async (file) => {
      const response = await fetch(new URL(`audio/${file}`, assetBase));
      if (!response.ok) throw new Error(`audio ${response.status}`);
      const bytes = await response.arrayBuffer();
      return new Promise((resolve, reject) => context.decodeAudioData(bytes, resolve, reject));
    };
    const loadAll = async () => {
      const names = Object.keys(data.audio.sfx);
      const [bgm, ...effects] = await Promise.all([load(data.audio.bgm.file), ...names.map((name) => load(data.audio.sfx[name]))]);
      buffers = { bgm };
      names.forEach((name, index) => { buffers[name] = effects[index]; });
    };
    const applyMaster = () => {
      if (!context) return;
      const level = api.on && holds.size === 0 ? 1 : 0;
      master.gain.setTargetAtTime(level, context.currentTime, MASTER_FADE / 3);
    };
    const startBgm = () => {
      if (bgmNode) bgmNode.stop();
      bgmNode = context.createBufferSource();
      bgmNode.buffer = buffers.bgm;
      bgmNode.loop = true;
      bgmNode.loopStart = data.audio.bgm.loopStart;
      bgmNode.loopEnd = data.audio.bgm.loopEnd;
      bgmNode.connect(bgmGain);
      bgmNode.start();
    };
    const turnOn = async () => {
      // ユーザーの操作の中で作って resume する（そうしないと iPhone で鳴らない）。
      if (!context) {
        context = new AudioContextClass();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
        bgmGain = context.createGain();
        bgmGain.gain.value = BGM_LEVEL;
        bgmGain.connect(master);
        sfxGain = context.createGain();
        sfxGain.gain.value = SFX_LEVEL;
        sfxGain.connect(master);
      }
      const resumed = context.resume();
      button.classList.add("is-loading");
      try {
        await within(resumed, RESUME_TIMEOUT);
        if (!buffers) await within(loadAll(), LOAD_TIMEOUT);
        startBgm();
        api.on = true;
        setState();
        applyMaster();
      } catch (error) {
        api.on = false;
        setState();
        showError();
      } finally {
        button.classList.remove("is-loading");
      }
    };
    const turnOff = () => {
      api.on = false;
      setState();
      applyMaster();
      const stopping = bgmNode;
      bgmNode = null;
      window.setTimeout(() => {
        if (stopping) stopping.stop();
        if (!api.on && context) context.suspend();
      }, MASTER_FADE * 1000 + 200);
    };

    api.play = (name, { duck = false } = {}) => {
      if (!api.on || !buffers || !buffers[name]) return;
      const node = context.createBufferSource();
      node.buffer = buffers[name];
      node.connect(sfxGain);
      node.start();
      if (!duck) return;
      const now = context.currentTime;
      bgmGain.gain.setTargetAtTime(BGM_DUCKED, now, 0.15);
      bgmGain.gain.setTargetAtTime(BGM_LEVEL, now + node.buffer.duration - 0.6, 0.5);
    };

    button.addEventListener("click", () => {
      if (busy) return;
      if (api.on) {
        turnOff();
        return;
      }
      busy = true;
      turnOn().finally(() => { busy = false; });
    });
    // 動画の再生中は BGM を止める（play・pause はバブリングしないので capture で受ける）。
    document.addEventListener("play", (event) => {
      if (!(event.target instanceof HTMLMediaElement)) return;
      holds.add(event.target);
      applyMaster();
    }, true);
    ["pause", "ended", "emptied", "error"].forEach((type) => {
      document.addEventListener(type, (event) => {
        if (!holds.delete(event.target)) return;
        applyMaster();
      }, true);
    });
    document.addEventListener("visibilitychange", () => {
      if (!context || !api.on) return;
      if (document.hidden) context.suspend();
      else context.resume().catch(turnOff); // 戻れなかったら OFF の表示に合わせる
    });

    setState();
    button.hidden = false;
    return api;
  })();

  /* ---------- 折りたたんだ参加手順: #android-test などで開いたときとリンクを押したときは開く ---------- */
  const openDetailsFor = (hash) => {
    let id = "";
    try { id = decodeURIComponent(hash.replace(/^#/, "")); } catch (error) { return null; }
    const target = id ? document.getElementById(id) : null;
    const details = target ? target.closest("details") || target.querySelector("details") : null;
    if (!details) return null;
    details.open = true;
    return target;
  };
  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
    if (link) openDetailsFor(link.getAttribute("href"));
  });
  window.addEventListener("hashchange", () => openDetailsFor(window.location.hash));
  const opened = openDetailsFor(window.location.hash);
  if (opened) window.requestAnimationFrame(() => opened.scrollIntoView());

  // スプライトの画像（歩行とアイコン）は最初の表示が済んでから読み込む。
  const loadSprites = () => root.classList.add("sprites-ready");
  if (document.readyState === "complete") loadSprites();
  else window.addEventListener("load", loadSprites, { once: true });

  /* ---------- 歩行スプライト ---------- */
  const makeSprite = (entry, side) => {
    const sprite = make("span", "spr");
    sprite.style.setProperty("--cell", entry.cell);
    sprite.style.setProperty("--cols", entry.cols);
    sprite.style.setProperty("--ms", entry.ms);
    sprite.style.setProperty("--y", side.y);
    sprite.append(make("i"));
    return sprite;
  };
  const bellRing = (host) => {
    const ring = make("i", "bell-ring");
    ring.addEventListener("animationend", () => ring.remove(), { once: true });
    host.append(ring);
    return ring;
  };

  /* ---------- パーティクル ---------- */
  const FALL_KINDS = {
    petal: { className: "", colors: ["#f6c9d4", "#f3b3c4", "#fbe3ea"], size: [7, 12], time: [9, 16], dx: [-160, -30], rot: [300, 720], alpha: [0.75, 0.95] },
    leaf: { className: "is-leaf", colors: ["#9ed06f", "#6fae4e", "#c5e08a"], size: [9, 14], time: [8, 14], dx: [-140, 60], rot: [200, 600], alpha: [0.7, 0.9] },
    maple: { className: "is-maple", colors: ["#d9532b", "#e8862e", "#c23b22", "#e9a23b"], size: [11, 17], time: [8, 14], dx: [-120, 80], rot: [240, 620], alpha: [0.8, 0.95] },
    snow: { className: "is-snow", colors: ["#ffffff"], size: [3, 7], time: [10, 18], dx: [-50, 50], rot: [0, 0], alpha: [0.7, 0.95] },
    firefly: { className: "is-firefly", colors: ["#f2f7a6"], size: [3, 5], time: [4, 9], dx: [-70, 70], rot: [0, 0], alpha: [0.7, 1] },
  };
  const makeParticle = (kindName, { x, y0, dy }) => {
    const kind = FALL_KINDS[kindName];
    const particle = make("i", kind.className);
    const duration = rand(...kind.time);
    const style = particle.style;
    style.setProperty("--x", x);
    if (y0) style.setProperty("--y0", y0);
    style.setProperty("--dy", dy);
    style.setProperty("--s", `${rand(...kind.size).toFixed(1)}px`);
    style.setProperty("--c", pick(kind.colors));
    style.setProperty("--t", `${duration.toFixed(1)}s`);
    style.setProperty("--d", `${(-rand(0, duration)).toFixed(1)}s`);
    style.setProperty("--dx", `${rand(...kind.dx).toFixed(0)}px`);
    style.setProperty("--rot", `${rand(...kind.rot).toFixed(0)}deg`);
    style.setProperty("--a", rand(...kind.alpha).toFixed(2));
    return particle;
  };

  /* ---------- ヒーロー: 鈴の位置から色が戻る・大樹の四季が降る ---------- */
  const heroStage = document.querySelector("[data-hero-stage]");
  const heroImage = heroStage ? heroStage.querySelector(".hero-picture:not(.hero-picture-gray) .hero-art") : null;
  // 大樹の枝の位置（キービジュアルの中の割合）。桜の枝からは花びら、雪の枝からは雪、紅葉の枝からは紅葉が降る。
  const HERO_ZONES = {
    wide: [
      { kind: "petal", x: [0.26, 0.5], y: [0.04, 0.3], count: 9 },
      { kind: "leaf", x: [0.56, 0.9], y: [0.04, 0.3], count: 4 },
      { kind: "maple", x: [0.7, 0.95], y: [0.26, 0.56], count: 7 },
      { kind: "snow", x: [0.25, 0.5], y: [0.38, 0.56], count: 7 },
    ],
    tall: [
      { kind: "petal", x: [0, 0.45], y: [0.03, 0.28], count: 8 },
      { kind: "leaf", x: [0.48, 1], y: [0.04, 0.3], count: 4 },
      { kind: "maple", x: [0.86, 1], y: [0.33, 0.56], count: 4 },
      { kind: "snow", x: [0, 0.4], y: [0.38, 0.6], count: 6 },
    ],
  };
  const heroIsWide = () => heroImage.naturalWidth >= heroImage.naturalHeight;
  const buildHeroFall = () => {
    const host = heroStage ? heroStage.querySelector("[data-hero-fall]") : null;
    if (!host || !motion || !heroImage.naturalWidth) return;
    host.textContent = "";
    host.classList.add("fall");
    const width = heroStage.clientWidth;
    const height = heroStage.clientHeight;
    (heroIsWide() ? HERO_ZONES.wide : HERO_ZONES.tall).forEach((zone) => {
      for (let i = 0; i < zone.count; i += 1) {
        const point = pointInCover(heroImage, rand(...zone.x), rand(...zone.y), heroStage);
        if (!point || point.x < -20 || point.x > width + 20 || point.y > height - 40) continue;
        host.append(makeParticle(zone.kind, { x: `${point.x.toFixed(0)}px`, y0: `${point.y.toFixed(0)}px`, dy: `${(height - point.y + 40).toFixed(0)}px` }));
      }
    });
  };
  const whenHeroImageReady = (callback) => {
    if (!heroImage) return;
    if (heroImage.complete && heroImage.naturalWidth) {
      callback();
      return;
    }
    heroImage.addEventListener("load", callback, { once: true });
  };
  if (heroStage && heroImage && root.classList.contains("intro")) {
    // CSS だけでも演出は進む。鈴の位置を画像の切り抜きに合わせるため、いったん止めて画像の読み込み後に最初からやり直す。
    root.classList.add("intro-wait");
    let started = false;
    const finish = () => root.classList.remove("intro", "intro-wait");
    const start = () => {
      if (started) return;
      started = true;
      const key = heroIsWide() ? heroStage.dataset.bellWide : heroStage.dataset.bellTall;
      const [nx, ny] = key.split(" ").map(Number);
      const bell = pointInCover(heroImage, nx, ny, heroStage);
      if (bell) {
        const width = heroStage.clientWidth;
        const height = heroStage.clientHeight;
        const reach = Math.hypot(Math.max(bell.x, width - bell.x), Math.max(bell.y, height - bell.y)) + 130;
        heroStage.style.setProperty("--bx", `${bell.x.toFixed(1)}px`);
        heroStage.style.setProperty("--by", `${bell.y.toFixed(1)}px`);
        heroStage.style.setProperty("--bloom-end", `${reach.toFixed(0)}px`);
      }
      try { window.sessionStorage.setItem("tl-intro", "1"); } catch (error) { /* 保存できなくても演出はする */ }
      heroStage.addEventListener("animationend", (event) => {
        if (event.animationName === "hero-bloom" || event.animationName === "hero-fade") finish();
      });
      window.setTimeout(finish, 4500);
      void heroStage.offsetWidth; // 止めた状態を確定させてから外す（アニメーションを最初から始めるため）
      root.classList.remove("intro-wait");
    };
    whenHeroImageReady(start);
    heroImage.addEventListener("error", finish, { once: true });
    window.setTimeout(start, 3000);
  }
  whenHeroImageReady(buildHeroFall);

  /* ---------- 季節の帯: 遠景・雲・歩く魔物・パーティクル ---------- */
  const STRIDE = 0.42; // 歩行アニメーション 1 周で進む距離（1 コマの大きさに対する割合）
  const spriteScale = () => parseFloat(getComputedStyle(root).getPropertyValue("--spr")) || 1;
  // 画面の幅と拡大率に合わせて帯を横切る時間を決める（幅が変わったら呼び直す）。
  const paceWalker = (walker) => {
    const monster = monsters.get(walker.dataset.monster);
    const speed = (monster.cell * spriteScale() * STRIDE) / ((monster.cols * monster.ms) / 1000);
    const duration = (window.innerWidth + 180) / speed;
    walker.style.setProperty("--t", `${duration.toFixed(1)}s`);
    walker.style.setProperty("--d", `${(-duration * Number(walker.dataset.lead)).toFixed(1)}s`);
  };
  const addWalker = (lane, id, { west, lead }) => {
    const monster = monsters.get(id);
    if (!monster) return null;
    const side = west ? monster.w : monster.e;
    const walker = make("span", west ? "walker is-west" : "walker");
    const sprite = makeSprite(monster, side);
    sprite.classList.add("is-stepping");
    walker.dataset.monster = id;
    walker.dataset.lead = String(lead);
    walker.style.setProperty("--cell", monster.cell);
    walker.style.setProperty("--foot", side.foot);
    paceWalker(walker);
    walker.append(sprite);
    lane.append(walker);
    return walker;
  };
  const bands = Array.from(document.querySelectorAll("[data-band]"));
  const lanes = new Map(); // 季節 → 魔物を歩かせる要素
  bands.forEach((band) => {
    const season = band.closest("[data-season]");
    band.append(make("i", "band-layer band-hills"), make("i", "band-layer band-forest"), make("i", "band-ground"));
    if (!motion) return;
    const clouds = make("div", "band-clouds");
    [["a", 9, 170], ["c", 30, 230]].forEach(([name, top, duration]) => {
      const cloud = make("i");
      cloud.style.setProperty("--img", `url("${new URL(`sky/cloud-${name}.webp`, assetBase)}")`);
      cloud.style.setProperty("--top", `${top}%`);
      cloud.style.setProperty("--t", `${duration}s`);
      cloud.style.setProperty("--d", `${(-rand(0, duration)).toFixed(0)}s`);
      clouds.append(cloud);
    });
    band.insertBefore(clouds, band.querySelector(".band-layer"));
    const lane = make("div", "band-walkers");
    band.append(lane);
    if (season) lanes.set(season.dataset.season, lane);
    const ids = (band.dataset.walkers || "").split(/\s+/).filter(Boolean);
    ids.forEach((id, index) => addWalker(lane, id, { west: index % 2 === 1, lead: (index + rand(0.15, 0.7)) / ids.length }));
    if (band.dataset.fall) {
      const fall = make("div", "fall");
      const drop = Math.max(260, band.offsetHeight + 60);
      for (let i = 0; i < 12; i += 1) fall.append(makeParticle(band.dataset.fall, { x: `${rand(0, 100).toFixed(1)}%`, dy: `${drop}px` }));
      band.append(fall);
    }
  });
  document.querySelectorAll(".stores-sky[data-fall]").forEach((sky) => {
    if (!motion) return;
    const fall = make("div", "fall");
    for (let i = 0; i < 16; i += 1) {
      fall.append(makeParticle(sky.dataset.fall, { x: `${rand(2, 98).toFixed(1)}%`, y0: `${rand(38, 96).toFixed(1)}%`, dy: `${rand(-70, 40).toFixed(0)}px` }));
    }
    sky.append(fall);
  });

  /* ---------- 図鑑のタイル ---------- */
  const dex = document.querySelector("[data-dex]");
  if (dex && data) {
    const grid = dex.querySelector("[data-dex-grid]");
    const foundLabel = dex.querySelector("[data-dex-found]");
    const nameLabel = dex.querySelector("[data-dex-name]");
    const note = dex.querySelector("[data-dex-note]");
    const language = (root.lang || "ja").toLowerCase().startsWith("ja") ? "ja" : "en";
    const total = Number(dex.dataset.total);
    const tileCount = Number(dex.dataset.tiles);
    const shown = data.monsters.filter((monster) => monster.kind === "wild");
    const hidden = data.monsters.filter((monster) => monster.kind !== "wild").sort(() => Math.random() - 0.5);
    let found = shown.length;
    grid.style.setProperty("--icols", data.icons.cols);
    grid.style.setProperty("--irows", data.icons.rows);
    dex.querySelector("[data-dex-here]").textContent = String(data.monsters.length);
    dex.querySelector("[data-dex-rest]").textContent = String(total - data.monsters.length);
    foundLabel.textContent = String(found);

    const title = (monster) => `${monster.id} ${monster[language]}`;
    const fill = (tile, monster) => {
      const icon = make("span", "dex-icon");
      icon.style.setProperty("--ix", monster.icon % data.icons.cols);
      icon.style.setProperty("--iy", Math.floor(monster.icon / data.icons.cols));
      const number = make("span", "dex-no");
      number.textContent = monster.id;
      tile.textContent = "";
      tile.append(icon, number);
      tile.classList.add("is-found");
      tile.setAttribute("aria-label", title(monster));
      tile.dataset.monster = monster.id;
    };
    const restart = (tile, className) => {
      tile.classList.remove(className);
      void tile.offsetWidth;
      tile.classList.add(className);
    };
    // 最初から見えている魔物はタイルの中に散らして置く（先頭に固めない）。
    const SCATTER_STEP = 7;
    const SCATTER_START = 3;
    const slots = new Set(shown.map((_, index) => (index * SCATTER_STEP + SCATTER_START) % tileCount));
    const queue = shown.slice();
    for (let index = 0; index < tileCount; index += 1) {
      const item = make("li");
      const tile = make("button", "dex-tile");
      tile.type = "button";
      if (slots.has(index) && queue.length) {
        fill(tile, queue.shift());
      } else {
        tile.textContent = dex.dataset.mark || "?";
        tile.setAttribute("aria-label", dex.dataset.labelUnknown);
      }
      item.append(tile);
      grid.append(item);
    }
    // 位置が重なって置けなかった魔物は空いているタイルに順に置く。
    grid.querySelectorAll(".dex-tile:not(.is-found)").forEach((tile) => {
      if (queue.length) fill(tile, queue.shift());
    });
    // キーボードではタイル全体で 1 つのタブ位置にし、矢印キーで移動する（40 回タブを押さなくて済むように）。
    const tiles = () => Array.from(grid.querySelectorAll(".dex-tile"));
    const setCurrent = (current) => tiles().forEach((tile) => { tile.tabIndex = tile === current ? 0 : -1; });
    setCurrent(grid.querySelector(".dex-tile"));
    grid.addEventListener("keydown", (event) => {
      const list = tiles();
      const index = list.indexOf(document.activeElement);
      if (index < 0) return;
      const columns = list.filter((tile) => tile.offsetTop === list[0].offsetTop).length;
      const moves = { ArrowLeft: index - 1, ArrowRight: index + 1, ArrowUp: index - columns, ArrowDown: index + columns, Home: 0, End: list.length - 1 };
      const next = list[moves[event.key]];
      if (!next) return;
      event.preventDefault();
      setCurrent(next);
      next.focus();
    });
    dex.classList.add("is-ready"); // タイルができてから、押し方の案内と数を見せる
    grid.addEventListener("click", (event) => {
      const tile = event.target instanceof Element ? event.target.closest(".dex-tile") : null;
      if (!tile) return;
      setCurrent(tile);
      if (tile.dataset.monster) {
        restart(tile, "is-hop");
        bellRing(tile);
        nameLabel.textContent = title(monsters.get(tile.dataset.monster));
        sound.play("bell");
        return;
      }
      const monster = hidden.pop();
      if (!monster) {
        restart(tile, "is-shake");
        note.hidden = false;
        return;
      }
      fill(tile, monster);
      restart(tile, "is-new");
      bellRing(tile);
      found += 1;
      foundLabel.textContent = String(found);
      nameLabel.textContent = title(monster);
      sound.play("friend");
      // 見つけた魔物は上の雪の帯を歩き出す。
      const lane = lanes.get("winter");
      if (lane) addWalker(lane, monster.id, { west: found % 2 === 0, lead: 0 });
      if (!hidden.length) {
        note.hidden = false;
        grid.querySelectorAll(".dex-tile:not(.is-found)").forEach((rest) => rest.setAttribute("aria-label", dex.dataset.labelNone));
      }
    });
  }

  if (!motion) {
    // アニメーションを出さないときも帯の山並みと森は静止画として見せる。
    document.querySelectorAll(".season[data-season]").forEach((season) => season.classList.add("is-near"));
    return;
  }

  /* ---------- ここから下はアニメーションを出すときだけ ---------- */
  const viewportHeight = () => window.innerHeight;
  const updaters = new Set(); // 表示中にスクロールのたびに呼ぶ関数
  let afterUpdate = null; // ほかの更新が済んでから呼ぶ関数（パーティ）
  let scheduled = false;
  const runUpdaters = () => {
    scheduled = false;
    updaters.forEach((update) => update());
    if (afterUpdate) afterUpdate();
  };
  const requestUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(runUpdaters);
  };
  window.addEventListener("scroll", requestUpdate, { passive: true });
  // 表示中だけ update を呼ぶ。onNear は表示の少し前に 1 度呼ぶ（画像の読み込みを始める）。
  const watch = (element, update, { onNear } = {}) => {
    if (onNear) {
      const nearObserver = new IntersectionObserver((entries, observer) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        onNear();
      }, { rootMargin: "700px 0px" });
      nearObserver.observe(element);
    }
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        element.classList.toggle("is-live", entry.isIntersecting);
        if (!update) return;
        if (entry.isIntersecting) {
          updaters.add(update);
          update();
          if (afterUpdate) afterUpdate(); // シーンの明るさが変わったかもしれないので、パーティの色も合わせ直す
        } else {
          updaters.delete(update);
        }
      });
    }).observe(element);
  };

  bands.forEach((band) => {
    const season = band.closest("[data-season]");
    watch(band, () => {
      const box = band.getBoundingClientRect();
      const progress = clamp((viewportHeight() - box.top) / (viewportHeight() + box.height));
      band.style.setProperty("--par", (progress - 0.5).toFixed(3));
    }, { onNear: () => season && season.classList.add("is-near") });
  });
  document.querySelectorAll(".stores-sky").forEach((sky) => watch(sky, null));
  if (heroStage) watch(heroStage, null); // 見えていないあいだはヒーローのパーティクルと木もれ日を止める

  /* ---------- 灰色の村が色づくシーン ---------- */
  const story = journey ? document.querySelector(".story") : null;
  if (story) {
    const stage = story.querySelector("[data-story-stage]");
    const colorImage = story.querySelector(".story-color");
    const lines = Array.from(story.querySelectorAll(".story-line"));
    const [bellX, bellY] = stage.dataset.bell.split(" ").map(Number);
    // シーンの進み具合（0〜1）のどこで何が起きるか。
    const LINE_WINDOWS = [[0.02, 0.2], [0.2, 0.4], [0.4, 0.62]];
    const LINE_FADE = 0.05;
    const BLOOM = [0.46, 0.86];
    const HEADING = [0.8, 0.93];
    const JINGLE_AT = 0.5; // 色がここまで広がったら「季節が戻った」ジングルを 1 度だけ鳴らす
    let reach = 0;
    let restored = false;
    const measure = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      const bell = pointInCover(colorImage, bellX, bellY, stage) || { x: width * bellX, y: height * bellY };
      story.style.setProperty("--sx", `${bell.x.toFixed(1)}px`);
      story.style.setProperty("--sy", `${bell.y.toFixed(1)}px`);
      reach = Math.hypot(Math.max(bell.x, width - bell.x), Math.max(bell.y, height - bell.y)) + 140;
    };
    const update = () => {
      const box = story.getBoundingClientRect();
      const progress = clamp(-box.top / (box.height - viewportHeight()));
      lines.forEach((line, index) => {
        const [from, to] = LINE_WINDOWS[index];
        const opacity = Math.min(smooth(from, from + LINE_FADE, progress), 1 - smooth(to - LINE_FADE, to, progress));
        line.style.setProperty("--o", opacity.toFixed(3));
      });
      const bloom = smooth(BLOOM[0], BLOOM[1], progress);
      story.style.setProperty("--sr", `${(bloom * reach).toFixed(1)}px`);
      story.style.setProperty("--sring", Math.min(1, bloom * 8, (1 - bloom) * 5).toFixed(2));
      story.style.setProperty("--oh", smooth(HEADING[0], HEADING[1], progress).toFixed(3));
      if (bloom >= JINGLE_AT && !restored && journeyActive()) {
        restored = true;
        sound.play("season", { duck: true });
      }
    };
    measure();
    colorImage.addEventListener("load", () => { measure(); update(); });
    window.addEventListener("resize", () => { measure(); update(); });
    watch(story, update);
    update();
  }

  /* ---------- いつもの一日: 朝 → 昼 → 夕方 → 夜 ---------- */
  const day = journey ? document.querySelector(".day") : null;
  if (day) {
    const sky = (name) => day.querySelector(`[data-sky="${name}"]`);
    const layers = [[sky("noon"), 0.16, 0.32], [sky("dusk"), 0.46, 0.6], [sky("night"), 0.68, 0.84]];
    const sun = day.querySelector(".day-sun");
    const moon = day.querySelector(".day-moon");
    const landDay = day.querySelector(".day-land-day");
    const landNight = day.querySelector(".day-land-night");
    const stops = Array.from(day.querySelectorAll(".day-stop"));
    const STOP_AT = [0.03, 0.28, 0.72];
    const PHASES = [[0.16, "morning"], [0.46, "noon"], [0.68, "dusk"], [2, "night"]];
    const SUNSET = 0.64; // ここで日が沈みきる
    const update = () => {
      const box = day.getBoundingClientRect();
      const progress = clamp(-box.top / (box.height - viewportHeight()));
      layers.forEach(([image, from, to]) => { image.style.opacity = smooth(from, to, progress).toFixed(3); });
      const arc = clamp(progress / SUNSET);
      sun.style.setProperty("--x", `${(8 + arc * 84).toFixed(2)}%`);
      sun.style.setProperty("--y", `${(31 - Math.sin(Math.PI * arc) * 22).toFixed(2)}%`);
      sun.style.setProperty("--a", (1 - smooth(SUNSET - 0.08, SUNSET, progress)).toFixed(3));
      const night = smooth(0.7, 0.9, progress);
      moon.style.setProperty("--x", "84%");
      moon.style.setProperty("--y", `${(21 - night * 11).toFixed(2)}%`);
      moon.style.setProperty("--a", night.toFixed(3));
      const dark = smooth(0.6, 0.8, progress);
      landDay.style.setProperty("--a", (1 - dark).toFixed(3));
      landNight.style.setProperty("--a", dark.toFixed(3));
      stops.forEach((stop, index) => stop.classList.toggle("is-on", progress >= STOP_AT[index]));
      const phase = PHASES.find(([until]) => progress < until)[1];
      if (day.dataset.phase !== phase) {
        day.dataset.phase = phase;
        day.dataset.tone = phase === "night" ? "dark" : "light";
      }
    };
    day.classList.add("is-driven");
    window.addEventListener("resize", update);
    watch(day, update, { onNear: () => day.classList.add("is-near") });
    update();
  }

  /* ---------- 画面の下を歩く主人公と、増える仲間 ---------- */
  if (journey && data) {
    const WORLD_PER_SCROLL = 0.25; // スクロール 1px で道を進む距離
    const MAX_SPEED = 430; // 歩く速さの上限（px/秒）。速くスクロールしたらあとから追いつく
    const CATCH_UP = 1.6; // 大きく離れたときは距離に応じて速く追いつく（1 秒で距離の何倍まで進めるか）
    const FOLLOW = 9; // 追いつく強さ
    const PARTY_STRIDE = 0.8; // 歩行アニメーション 1 周で進む距離（表示サイズに対する割合）
    const IDLE_AFTER = 160; // 止まってから立ちポーズに戻すまで（ms）
    const COMPANIONS = { spring: "001", summer: "021", autumn: "007" }; // ストーリーで仲間になるツノモフ・ピヨット・タケポコ
    const MARKS = [
      { season: "spring", label: "春", color: "#b04e68", selector: '[data-season="spring"]' },
      { season: "summer", label: "夏", color: "#356f39", selector: '[data-season="summer"]' },
      { season: "autumn", label: "秋", color: "#a4571a", selector: '[data-season="autumn"]' },
      { season: "winter", label: "冬", color: "#4a7491", selector: '[data-season="winter"]' },
      { season: "night", label: "夜", color: "#223852", selector: "#stores" },
    ];
    const party = make("div", "party");
    party.setAttribute("aria-hidden", "true");
    const road = make("div", "party-road");
    party.append(road);
    document.body.append(party);

    let scale = 0.6;
    let heroX = 0;
    let showFrom = 0;
    const marks = MARKS.map((mark) => {
      const seal = make("span", "party-seal");
      seal.textContent = mark.label;
      seal.style.setProperty("--c", mark.color);
      road.append(seal);
      return { ...mark, seal, element: document.querySelector(mark.selector), world: 0, lit: false };
    }).filter((mark) => mark.element);

    const makeMember = (entry) => {
      const sprite = makeSprite(entry, entry.e);
      party.append(sprite);
      return { entry, sprite, strip: sprite.firstElementChild, position: 0, travel: 0, west: false, stillSince: 0, frame: -1, side: null };
    };
    const leader = makeMember(data.hero);
    const followers = [];
    let target = 0;
    let pathLength = 0;
    const trail = [{ length: 0, position: 0 }]; // 主人公が通った経路（移動距離 → 位置）。仲間はこれをたどる
    const positionAt = (length) => {
      if (length <= trail[0].length) return trail[0].position - (trail[0].length - length);
      for (let i = trail.length - 1; i > 0; i -= 1) {
        const from = trail[i - 1];
        const to = trail[i];
        if (length < from.length) continue;
        const span = to.length - from.length;
        return span > 0 ? from.position + ((to.position - from.position) * (length - from.length)) / span : to.position;
      }
      return trail[0].position;
    };
    const draw = (member, moved, now) => {
      const { entry } = member;
      if (moved > 0) member.west = false;
      if (moved < 0) member.west = true;
      member.travel += Math.abs(moved);
      if (Math.abs(moved) > 0.02) member.stillSince = 0;
      else if (!member.stillSince) member.stillSince = now;
      const idle = member.stillSince && now - member.stillSince > IDLE_AFTER;
      const stride = entry.cell * scale * PARTY_STRIDE;
      const frame = idle ? entry.stop : Math.floor((member.travel / stride) * entry.cols) % entry.cols;
      const side = member.west ? entry.w : entry.e;
      if (side !== member.side) {
        member.side = side;
        member.sprite.style.setProperty("--y", side.y);
      }
      if (frame !== member.frame) {
        member.frame = frame;
        member.strip.style.transform = `translate3d(${-frame * entry.cell}px,0,0)`;
      }
      const x = heroX + (member.position - leader.position) - entry.cell / 2;
      member.sprite.style.transform = `translate3d(${x.toFixed(1)}px,${(side.foot * scale).toFixed(1)}px,0) scale(${scale})`;
    };
    const gapFor = (index) => [50, 88, 118][index] * (scale / 0.58);
    const light = (mark) => {
      mark.lit = true;
      mark.seal.classList.add("is-lit");
      const id = COMPANIONS[mark.season];
      const monster = id ? monsters.get(id) : null;
      if (!monster) return;
      const member = makeMember(monster);
      member.position = positionAt(pathLength - gapFor(followers.length));
      member.sprite.classList.add("is-joining");
      followers.push(member);
      const ring = bellRing(party);
      ring.style.left = `${(heroX + member.position - leader.position).toFixed(0)}px`;
      sound.play("friend");
    };

    let running = false;
    let last = 0;
    const step = (now) => {
      const dt = clamp((now - last) / 1000, 0, 0.05) || 0.016;
      last = now;
      target = window.scrollY * WORLD_PER_SCROLL;
      const before = leader.position;
      const want = (target - leader.position) * (1 - Math.exp(-dt * FOLLOW));
      const limit = Math.max(MAX_SPEED, Math.abs(target - leader.position) * CATCH_UP) * dt;
      let next = leader.position + clamp(want, -limit, limit);
      if (Math.abs(target - next) < 0.05) next = target;
      leader.position = next;
      const moved = next - before;
      if (moved !== 0) {
        pathLength += Math.abs(moved);
        trail.push({ length: pathLength, position: next });
        if (trail.length > 1200) trail.splice(0, 400);
      }
      draw(leader, moved, now);
      let settled = moved === 0;
      followers.forEach((member, index) => {
        const position = positionAt(pathLength - gapFor(index));
        const shift = position - member.position;
        member.position = position;
        draw(member, shift, now);
        if (shift !== 0) settled = false;
      });
      road.style.transform = `translate3d(${(heroX - leader.position).toFixed(1)}px,0,0)`;
      marks.forEach((mark) => { if (!mark.lit && leader.position >= mark.world) light(mark); });
      const resting = settled && [leader, ...followers].every((member) => member.frame === member.entry.stop);
      if (resting) {
        running = false;
        return;
      }
      window.requestAnimationFrame(step);
    };
    const wake = () => {
      party.classList.toggle("is-on", window.scrollY > showFrom);
      const under = document.elementFromPoint(window.innerWidth / 2, viewportHeight() - 30);
      const toned = under ? under.closest("[data-tone]") : null;
      party.dataset.tone = toned ? toned.dataset.tone : "light";
      if (running) return;
      running = true;
      last = performance.now();
      window.requestAnimationFrame(step);
    };
    const layout = () => {
      const styles = getComputedStyle(party);
      scale = parseFloat(styles.getPropertyValue("--pspr")) || 0.6;
      heroX = window.innerWidth < 700 ? window.innerWidth * 0.56 : Math.max(240, window.innerWidth * 0.3);
      const hero = document.querySelector(".hero");
      showFrom = hero ? hero.offsetHeight * 0.5 : 0;
      const max = document.documentElement.scrollHeight - viewportHeight();
      marks.forEach((mark) => {
        const top = mark.element.getBoundingClientRect().top + window.scrollY;
        mark.world = clamp(top - viewportHeight() * 0.55, 0, max) * WORLD_PER_SCROLL;
        mark.seal.style.left = `${mark.world.toFixed(0)}px`;
      });
      road.style.width = `${(max * WORLD_PER_SCROLL + window.innerWidth).toFixed(0)}px`;
    };
    layout();
    window.addEventListener("load", () => { layout(); wake(); });
    window.addEventListener("resize", () => { layout(); wake(); });
    document.addEventListener("toggle", () => window.requestAnimationFrame(() => { layout(); wake(); }), true);
    afterUpdate = wake;
    wake();
  }

  let lastWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    buildHeroFall();
    document.querySelectorAll(".walker").forEach(paceWalker);
  });
  // 画面の高さが足りなくなったら（スマホを横にしたときなど）固定のシーンをやめて通常のレイアウトに戻す。
  // 条件は html の data-journey-query（<head> のスクリプトと同じものを使う）。
  if (journey && root.dataset.journeyQuery) {
    const tallEnough = window.matchMedia(root.dataset.journeyQuery);
    const sync = () => {
      root.classList.toggle("journey", tallEnough.matches);
      window.dispatchEvent(new Event("resize")); // シーンとパーティの位置を測り直す
    };
    if (tallEnough.addEventListener) tallEnough.addEventListener("change", sync);
    else tallEnough.addListener(sync);
  }
  requestUpdate();
})();
