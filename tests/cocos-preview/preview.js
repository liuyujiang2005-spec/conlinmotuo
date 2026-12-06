"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __decorateClass = (decorators, target, key2, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc(target, key2) : target;
    for (var i = decorators.length - 1, decorator; i >= 0; i--)
      if (decorator = decorators[i])
        result = (kind ? decorator(target, key2, result) : decorator(result)) || result;
    if (kind && result) __defProp(target, key2, result);
    return result;
  };

  // assets/scripts/config.ts
  var BASE_SPEED = 500;
  var GAP_WIDTH_PX = 150;
  var PX_PER_METER = 50;
  var START_X = 210;
  var SPEED_TIERS = [
    { minDistance: 0, multiplier: 1 },
    { minDistance: 500, multiplier: 1.2 },
    // +20%
    { minDistance: 1500, multiplier: 1.44 },
    // 再 +20%
    { minDistance: 3e3, multiplier: 1.7 }
    // 最快
  ];
  function speedTierForDistance(distanceM) {
    let tier = SPEED_TIERS[0];
    for (const t2 of SPEED_TIERS) {
      if (distanceM >= t2.minDistance) tier = t2;
    }
    return tier;
  }
  function speedForDistance(distanceM) {
    return BASE_SPEED * speedTierForDistance(distanceM).multiplier;
  }
  var SPEED_RAMP_M = 150;
  function targetSpeedForDistance(distanceM) {
    for (let i = 1; i < SPEED_TIERS.length; i++) {
      const b = SPEED_TIERS[i].minDistance;
      if (distanceM >= b - SPEED_RAMP_M && distanceM < b) {
        const t2 = (distanceM - (b - SPEED_RAMP_M)) / SPEED_RAMP_M;
        const m0 = SPEED_TIERS[i - 1].multiplier, m1 = SPEED_TIERS[i].multiplier;
        return BASE_SPEED * (m0 + (m1 - m0) * t2);
      }
    }
    return speedForDistance(distanceM);
  }
  var HITBOX_SCALE = 0.7;
  var JUMP_VELOCITY = 820;
  var GRAVITY = 2600;
  var FLIP_HOLD_SEC = 0.12;
  var FLIP_DEG_PER_SEC = 720;
  var FLIP_SAFE_DEG = 40;
  var TRIP_SLOW_SEC = 0.5;
  var TRIP_SLOW_FACTOR = 0.55;
  var JUMP_BUFFER_SEC = 0.15;
  var COYOTE_SEC = 0.1;
  var REVIVE_GRACE_SEC = 1.5;
  var CHASER_START_DISTANCE = 320;
  var CHASER_MAX_DISTANCE = 320;
  var CHASER_CATCH_DISTANCE = 0;
  var CHASER_STRIKE_DISTANCE = 130;
  var CHASER_CLOSE_ON_SLOW = 45;
  var CHASER_RECOVER_DELAY_SEC = 2;
  var CHASER_RECOVER_FULL_SEC = 9;
  var ANIMALS = [
    { id: "cat", emoji: "\u{1F431}", durationSec: 0 },
    { id: "dog", emoji: "\u{1F436}", durationSec: 0 },
    { id: "eagle", emoji: "\u{1F985}", durationSec: 5 },
    { id: "elephant", emoji: "\u{1F418}", durationSec: 0 }
  ];
  var ELEPHANT_SPEED_FACTOR = 0.85;
  var ELEPHANT_JUMP_FACTOR = 0.7;
  var BIKES = [
    { id: "starter", price: 0, color: "#8a8a8a", jumpBonus: 0, startShield: false, magnetRadius: 0 },
    { id: "jungle", price: 500, color: "#2e9e4f", jumpBonus: 0.12, startShield: false, magnetRadius: 0 },
    { id: "thai", price: 1500, color: "#e8a020", jumpBonus: 0, startShield: true, magnetRadius: 0 },
    { id: "gold", price: 3e3, color: "#ffd700", jumpBonus: 0, startShield: false, magnetRadius: 130 },
    // 终极: 三样都有, 但每样都比单买的弱一点, 不直接无敌。
    { id: "blackgold", price: 8e3, color: "#1a1a1a", jumpBonus: 0.08, startShield: true, magnetRadius: 90 }
  ];
  var COSMETICS = [
    { id: "rider-floral", target: "rider", price: 300 },
    { id: "rider-explorer", target: "rider", price: 500 },
    { id: "rider-apron", target: "rider", price: 400 },
    { id: "rider-songkran", target: "rider", price: 600 },
    { id: "cat-bandana", target: "cat", price: 200 },
    { id: "cat-vest", target: "cat", price: 250 },
    { id: "cat-glasses", target: "cat", price: 300 },
    { id: "dog-bandana", target: "dog", price: 200 },
    { id: "dog-cape", target: "dog", price: 300 },
    { id: "dog-collar", target: "dog", price: 150 },
    { id: "eagle-gold", target: "eagle", price: 400 },
    { id: "eagle-band", target: "eagle", price: 250 },
    { id: "elephant-blanket", target: "elephant", price: 500 },
    { id: "elephant-headdress", target: "elephant", price: 500 }
  ];
  var DAILY_LOGIN_BONUS = 50;
  var REVIVES_PER_RUN = 1;
  var FLIP_CLEAN_BONUS_COINS = 1;

  // assets/scripts/rideAudio.ts
  var MUSIC_VOLUME = 0.65;
  var cueLanes = {
    cat: "animal",
    dog: "animal",
    eagle: "animal",
    elephant: "animal",
    impact: "contact",
    block: "contact",
    crush: "contact",
    coin: "coin",
    "coin-high": "coin"
  };
  var cueVolume = {
    cat: 0.23,
    dog: 0.32,
    eagle: 0.24,
    elephant: 0.31,
    impact: 0.32,
    block: 0.27,
    crush: 0.32,
    coin: 0.17,
    "coin-high": 0.17
  };
  var RideAudio = class {
    constructor(out, store) {
      this.out = out;
      this.store = store;
      this.muted = false;
      this.phase = "idle";
      this.hidden = false;
      this.playing = false;
      this.effectsOpen = false;
      this.engineVolume = 0;
      this.lastCoinAt = -Infinity;
      this.highCoin = false;
      this.crushed = false;
      this.disposed = false;
      try {
        this.muted = (store == null ? void 0 : store.getItem("jungle-moto-muted")) === "true";
      } catch {
      }
    }
    get enabled() {
      return !this.muted && !this.hidden && !this.disposed;
    }
    setActive(active) {
      this.phase = active ? "riding" : "idle";
      this.crushed = false;
      this.sync();
    }
    setDying() {
      this.phase = "dying";
      this.sync();
    }
    setHidden(hidden) {
      this.hidden = hidden;
      this.sync();
    }
    setMuted(muted) {
      var _a3;
      this.muted = muted;
      try {
        (_a3 = this.store) == null ? void 0 : _a3.setItem("jungle-moto-muted", String(muted));
      } catch {
      }
      this.sync();
    }
    sync() {
      const playing = this.phase === "riding" && this.enabled;
      if (this.playing !== playing) {
        this.playing = playing;
        this.out.setPlaying(playing);
      }
      if (!playing) {
        this.setEngine(0);
        this.lastCoinAt = -Infinity;
      }
      const effectsOpen = this.phase !== "idle" && this.enabled;
      if (this.effectsOpen && !effectsOpen) this.out.stopEffects();
      this.effectsOpen = effectsOpen;
    }
    setEngine(volume) {
      if (this.engineVolume === volume) return;
      this.engineVolume = volume;
      this.out.setEngine(volume);
    }
    updateEngine(sim) {
      if (!this.playing || sim.state !== "running" || sim.flying || sim.falling || sim.ridingElephant) {
        this.setEngine(0);
        return;
      }
      const speed = Math.max(0, Math.min(1, (sim.speedNow / BASE_SPEED - 0.55) / 1.15));
      const volume = (0.054 + 0.036 * speed) * (sim.grounded ? 1 : 0.65);
      this.setEngine(Math.round(volume * 1e3) / 1e3);
    }
    play(cue) {
      this.out.playCue(cue, cueVolume[cue]);
    }
    events(events, now) {
      if (!this.playing || !events.length) return;
      let contact;
      let coin = false;
      for (const event of events) {
        if (event.type === "mount") this.play(event.animal);
        else if (event.type === "coin") coin = true;
        else if (event.type === "crash" || event.type === "die" && event.cause === "obstacle") contact = "impact";
        else if (event.type === "blocked" && !contact) contact = "block";
      }
      if (contact) {
        this.play(contact);
      } else if (coin && now - this.lastCoinAt >= 0.085) {
        this.highCoin = now - this.lastCoinAt < 0.48 && !this.highCoin;
        this.lastCoinAt = now;
        this.play(this.highCoin ? "coin-high" : "coin");
      }
    }
    crush() {
      if (this.phase !== "dying" || !this.effectsOpen || this.crushed) return;
      this.crushed = true;
      this.play("crush");
    }
    dispose() {
      var _a3, _b;
      if (this.disposed) return;
      this.disposed = true;
      this.sync();
      (_b = (_a3 = this.out).dispose) == null ? void 0 : _b.call(_a3);
    }
  };
  function devicePulse(intensity) {
    var _a3, _b;
    const env = globalThis;
    try {
      if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if ((_b = (_a3 = env.TTMinis) == null ? void 0 : _a3.game) == null ? void 0 : _b.vibrateShort) env.TTMinis.game.vibrateShort({ type: intensity });
      else if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(intensity === "heavy" ? 26 : intensity === "medium" ? 16 : 9);
    } catch {
    }
  }
  var RideHaptics = class {
    constructor(enabled, pulse = devicePulse, now = () => Date.now() / 1e3) {
      this.enabled = enabled;
      this.pulse = pulse;
      this.now = now;
      this.lastPulse = -Infinity;
    }
    vibrate(kind) {
      if (!this.enabled()) return;
      const time = this.now();
      if (time - this.lastPulse < 0.2) return;
      this.lastPulse = time;
      this.pulse(kind);
    }
    crush() {
      this.vibrate("heavy");
    }
    events(events) {
      if (!events.length || !this.enabled()) return;
      const hardLanding = !events.some((e) => e.type === "flip" || e.type === "crash" || e.type === "blocked" || e.type === "mud");
      for (const e of events) {
        if (e.type === "crash" || e.type === "die" && e.cause === "obstacle") this.vibrate("medium");
        else if (e.type === "blocked" || e.type === "mount" || e.type === "land" && e.impact > 1350 && hardLanding) this.vibrate("light");
      }
    }
  };

  // assets/scripts/webRideAudio.ts
  function audioBytes(encoded) {
    const bytes = atob(encoded);
    const data = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i);
    return data.buffer;
  }

  // tests/cocos-preview/audio-loop.ts
  var context;
  var offlinePacks = /* @__PURE__ */ new Map();
  async function localClip(name) {
    var _a3;
    const music = name === "trail-music";
    const file = music ? "ride-music.js" : "ride-effects.js";
    if (!offlinePacks.has(file)) {
      const request = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(file));
        script.src = "../../prototype/" + file;
        document.head.appendChild(script);
      });
      offlinePacks.set(file, request);
      request.catch(() => offlinePacks.delete(file));
    }
    await offlinePacks.get(file);
    const env = window;
    const encoded = music ? env.JMRideMusic : (_a3 = env.JMRideEffects) == null ? void 0 : _a3[name];
    if (!encoded) throw new Error(name);
    return audioBytes(encoded);
  }
  var PreviewAudioLoop = class {
    constructor(name, url, level) {
      this.name = name;
      this.url = url;
      this.level = level;
      this.duration = 0;
      this.elapsed = 0;
      this.began = 0;
      this.wanted = false;
    }
    setVolume(level) {
      this.level = level;
      if (this.gain && context) this.gain.gain.setTargetAtTime(level, context.currentTime, 0.02);
    }
    async play() {
      this.wanted = true;
      try {
        const ctx2 = context != null ? context : context = new AudioContext();
        const ready = ctx2.state === "running" ? Promise.resolve() : ctx2.resume();
        if (!this.buffer) {
          const bytes = location.protocol === "file:" ? localClip(this.name) : fetch(this.url).then((response) => {
            if (!response.ok) throw new Error(this.url);
            return response.arrayBuffer();
          });
          this.buffer = bytes.then((data) => ctx2.decodeAudioData(data));
        }
        const [buffer] = await Promise.all([this.buffer, ready]);
        if (!this.wanted || this.source) return;
        this.duration = buffer.duration;
        const source = this.source = ctx2.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const gain = this.gain = ctx2.createGain();
        gain.gain.value = this.level;
        source.connect(gain).connect(ctx2.destination);
        this.began = ctx2.currentTime;
        source.start(0, this.elapsed);
      } catch {
        this.buffer = void 0;
      }
    }
    pause(rewind = false) {
      var _a3;
      this.wanted = false;
      if (this.source && context) {
        this.elapsed = (this.elapsed + context.currentTime - this.began) % this.duration;
        this.source.stop();
        this.source.disconnect();
        (_a3 = this.gain) == null ? void 0 : _a3.disconnect();
        this.source = void 0;
        this.gain = void 0;
      }
      if (rewind) this.elapsed = 0;
    }
  };

  // assets/scripts/artParts.ts
  var ART_PARTS = {
    "bg-bamboo-arch": {
      "vb": [
        -73,
        -164,
        146,
        168
      ],
      "res": 4
    },
    "bg-bamboo": {
      "vb": [
        -50,
        -234,
        141,
        238
      ],
      "res": 2
    },
    "bg-banyan": {
      "vb": [
        -86,
        -149,
        192,
        153
      ],
      "res": 2
    },
    "bg-bush": {
      "vb": [
        -31,
        -39,
        66,
        41
      ],
      "res": 2.696969696969697
    },
    "bg-hut": {
      "vb": [
        -46,
        -92,
        96,
        96
      ],
      "res": 2
    },
    "bg-jungle-cascade": {
      "vb": [
        -157,
        -143,
        314,
        149
      ],
      "res": 4
    },
    "bg-lanna-court": {
      "vb": [
        -158,
        -150,
        316,
        156
      ],
      "res": 4
    },
    "bg-palm": {
      "vb": [
        -32,
        -185,
        134,
        189
      ],
      "res": 2
    },
    "bg-reeds": {
      "vb": [
        -27,
        -57,
        67,
        59
      ],
      "res": 2.701492537313433
    },
    "bg-rice-terraces": {
      "vb": [
        -174,
        -130,
        348,
        133
      ],
      "res": 4
    },
    "bg-river-bridge": {
      "vb": [
        -176,
        -130,
        352,
        133
      ],
      "res": 4
    },
    "bg-ruin-pillar": {
      "vb": [
        -34,
        -123,
        68,
        127
      ],
      "res": 2
    },
    "bg-ruin-wall": {
      "vb": [
        -43,
        -32,
        86,
        34.4
      ],
      "res": 3.9069767441860463
    },
    "bg-tread-bamboo": {
      "vb": [
        -36,
        -2,
        72,
        17
      ],
      "res": 4
    },
    "bg-tread-jungle": {
      "vb": [
        -36,
        -2,
        72,
        17
      ],
      "res": 4
    },
    "bg-tread-river": {
      "vb": [
        -36,
        -2,
        72,
        17
      ],
      "res": 4
    },
    "bg-tread-temple": {
      "vb": [
        -36,
        -2,
        72,
        17
      ],
      "res": 4
    },
    "bg-tread-terraces": {
      "vb": [
        -36,
        -2,
        72,
        17
      ],
      "res": 4
    },
    "bg-tree-a": {
      "vb": [
        -52,
        -194,
        119,
        197
      ],
      "res": 2
    },
    "bg-tree-b": {
      "vb": [
        -51,
        -204,
        103,
        206
      ],
      "res": 2
    },
    "bike-basket": {
      "vb": [
        14,
        -49,
        28,
        20
      ],
      "res": 4
    },
    "bike-blackgold": {
      "vb": [
        -56,
        -56,
        101,
        50
      ],
      "res": 4
    },
    "bike-fork-blackgold": {
      "vb": [
        -6,
        -5,
        12,
        37
      ],
      "res": 4
    },
    "bike-fork-gold": {
      "vb": [
        -6,
        -5,
        12,
        37
      ],
      "res": 4
    },
    "bike-fork-jungle": {
      "vb": [
        -6,
        -5,
        12,
        37
      ],
      "res": 4
    },
    "bike-fork-starter": {
      "vb": [
        -6,
        -5,
        12,
        37
      ],
      "res": 4
    },
    "bike-fork-thai": {
      "vb": [
        -6,
        -5,
        12,
        37
      ],
      "res": 4
    },
    "bike-fork": {
      "vb": [
        -6,
        -5,
        12,
        37
      ],
      "res": 4
    },
    "bike-gold": {
      "vb": [
        -58,
        -82,
        108,
        82
      ],
      "res": 4
    },
    "bike-jungle": {
      "vb": [
        -48,
        -58,
        80,
        48
      ],
      "res": 4
    },
    "bike-pillion": {
      "vb": [
        -49,
        -44,
        36,
        19
      ],
      "res": 4
    },
    "bike-shock-blackgold": {
      "vb": [
        -4,
        -2,
        8,
        20
      ],
      "res": 4
    },
    "bike-shock-gold": {
      "vb": [
        -4,
        -2,
        8,
        20
      ],
      "res": 4
    },
    "bike-shock-jungle": {
      "vb": [
        -4,
        -2,
        8,
        20
      ],
      "res": 4
    },
    "bike-shock-thai": {
      "vb": [
        -4,
        -2,
        8,
        20
      ],
      "res": 4
    },
    "bike-shock": {
      "vb": [
        -4,
        -2,
        8,
        20
      ],
      "res": 4
    },
    "bike-starter": {
      "vb": [
        -50,
        -60,
        100,
        60
      ],
      "res": 4
    },
    "bike-swingarm-blackgold": {
      "vb": [
        -31,
        -6,
        37,
        15
      ],
      "res": 4
    },
    "bike-swingarm-gold": {
      "vb": [
        -31,
        -6,
        37,
        15
      ],
      "res": 4
    },
    "bike-swingarm-jungle": {
      "vb": [
        -31,
        -6,
        37,
        15
      ],
      "res": 4
    },
    "bike-swingarm-thai": {
      "vb": [
        -31,
        -6,
        37,
        15
      ],
      "res": 4
    },
    "bike-swingarm": {
      "vb": [
        -31,
        -6,
        37,
        15
      ],
      "res": 4
    },
    "bike-thai": {
      "vb": [
        -58,
        -62,
        116,
        62
      ],
      "res": 4
    },
    "boar-body": {
      "vb": [
        -44,
        -46,
        70,
        40
      ],
      "res": 4
    },
    "boar-leg": {
      "vb": [
        -3,
        -2,
        6,
        18
      ],
      "res": 4
    },
    "boulder-shade": {
      "vb": [
        -55,
        -55,
        110,
        110
      ],
      "res": 4
    },
    "boulder": {
      "vb": [
        -60,
        -60,
        120,
        120
      ],
      "res": 4
    },
    "cat-bandana": {
      "vb": [
        -12,
        -22,
        24,
        26
      ],
      "res": 4
    },
    "cat-blink": {
      "vb": [
        -3,
        -15,
        10,
        10
      ],
      "res": 4
    },
    "cat-body-run": {
      "vb": [
        -16,
        -20,
        32,
        20
      ],
      "res": 4
    },
    "cat-body": {
      "vb": [
        -14,
        -24,
        26,
        26
      ],
      "res": 4
    },
    "cat-foreleg": {
      "vb": [
        -8,
        -6,
        18,
        24
      ],
      "res": 4
    },
    "cat-glasses": {
      "vb": [
        -12,
        -22,
        24,
        26
      ],
      "res": 4
    },
    "cat-head": {
      "vb": [
        -12,
        -22,
        24,
        26
      ],
      "res": 4
    },
    "cat-hindleg": {
      "vb": [
        -8,
        -6,
        18,
        24
      ],
      "res": 4
    },
    "cat-tail": {
      "vb": [
        -14,
        -24,
        18,
        26
      ],
      "res": 4
    },
    "cat-vest-run": {
      "vb": [
        -16,
        -20,
        32,
        20
      ],
      "res": 4
    },
    "cat-vest": {
      "vb": [
        -14,
        -24,
        26,
        26
      ],
      "res": 4
    },
    "coin": {
      "vb": [
        -12,
        -12,
        24,
        24
      ],
      "res": 4
    },
    "dog-bandana": {
      "vb": [
        -12,
        -22,
        28,
        28
      ],
      "res": 4
    },
    "dog-body-run": {
      "vb": [
        -18,
        -24,
        36,
        24
      ],
      "res": 4
    },
    "dog-body": {
      "vb": [
        -16,
        -28,
        32,
        30
      ],
      "res": 4
    },
    "dog-cape": {
      "vb": [
        -16,
        -28,
        32,
        30
      ],
      "res": 4
    },
    "dog-collar": {
      "vb": [
        -12,
        -22,
        28,
        28
      ],
      "res": 4
    },
    "dog-foreleg": {
      "vb": [
        -8,
        -6,
        18,
        24
      ],
      "res": 4
    },
    "dog-head": {
      "vb": [
        -12,
        -22,
        28,
        28
      ],
      "res": 4
    },
    "dog-hindleg": {
      "vb": [
        -8,
        -6,
        18,
        24
      ],
      "res": 4
    },
    "dog-jaw": {
      "vb": [
        0,
        -9,
        16,
        15
      ],
      "res": 4
    },
    "dog-tail": {
      "vb": [
        -12,
        -14,
        14,
        16
      ],
      "res": 4
    },
    "eagle-band": {
      "vb": [
        -30,
        -28,
        50,
        32
      ],
      "res": 4
    },
    "eagle-body": {
      "vb": [
        -30,
        -28,
        50,
        32
      ],
      "res": 4
    },
    "eagle-folded-gold": {
      "vb": [
        -18,
        -34,
        36,
        36
      ],
      "res": 4
    },
    "eagle-inner-wing-gold": {
      "vb": [
        -24,
        -13,
        29,
        21
      ],
      "res": 4
    },
    "eagle-inner-wing": {
      "vb": [
        -24,
        -13,
        29,
        21
      ],
      "res": 4
    },
    "eagle-perched-head": {
      "vb": [
        -3,
        -28,
        24,
        20
      ],
      "res": 4
    },
    "eagle-perched": {
      "vb": [
        -18,
        -34,
        36,
        36
      ],
      "res": 4
    },
    "eagle-wing-gold": {
      "vb": [
        -46,
        -22,
        50,
        28
      ],
      "res": 4
    },
    "eagle-wing": {
      "vb": [
        -46,
        -22,
        50,
        28
      ],
      "res": 4
    },
    "elephant-blanket": {
      "vb": [
        -48,
        -72,
        84,
        50
      ],
      "res": 4
    },
    "elephant-body": {
      "vb": [
        -48,
        -72,
        84,
        50
      ],
      "res": 4
    },
    "elephant-calf": {
      "vb": [
        -8,
        -4,
        16,
        23
      ],
      "res": 4
    },
    "elephant-ear": {
      "vb": [
        -22,
        -14,
        27,
        33
      ],
      "res": 4
    },
    "elephant-foot": {
      "vb": [
        -8,
        -9,
        17,
        12
      ],
      "res": 4
    },
    "elephant-handhold": {
      "vb": [
        -11,
        -13,
        33,
        26
      ],
      "res": 4
    },
    "elephant-head": {
      "vb": [
        -12,
        -22,
        36,
        36
      ],
      "res": 4
    },
    "elephant-headdress": {
      "vb": [
        -12,
        -22,
        36,
        36
      ],
      "res": 4
    },
    "elephant-hindleg": {
      "vb": [
        -9,
        -3,
        18,
        24
      ],
      "res": 4
    },
    "elephant-leg": {
      "vb": [
        -9,
        -3,
        18,
        24
      ],
      "res": 4
    },
    "elephant-trunk-mid": {
      "vb": [
        -8,
        -4,
        16,
        22
      ],
      "res": 4
    },
    "elephant-trunk-tip": {
      "vb": [
        -7,
        -4,
        18,
        19
      ],
      "res": 4
    },
    "elephant-trunk": {
      "vb": [
        -8,
        -4,
        18,
        21
      ],
      "res": 4
    },
    "fx-contact": {
      "vb": [
        -32,
        -5,
        64,
        10
      ],
      "res": 4
    },
    "fx-headlamp": {
      "vb": [
        -4,
        -16,
        98,
        46
      ],
      "res": 4
    },
    "ob-block": {
      "vb": [
        -26,
        -42,
        52,
        48
      ],
      "res": 3
    },
    "ob-log": {
      "vb": [
        -60,
        -36,
        120,
        42
      ],
      "res": 3
    },
    "ob-mud": {
      "vb": [
        -68,
        -14,
        136,
        20
      ],
      "res": 4
    },
    "ob-paddy": {
      "vb": [
        -68,
        -14,
        136,
        20
      ],
      "res": 4
    },
    "ob-pillar": {
      "vb": [
        -38,
        -76,
        76,
        82
      ],
      "res": 3
    },
    "ob-rock-big": {
      "vb": [
        -42,
        -66,
        84,
        72
      ],
      "res": 3
    },
    "ob-rock-small": {
      "vb": [
        -26,
        -42,
        52,
        48
      ],
      "res": 3
    },
    "ob-vine-canopy": {
      "vb": [
        -100,
        -230,
        200,
        100
      ],
      "res": 3
    },
    "ob-vine": {
      "vb": [
        -9.51,
        0,
        17.32,
        66
      ],
      "res": 5.427251732101617
    },
    "prop-cliff-warning": {
      "vb": [
        -16,
        -49,
        33,
        53
      ],
      "res": 4
    },
    "prop-sign": {
      "vb": [
        -26,
        -64,
        52,
        68
      ],
      "res": 4
    },
    "prop-stump": {
      "vb": [
        -14,
        -24,
        28,
        28
      ],
      "res": 4
    },
    "prop-zone-crosspiece": {
      "vb": [
        -50,
        -101,
        100,
        51
      ],
      "res": 4
    },
    "prop-zone-sign": {
      "vb": [
        -50,
        -100,
        100,
        104
      ],
      "res": 4
    },
    "rider-acc-apron": {
      "vb": [
        -14,
        -28,
        28,
        32
      ],
      "res": 4
    },
    "rider-acc-default": {
      "vb": [
        -15,
        -25,
        24,
        32
      ],
      "res": 4
    },
    "rider-acc-explorer": {
      "vb": [
        -14,
        -28,
        28,
        32
      ],
      "res": 4
    },
    "rider-acc-floral": {
      "vb": [
        -14,
        -28,
        28,
        32
      ],
      "res": 4
    },
    "rider-acc-songkran": {
      "vb": [
        -14,
        -28,
        28,
        32
      ],
      "res": 4
    },
    "rider-forearm": {
      "vb": [
        -3,
        -4,
        17,
        8
      ],
      "res": 4
    },
    "rider-head-turn": {
      "vb": [
        -14,
        -24,
        28,
        28
      ],
      "res": 4
    },
    "rider-head": {
      "vb": [
        -14,
        -24,
        28,
        28
      ],
      "res": 4
    },
    "rider-shin-jeans": {
      "vb": [
        -4,
        -11,
        20,
        16
      ],
      "res": 4
    },
    "rider-shin-khaki": {
      "vb": [
        -4,
        -11,
        20,
        16
      ],
      "res": 4
    },
    "rider-thigh-jeans": {
      "vb": [
        -4,
        -5,
        18,
        10
      ],
      "res": 4
    },
    "rider-thigh-khaki": {
      "vb": [
        -4,
        -5,
        18,
        10
      ],
      "res": 4
    },
    "rider-torso-apron": {
      "vb": [
        -11,
        -26,
        22,
        30
      ],
      "res": 4
    },
    "rider-torso-default": {
      "vb": [
        -11,
        -26,
        22,
        30
      ],
      "res": 4
    },
    "rider-torso-explorer": {
      "vb": [
        -11,
        -26,
        22,
        30
      ],
      "res": 4
    },
    "rider-torso-floral": {
      "vb": [
        -11,
        -26,
        22,
        30
      ],
      "res": 4
    },
    "rider-torso-songkran": {
      "vb": [
        -11,
        -26,
        22,
        30
      ],
      "res": 4
    },
    "rider-upperarm-apron": {
      "vb": [
        -4,
        -4,
        17,
        8
      ],
      "res": 4
    },
    "rider-upperarm-default": {
      "vb": [
        -4,
        -4,
        17,
        8
      ],
      "res": 4
    },
    "rider-upperarm-explorer": {
      "vb": [
        -4,
        -4,
        17,
        8
      ],
      "res": 4
    },
    "rider-upperarm-floral": {
      "vb": [
        -4,
        -4,
        17,
        8
      ],
      "res": 4
    },
    "rider-upperarm-songkran": {
      "vb": [
        -4,
        -4,
        17,
        8
      ],
      "res": 4
    },
    "sky-cloud-a": {
      "vb": [
        -80,
        -44,
        160,
        60
      ],
      "res": 4
    },
    "sky-cloud-b": {
      "vb": [
        -60,
        -36,
        120,
        48
      ],
      "res": 4
    },
    "ui-hand": {
      "vb": [
        -14,
        -3,
        40,
        52
      ],
      "res": 4
    },
    "ui-pursuit-edge": {
      "vb": [
        0,
        0,
        64,
        4
      ],
      "res": 4
    },
    "wheel-blackgold": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-gold": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-jungle": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-rolling-blackgold": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-rolling-gold": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-rolling-jungle": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-rolling-starter": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-rolling-thai": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-rolling": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-spokes-blackgold": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-spokes-gold": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-spokes-jungle": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-spokes-starter": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-spokes-thai": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-spokes": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-starter": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel-thai": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "wheel": {
      "vb": [
        -15,
        -15,
        30,
        30
      ],
      "res": 4
    },
    "vista-bamboo": {
      "vb": [
        0,
        0,
        1728,
        576
      ],
      "res": 1
    },
    "vista-jungle": {
      "vb": [
        0,
        0,
        1728,
        576
      ],
      "res": 1
    },
    "vista-river": {
      "vb": [
        0,
        0,
        1728,
        576
      ],
      "res": 1
    },
    "vista-temple": {
      "vb": [
        0,
        0,
        1728,
        576
      ],
      "res": 1
    },
    "vista-terraces": {
      "vb": [
        0,
        0,
        1728,
        576
      ],
      "res": 1
    },
    "trailhead": {
      "vb": [
        0,
        0,
        1600,
        900
      ],
      "res": 1
    },
    "chaser-granite": {
      "vb": [
        -56,
        -56,
        112,
        112
      ],
      "res": 1
    },
    "trail-earth": {
      "vb": [
        0,
        0,
        1056,
        528
      ],
      "res": 1
    },
    "trail-seam": {
      "vb": [
        -380,
        -88.5,
        760,
        177
      ],
      "res": 1
    },
    "forest-fig": {
      "vb": [
        -120,
        -120,
        240,
        120
      ],
      "res": 2.1666666666666665
    },
    "bamboo-walk": {
      "vb": [
        -120,
        -146,
        240,
        146
      ],
      "res": 2.1666666666666665
    },
    "field-granary": {
      "vb": [
        -120,
        -100,
        240,
        100
      ],
      "res": 2.1666666666666665
    },
    "river-skiff": {
      "vb": [
        -120,
        -100,
        240,
        100
      ],
      "res": 2.1666666666666665
    },
    "bg-ravine-bank": {
      "vb": [
        0,
        0,
        150,
        100
      ],
      "res": 2.986666666666667
    },
    "bg-rice": {
      "vb": [
        -45,
        -43,
        90,
        45
      ],
      "res": 2.8666666666666667
    }
  };

  // tests/cocos-preview/cc-mock.ts
  var _decorator = {
    ccclass: (_name) => (c) => c,
    property: (a, b, c) => {
      if (typeof b === "string") return void 0;
      return () => void 0;
    }
  };
  var Vec3 = class _Vec3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    clone() {
      return new _Vec3(this.x, this.y, this.z);
    }
  };
  var Size = class {
    constructor(width = 0, height = 0) {
      this.width = width;
      this.height = height;
    }
  };
  var Color = class {
    constructor(r = 255, g = 255, b = 255, a = 255) {
      this.r = r;
      this.g = g;
      this.b = b;
      this.a = a;
    }
    fromHEX(hex) {
      const h = hex.replace("#", "");
      this.r = parseInt(h.slice(0, 2), 16);
      this.g = parseInt(h.slice(2, 4), 16);
      this.b = parseInt(h.slice(4, 6), 16);
      this.a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
      return this;
    }
    css() {
      return `rgba(${this.r},${this.g},${this.b},${this.a / 255})`;
    }
  };
  var Component = class {
  };
  var Node = class {
    constructor(name = "node") {
      this.active = true;
      this.layer = 1 << 25;
      this.position = new Vec3();
      this.scale = new Vec3(1, 1, 1);
      this.eulerAngles = new Vec3();
      this.parent = null;
      this.children = [];
      this.components = [];
      this.handlers = /* @__PURE__ */ new Map();
      this.destroyed = false;
      this.name = name;
    }
    addChild(c) {
      c.parent = this;
      this.children.push(c);
    }
    destroyAllChildren() {
      for (const c of this.children) c.destroyed = true;
      this.children = [];
    }
    destroy() {
      this.destroyed = true;
      if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
      return true;
    }
    setPosition(x, y = 0, z = 0) {
      if (typeof x === "number") this.position = new Vec3(x, y, z);
      else this.position = x.clone();
    }
    setScale(x, y, z = 1) {
      this.scale = new Vec3(x, y, z);
    }
    setRotationFromEuler(x, y, z) {
      this.eulerAngles = new Vec3(x, y, z);
    }
    addComponent(type) {
      if (type.requiresTransform && !this.getComponent(UITransform)) this.addComponent(UITransform);
      const c = new type();
      c.node = this;
      this.components.push(c);
      return c;
    }
    getComponent(type) {
      var _a3, _b;
      if (typeof type === "string") return (_a3 = this.components.find((c) => c.constructor.ccName === type)) != null ? _a3 : null;
      return (_b = this.components.find((c) => c instanceof type)) != null ? _b : null;
    }
    on(ev, cb, target) {
      var _a3;
      const l = (_a3 = this.handlers.get(ev)) != null ? _a3 : [];
      l.push({ cb, target });
      this.handlers.set(ev, l);
    }
    off(ev, cb) {
      var _a3;
      this.handlers.set(ev, ((_a3 = this.handlers.get(ev)) != null ? _a3 : []).filter((h) => h.cb !== cb));
    }
    emit(ev, ...args) {
      var _a3;
      for (const h of (_a3 = this.handlers.get(ev)) != null ? _a3 : []) h.cb.apply(h.target, args);
    }
    get touchEnabled() {
      return ["touch-start", "touch-end"].some((e) => {
        var _a3;
        return ((_a3 = this.handlers.get(e)) != null ? _a3 : []).length > 0;
      });
    }
    get activeInHierarchy() {
      let n = this;
      while (n) {
        if (!n.active || n.destroyed) return false;
        n = n.parent;
      }
      return true;
    }
    /** 世界变换 [a b c d e f](Cocos 坐标, y 向上): x' = a x + c y + e, y' = b x + d y + f。 */
    worldMatrix() {
      let M = [1, 0, 0, 1, 0, 0];
      const chain = [];
      for (let n = this; n; n = n.parent) chain.unshift(n);
      for (const n of chain) {
        const r = n.eulerAngles.z * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
        const L = [cs * n.scale.x, sn * n.scale.x, -sn * n.scale.y, cs * n.scale.y, n.position.x, n.position.y];
        const [a, b, c, d, e, f] = M;
        M = [a * L[0] + c * L[1], b * L[0] + d * L[1], a * L[2] + c * L[3], b * L[2] + d * L[3], a * L[4] + c * L[5] + e, b * L[4] + d * L[5] + f];
      }
      return M;
    }
  };
  Node.EventType = { TOUCH_START: "touch-start", TOUCH_MOVE: "touch-move", TOUCH_END: "touch-end", TOUCH_CANCEL: "touch-cancel" };
  var UITransform = class extends Component {
    constructor() {
      super(...arguments);
      this.width = 0;
      this.height = 0;
      this.ax = 0.5;
      this.ay = 0.5;
    }
    setContentSize(w, h) {
      this.width = w;
      this.height = h;
    }
    setAnchorPoint(x, y) {
      this.ax = x;
      this.ay = y;
    }
  };
  UITransform.ccName = "cc.UITransform";
  var Graphics = class extends Component {
    constructor() {
      super(...arguments);
      this.lineWidth = 1;
      // 跟真 Cocos 一样: 赋值时把颜色复制进来(Pen 复用同一个临时 Color 对象, 不复制的话描边色会把填充色覆盖掉)
      this._stroke = new Color(0, 0, 0);
      this._fill = new Color(255, 255, 255);
      this.ops = [];
      this.batch = [];
      this.reset = false;
    }
    get strokeColor() {
      return this._stroke;
    }
    set strokeColor(c) {
      this._stroke = new Color(c.r, c.g, c.b, c.a);
    }
    get fillColor() {
      return this._fill;
    }
    set fillColor(c) {
      this._fill = new Color(c.r, c.g, c.b, c.a);
    }
    clear() {
      this.ops = [];
      this.batch = [];
      this.reset = false;
    }
    add(c) {
      if (this.reset) {
        this.batch = [];
        this.reset = false;
      }
      this.batch.push(c);
    }
    moveTo(x, y) {
      this.add({ t: "M", p: [x, y] });
    }
    lineTo(x, y) {
      this.add({ t: "L", p: [x, y] });
    }
    quadraticCurveTo(cx, cy, x, y) {
      this.add({ t: "Q", p: [cx, cy, x, y] });
    }
    bezierCurveTo() {
    }
    close() {
      this.add({ t: "Z", p: [] });
    }
    fill() {
      this.ops.push({ kind: "fill", paths: [...this.batch], color: this.fillColor.css(), width: 0 });
      this.reset = true;
    }
    stroke() {
      this.ops.push({ kind: "stroke", paths: [...this.batch], color: this.strokeColor.css(), width: this.lineWidth });
      this.reset = true;
    }
  };
  Graphics.requiresTransform = true;
  var tintBudget = 24 * 1024 * 1024;
  var tintByImage = /* @__PURE__ */ new WeakMap();
  var tintByUse = /* @__PURE__ */ new Set();
  var tintFrame = 0;
  var tintBytes = 0;
  function tinted(img, r, g, b) {
    const quantize = (v) => Math.round(v / 8) * 8;
    const color = `rgb(${quantize(r)},${quantize(g)},${quantize(b)})`;
    let surfaces = tintByImage.get(img);
    if (!surfaces) {
      surfaces = [];
      tintByImage.set(img, surfaces);
    }
    let slot = surfaces.find((s) => s.color === color);
    if (!slot) {
      slot = surfaces.find((s) => s.frame !== tintFrame);
      if (!slot) {
        const canvas2 = document.createElement("canvas");
        canvas2.width = img.naturalWidth || img.width;
        canvas2.height = img.naturalHeight || img.height;
        slot = { image: img, canvas: canvas2, color, frame: -1 };
        surfaces.push(slot);
        tintBytes += canvas2.width * canvas2.height * 4;
      }
      const cv = slot.canvas, ctx2 = cv.getContext("2d");
      ctx2.globalCompositeOperation = "source-over";
      ctx2.clearRect(0, 0, cv.width, cv.height);
      ctx2.drawImage(img, 0, 0);
      ctx2.globalCompositeOperation = "multiply";
      ctx2.fillStyle = color;
      ctx2.fillRect(0, 0, cv.width, cv.height);
      ctx2.globalCompositeOperation = "destination-in";
      ctx2.drawImage(img, 0, 0);
      slot.color = color;
    }
    if (slot.frame !== tintFrame) {
      slot.frame = tintFrame;
      tintByUse.delete(slot);
      tintByUse.add(slot);
    }
    return slot.canvas;
  }
  function trimTintSurfaces() {
    if (tintBytes <= tintBudget) return;
    for (const slot of tintByUse) {
      if (slot.frame === tintFrame || tintBytes <= tintBudget) break;
      const siblings = tintByImage.get(slot.image);
      siblings.splice(siblings.indexOf(slot), 1);
      tintByUse.delete(slot);
      tintBytes -= slot.canvas.width * slot.canvas.height * 4;
      slot.canvas.width = slot.canvas.height = 0;
    }
  }
  var Mask = class extends Component {
    constructor() {
      super(...arguments);
      this.value = 0;
    }
    get type() {
      return this.value;
    }
    set type(value) {
      this.value = value;
      if (!this.node.getComponent(Graphics)) this.node.addComponent(Graphics);
    }
  };
  Mask.Type = { GRAPHICS_STENCIL: 2 };
  var SpriteFrame = class {
    constructor() {
      this.name = "";
      this.img = null;
    }
  };
  var wantedLoops = /* @__PURE__ */ new Set();
  function retryPreviewLoops() {
    for (const source of wantedLoops) source.retryLoop();
  }
  var AudioClip = class {
    constructor() {
      this.name = "";
      this.url = "";
    }
  };
  var AudioSource = class extends Component {
    constructor() {
      super(...arguments);
      this.track = null;
      this.media = null;
      this.gain = 1;
      this.loop = false;
      this.playOnAwake = false;
    }
    get volume() {
      return this.gain;
    }
    set volume(value) {
      var _a3;
      this.gain = value;
      if (this.media) this.media.volume = value;
      (_a3 = this.bufferLoop) == null ? void 0 : _a3.setVolume(value);
    }
    get clip() {
      return this.track;
    }
    set clip(track) {
      if (this.track === track) return;
      if (this.media || this.bufferLoop) this.pause();
      this.bufferLoop = void 0;
      if (this.media) {
        this.media.removeAttribute("src");
        this.media.load();
      }
      this.track = track;
      this.media = null;
      if (track && typeof Audio !== "undefined") {
        if (this.loop && typeof AudioContext !== "undefined") {
          this.bufferLoop = new PreviewAudioLoop(track.name, track.url, this.gain);
          return;
        }
        const media = new Audio();
        media.preload = track.name === "trail-music" ? "none" : "auto";
        media.loop = this.loop;
        media.volume = this.gain;
        media.src = track.url;
        this.media = media;
      }
    }
    play() {
      const media = this.media;
      if (!media && !this.bufferLoop) return;
      if (this.loop) {
        wantedLoops.add(this);
        this.retryLoop();
      } else if (media && media.readyState >= 2) {
        void media.play().catch(() => {
        });
      }
    }
    retryLoop() {
      var _a3;
      if (this.bufferLoop) void this.bufferLoop.play();
      else if ((_a3 = this.media) == null ? void 0 : _a3.paused) void this.media.play().catch(() => {
      });
    }
    pause() {
      var _a3, _b;
      wantedLoops.delete(this);
      (_a3 = this.media) == null ? void 0 : _a3.pause();
      (_b = this.bufferLoop) == null ? void 0 : _b.pause();
    }
    stop() {
      var _a3, _b;
      this.pause();
      (_a3 = this.bufferLoop) == null ? void 0 : _a3.pause(true);
      if ((_b = this.media) == null ? void 0 : _b.readyState) this.media.currentTime = 0;
    }
  };
  var SpriteSizeMode = /* @__PURE__ */ ((SpriteSizeMode2) => {
    SpriteSizeMode2[SpriteSizeMode2["CUSTOM"] = 0] = "CUSTOM";
    SpriteSizeMode2[SpriteSizeMode2["TRIMMED"] = 1] = "TRIMMED";
    SpriteSizeMode2[SpriteSizeMode2["RAW"] = 2] = "RAW";
    return SpriteSizeMode2;
  })(SpriteSizeMode || {});
  var Sprite = class extends Component {
    constructor() {
      super(...arguments);
      this.spriteFrame = null;
      this.sizeMode = 0 /* CUSTOM */;
      this.color = new Color();
    }
  };
  Sprite.requiresTransform = true;
  Sprite.SizeMode = SpriteSizeMode;
  var resources = {
    load(path, type, cb) {
      if (type !== AudioClip) throw new Error("Unsupported single resource " + path);
      const name = path.split("/").pop();
      cb(null, Object.assign(new AudioClip(), { name, url: "../../assets/resources/" + path + ".m4a" }));
    },
    loadDir(dir, type, cb) {
      if (typeof Image === "undefined") {
        cb(null, []);
        return;
      }
      const names = Object.keys(ART_PARTS);
      const out = [];
      let left = names.length;
      if (!left) {
        cb(null, []);
        return;
      }
      for (const n of names) {
        const img = new Image();
        img.onload = img.onerror = () => {
          if (img.naturalWidth) {
            const f = new SpriteFrame();
            f.name = n;
            f.img = img;
            out.push(f);
          }
          if (--left === 0) cb(null, out);
        };
        img.src = "../../assets/resources/" + dir + "/" + n + (n.startsWith("vista-") || n === "trailhead" || n === "trail-earth" ? ".jpg" : ".png");
      }
    }
  };
  var HorizontalTextAlignment = /* @__PURE__ */ ((HorizontalTextAlignment2) => {
    HorizontalTextAlignment2[HorizontalTextAlignment2["LEFT"] = 0] = "LEFT";
    HorizontalTextAlignment2[HorizontalTextAlignment2["CENTER"] = 1] = "CENTER";
    HorizontalTextAlignment2[HorizontalTextAlignment2["RIGHT"] = 2] = "RIGHT";
    return HorizontalTextAlignment2;
  })(HorizontalTextAlignment || {});
  var textMeasure = null;
  var systemFont = (size, bold) => `${bold ? "bold " : ""}${size}px system-ui, "Apple Color Emoji", sans-serif`;
  var _Label = class _Label extends Component {
    constructor() {
      super(...arguments);
      this.overflow = _Label.Overflow.NONE;
      this.enableWrapText = true;
      this.actualFontSize = 20;
      this.string = "";
      this.fontSize = 20;
      this.lineHeight = 24;
      this.isBold = false;
      this.color = new Color();
      this.horizontalAlign = 1 /* CENTER */;
    }
    updateRenderData(_force = false) {
      if (this.overflow !== _Label.Overflow.NONE) return;
      if (!textMeasure && typeof document !== "undefined") textMeasure = document.createElement("canvas").getContext("2d");
      if (textMeasure) textMeasure.font = systemFont(this.fontSize, this.isBold);
      const lines = this.string.split("\n");
      const width = Math.max(...lines.map((line2) => textMeasure ? textMeasure.measureText(line2).width : line2.length * this.fontSize));
      this.node.getComponent(UITransform).setContentSize(width, lines.length * this.lineHeight);
    }
  };
  _Label.requiresTransform = true;
  _Label.HorizontalAlign = HorizontalTextAlignment;
  _Label.Overflow = { NONE: 0, SHRINK: 2 };
  var Label = _Label;
  var EventKeyboard = class {
    constructor(keyCode) {
      this.keyCode = keyCode;
    }
  };
  var globalHandlers = /* @__PURE__ */ new Map();
  var Input = { EventType: { TOUCH_START: "touch-start", TOUCH_END: "touch-end", TOUCH_CANCEL: "touch-cancel", KEY_DOWN: "keydown", KEY_UP: "keyup" } };
  var input = {
    on(t2, cb, target) {
      var _a3;
      const l = (_a3 = globalHandlers.get(t2)) != null ? _a3 : [];
      l.push({ cb, target });
      globalHandlers.set(t2, l);
    },
    off(t2, cb) {
      var _a3;
      globalHandlers.set(t2, ((_a3 = globalHandlers.get(t2)) != null ? _a3 : []).filter((h) => h.cb !== cb));
    },
    emit(t2, ...a) {
      var _a3;
      for (const h of (_a3 = globalHandlers.get(t2)) != null ? _a3 : []) h.cb.apply(h.target, a);
    }
  };
  var Game = class {
  };
  Game.EVENT_HIDE = "hide";
  Game.EVENT_SHOW = "show";
  var gameHandlers = /* @__PURE__ */ new Map();
  var game = {
    on(t2, cb, target) {
      var _a3;
      const l = (_a3 = gameHandlers.get(t2)) != null ? _a3 : [];
      l.push({ cb, target });
      gameHandlers.set(t2, l);
    },
    off(t2, cb) {
      var _a3;
      gameHandlers.set(t2, ((_a3 = gameHandlers.get(t2)) != null ? _a3 : []).filter((h) => h.cb !== cb));
    },
    emit(t2) {
      var _a3;
      for (const h of (_a3 = gameHandlers.get(t2)) != null ? _a3 : []) h.cb.apply(h.target);
    }
  };
  var mockScreen = { width: 1280, height: 720 };
  var viewEvents = new Node("ViewEvents");
  var view = {
    getVisibleSize: () => new Size(mockScreen.width, mockScreen.height),
    getVisibleOrigin: () => ({ x: 0, y: 0 }),
    on: viewEvents.on.bind(viewEvents),
    off: viewEvents.off.bind(viewEvents)
  };
  var safeInsets = { left: 0, right: 0, top: 0, bottom: 0 };
  function resizeScreen(width, height, insets = { left: 0, right: 0, top: 0, bottom: 0 }) {
    mockScreen.width = width;
    mockScreen.height = height;
    safeInsets = insets;
    viewEvents.emit("canvas-resize");
  }
  var sys = {
    get languageCode() {
      return typeof navigator === "undefined" ? "en" : navigator.language;
    },
    localStorage: { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) },
    getSafeAreaRect: () => ({ x: safeInsets.left, y: safeInsets.bottom, width: mockScreen.width - safeInsets.left - safeInsets.right, height: mockScreen.height - safeInsets.top - safeInsets.bottom })
  };
  function walk(n, fn) {
    if (!n.active || n.destroyed) return;
    fn(n);
    for (const c of n.children) walk(c, fn);
  }
  function renderTree(root2, ctx2) {
    tintFrame++;
    const W = mockScreen.width, H = mockScreen.height;
    ctx2.setTransform(1, 0, 0, 1, 0, 0);
    ctx2.fillStyle = "#000";
    ctx2.fillRect(0, 0, W, H);
    function drawNode(n) {
      var _a3;
      if (!n.active || n.destroyed) return;
      const stencil = n.getComponent(Mask);
      if (stencil) ctx2.save();
      const [a, b, c, d, e, f] = n.worldMatrix();
      ctx2.setTransform(a, -b, c, -d, W / 2 + e, H / 2 - f);
      for (const c2 of n.components) {
        if (c2 instanceof Graphics) {
          for (const op of c2.ops) {
            ctx2.beginPath();
            for (const cmd of op.paths) {
              if (cmd.t === "M") ctx2.moveTo(cmd.p[0], cmd.p[1]);
              else if (cmd.t === "L") ctx2.lineTo(cmd.p[0], cmd.p[1]);
              else if (cmd.t === "Q") ctx2.quadraticCurveTo(cmd.p[0], cmd.p[1], cmd.p[2], cmd.p[3]);
              else ctx2.closePath();
            }
            if (stencil) ctx2.clip();
            else if (op.kind === "fill") {
              ctx2.fillStyle = op.color;
              ctx2.fill("nonzero");
            } else {
              ctx2.strokeStyle = op.color;
              ctx2.lineWidth = op.width;
              ctx2.lineJoin = "round";
              ctx2.lineCap = "round";
              ctx2.stroke();
            }
          }
        } else if (c2 instanceof Sprite && ((_a3 = c2.spriteFrame) == null ? void 0 : _a3.img)) {
          const ui = n.getComponent(UITransform);
          ctx2.save();
          ctx2.scale(1, -1);
          ctx2.globalAlpha = c2.color.a / 255;
          const col = c2.color, img = c2.spriteFrame.img;
          const src = col.r >= 250 && col.g >= 250 && col.b >= 250 ? img : tinted(img, col.r, col.g, col.b);
          ctx2.drawImage(src, -ui.ax * ui.width, -(1 - ui.ay) * ui.height, ui.width, ui.height);
          ctx2.restore();
        } else if (c2 instanceof Label && c2.string) {
          const ui = n.getComponent(UITransform);
          ctx2.save();
          ctx2.scale(1, -1);
          ctx2.font = systemFont(c2.fontSize, c2.isBold);
          const lines = c2.string.split("\n");
          c2.actualFontSize = c2.fontSize;
          if (ui && c2.overflow === Label.Overflow.SHRINK && ui.width > 0) {
            const width = Math.max(...lines.map((line2) => ctx2.measureText(line2).width));
            if (width > ui.width) c2.actualFontSize = Math.max(1, Math.floor(c2.fontSize * ui.width / width));
            ctx2.font = systemFont(c2.actualFontSize, c2.isBold);
          }
          ctx2.fillStyle = c2.color.css();
          ctx2.textBaseline = "middle";
          ctx2.textAlign = ui && ui.ax === 0 ? "left" : ui && ui.ax === 1 ? "right" : "center";
          const lineHeight = c2.lineHeight * c2.actualFontSize / c2.fontSize;
          lines.forEach((ln, i) => ctx2.fillText(ln, 0, (i - (lines.length - 1) / 2) * lineHeight));
          ctx2.restore();
        }
      }
      for (const c2 of n.children) drawNode(c2);
      if (stencil) ctx2.restore();
    }
    drawNode(root2);
    trimTintSurfaces();
  }
  var claimed = /* @__PURE__ */ new Map();
  function touch(kind, px, py, root2, id = 0) {
    retryPreviewLoops();
    const wx = px - mockScreen.width / 2, wy = mockScreen.height / 2 - py;
    const event = { getID: () => id };
    const contains = (n) => {
      const ui = n.getComponent(UITransform);
      if (!ui || !ui.width) return false;
      const [sx, , , sy, tx, ty] = n.worldMatrix();
      const x = tx - ui.width * ui.ax * sx, y = ty - ui.height * ui.ay * sy;
      return wx >= x && wx <= x + ui.width * sx && wy >= y && wy <= y + ui.height * sy;
    };
    if (kind === "down") {
      let target = null;
      walk(root2, (n) => {
        if (n.touchEnabled && contains(n)) target = n;
      });
      claimed.set(id, target);
    } else if (!claimed.has(id)) return;
    const node = claimed.get(id);
    const cancelled = kind === "cancel" || kind === "up" && node && !contains(node);
    const action = kind === "down" ? Node.EventType.TOUCH_START : cancelled ? Node.EventType.TOUCH_CANCEL : Node.EventType.TOUCH_END;
    if (kind !== "down") claimed.delete(id);
    if (node) {
      if (node.activeInHierarchy) node.emit(action, event);
    } else input.emit(action, event);
  }
  function key(kind, code) {
    retryPreviewLoops();
    input.emit(kind === "down" ? Input.EventType.KEY_DOWN : Input.EventType.KEY_UP, new EventKeyboard(code));
  }

  // assets/scripts/core.ts
  var OBSTACLES = {
    "rock-small": { w: 46, h: 38, hw: 18 },
    "rock-big": { w: 76, h: 60, hw: 30 },
    "log": { w: 110, h: 30, hw: 50 },
    "mud": { w: 130, h: 0, hw: 58 },
    "vine": { w: 60, h: 0, hw: 16 },
    "boar": { w: 64, h: 40, hw: 24 }
  };
  var BOAR_SPEED = 170;
  var BOAR_TRIGGER_PX = 700;
  var ZONES = [
    { id: "jungle", lengthM: 450, signature: ["bump", "rollers", "boar", "vine-log", "gap"], mul: {} },
    { id: "bamboo", lengthM: 500, signature: ["vine", "rock-vine", "vine-log", "log-vine-gap", "boar"], mul: { vine: 2.2, "rock-vine": 2, steep: 1.6, boar: 1.6, rock: 0.7 } },
    { id: "terraces", lengthM: 550, signature: ["ledge", "mud", "flat", "rollers"], mul: { ledge: 3, mud: 2.5, flat: 1.8, gap: 0.6, "gap-gap": 0.5, ramp: 0.7 } },
    { id: "temple", lengthM: 600, signature: ["big-rock", "rock-pair", "triple", "rise"], mul: { "big-rock": 1.8, rock: 1.3, "rock-pair": 1.5, rise: 1.8, ramp: 0.6, mud: 0.4 } },
    { id: "river", lengthM: 650, signature: ["gap", "gap-gap", "ramp-gap", "gap-rock", "rock-gap", "rock-gap-close", "dip"], mul: { gap: 1.8, "gap-gap": 1.8, log: 2, dip: 2, mud: 0.5, boar: 0.5 } }
  ];
  var ZONE_CYCLE_M = ZONES.reduce((a, z) => a + z.lengthM, 0);
  function zoneAt(distanceM) {
    const loops = Math.floor(Math.max(0, distanceM) / ZONE_CYCLE_M);
    let d = Math.max(0, distanceM) - loops * ZONE_CYCLE_M, start = loops * ZONE_CYCLE_M;
    for (let i = 0; i < ZONES.length; i++) {
      const z = ZONES[i];
      if (d < z.lengthM) return { zone: z, index: loops * ZONES.length + i, t: d / z.lengthM, startM: start };
      d -= z.lengthM;
      start += z.lengthM;
    }
    return { zone: ZONES[0], index: 0, t: 0, startM: 0 };
  }
  var VINE_CLEARANCE = 85;
  var RIDER_HEIGHT = 60;
  var MUD_SLOW_SEC = 0.6;
  var MUD_SLOW_FACTOR = 0.6;
  function obstacleContact(kind, heightAboveGround, grounded) {
    if (kind === "mud") return grounded ? "mud" : null;
    if (kind === "vine") return heightAboveGround + RIDER_HEIGHT > VINE_CLEARANCE ? "hit" : null;
    return heightAboveGround < OBSTACLES[kind].h - 10 ? "hit" : null;
  }
  var MAP_STEP = 10;
  var BASE_SLOPE = 0.3;
  var SLOPE_VAR = 0.14;
  var RAMP_LEN = 160;
  var RAMP_H = 60;
  var GAP_DROP_MIN = 30;
  var GAP_DROP_MAX = 70;
  var MAP_INTRO_PX = 700;
  var ANIMAL_COOLDOWN_PX = 1800;
  var ANIMAL_CHANCE = [0.35, 0.25, 0.18, 0.12];
  var ANIMAL_WEIGHTS = [["cat", 3], ["dog", 3], ["eagle", 2], ["elephant", 2]];
  var SAFE_LANDING_PX = 220;
  var BEATS = [
    { id: "coins", w: [3, 2, 1.5, 1] },
    { id: "ramp", w: [2, 2, 2, 1.5] },
    { id: "bump", w: [1.5, 1.5, 1, 1] },
    { id: "dip", w: [1, 1, 1, 0.5] },
    { id: "rock", w: [3, 3, 2, 2] },
    { id: "gap", w: [2, 2.5, 3, 3] },
    { id: "big-rock", w: [0.6, 1.5, 2, 2] },
    { id: "rock-pair", w: [1, 1.5, 2, 2] },
    { id: "rock-gap", w: [0.5, 1.2, 1.5, 2] },
    { id: "gap-rock", w: [0.5, 1.2, 1.5, 2] },
    { id: "triple", w: [0, 0.8, 1.5, 2] },
    { id: "gap-gap", w: [0, 0.6, 1, 2] },
    { id: "log", w: [2, 2, 1.5, 1.5] },
    { id: "mud", w: [1.5, 1.5, 1.5, 1] },
    { id: "vine", w: [1, 1.5, 2, 2] },
    { id: "rock-vine", w: [0.8, 1.2, 1.5, 1.5] },
    { id: "vine-log", w: [1.3, 1.4, 1.4, 1.5] },
    { id: "log-vine-gap", w: [0.6, 1.1, 1.5, 1.8] },
    // 地形节拍: 让下坡不规则(不放危险)
    { id: "steep", w: [1.5, 1.5, 1.5, 1.5] },
    { id: "flat", w: [1, 1, 1, 0.8] },
    { id: "rise", w: [1, 1, 1, 1] },
    { id: "ledge", w: [1.2, 1.2, 1.2, 1.2] },
    { id: "rollers", w: [1, 1, 1, 1] },
    { id: "boar", w: [0.8, 1.2, 1.5, 1.8] },
    // 组合: 石头紧贴崖口(一跳飞过两个, 得早跳) / 跳台口就是断崖(冲上去就能飞过去)
    { id: "rock-gap-close", w: [0.6, 1, 1.6, 2] },
    { id: "ramp-gap", w: [0.6, 1, 1.2, 1.2] }
  ];
  var WARMUP_M = 65;
  var FIRST_ANIMAL_DUE_M = 90;
  var REGIONAL_BEAT_INTERVAL_M = 105;
  var WARMUP_BEATS = ["coins", "rock", "gap", "ramp", "bump", "dip", "log", "mud", "flat", "steep", "rollers"];
  var QUIET_BEATS = /* @__PURE__ */ new Set(["coins", "ramp", "bump", "dip", "steep", "flat", "rise", "ledge", "rollers"]);
  var VINE_BEATS = /* @__PURE__ */ new Set(["vine", "rock-vine", "vine-log", "log-vine-gap"]);
  var LEAD_SEC = [[0.1, 0.4], [0, 0.3], [0, 0.2], [0, 0.1]];
  var JUMP_BONUS_MAX = 0.12;
  var REACT_SEC = 0.22;
  var MAP_LOOKAHEAD_PX = 3e3;
  function hazardSpacing(v) {
    const jv = JUMP_VELOCITY * (1 + JUMP_BONUS_MAX);
    const air = 2 * (jv + (BASE_SLOPE + SLOPE_VAR) * v) / GRAVITY;
    return v * (air + REACT_SEC) + 60;
  }
  function bridgeDeckSlope(deck) {
    return (deck.endY - deck.y) / (deck.endX - deck.x);
  }
  function bridgeDeckY(deck, x) {
    return deck.y + (x - deck.x) * bridgeDeckSlope(deck);
  }
  function mapBridgeDeckAt(map, x) {
    var _a3;
    if (!((_a3 = map.bridges) == null ? void 0 : _a3.length)) return;
    for (const bridge of map.bridges) {
      for (const deck of bridge.decks) if (x >= deck.x && x <= deck.endX) return deck;
    }
    return void 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a = a + 1831565813 >>> 0;
      let t2 = a;
      t2 = Math.imul(t2 ^ t2 >>> 15, t2 | 1);
      t2 ^= t2 + Math.imul(t2 ^ t2 >>> 7, t2 | 61);
      return ((t2 ^ t2 >>> 14) >>> 0) / 4294967296;
    };
  }
  function tierIndexForDistance(distanceM) {
    return distanceM >= 3e3 ? 3 : distanceM >= 1500 ? 2 : distanceM >= 500 ? 1 : 0;
  }
  function createMap(seed) {
    const rng = mulberry32(seed);
    const m = {
      seed,
      rng,
      x: -800,
      x0: -800,
      baseY: 0,
      ys: [],
      gaps: [],
      obstacles: [],
      coins: [],
      animals: [],
      ramps: [],
      bridges: [],
      lastBridgeZone: -1,
      lastAnimalX: -1e9,
      previousBeat: null,
      quietBeats: 0,
      beatsSinceVine: 0,
      hasGeneratedVine: false,
      lastRegionalBeatX: -Infinity,
      p1: rng() * 6.283,
      p2: rng() * 6.283,
      p3: rng() * 6.283
    };
    mapEmit(m, 800 + MAP_INTRO_PX, null);
    for (let i = 0; i < 5; i++) m.coins.push({ x: 300 + i * 45, h: 40 });
    return m;
  }
  function mapSlopeBase(m, x) {
    return BASE_SLOPE + SLOPE_VAR * (0.5 * Math.sin(x * 45e-4 + m.p1) + 0.3 * Math.sin(x * 0.011 + m.p2) + 0.2 * Math.sin(x * 0.023 + m.p3));
  }
  function mapEmit(m, len, offsetFn) {
    const n = Math.max(1, Math.ceil(len / MAP_STEP));
    for (let i = 0; i < n; i++) {
      m.baseY += mapSlopeBase(m, m.x) * MAP_STEP;
      m.ys.push(m.baseY + (offsetFn ? offsetFn(i / n) : 0));
      m.x += MAP_STEP;
    }
  }
  function mapRand(m, a, b) {
    return a + m.rng() * (b - a);
  }
  function mapShape(m, L, A) {
    mapEmit(m, L, (t2) => A * L * (t2 / 2 - Math.sin(2 * Math.PI * t2) / (4 * Math.PI)));
    m.baseY += A * L / 2;
  }
  function mapMaybeAnimal(m, x, tier, firstAnimalDue) {
    if (x - m.lastAnimalX < ANIMAL_COOLDOWN_PX) return false;
    if (!firstAnimalDue && m.rng() >= ANIMAL_CHANCE[tier]) return false;
    let total = 0;
    for (const a of ANIMAL_WEIGHTS) total += a[1];
    let r = m.rng() * total;
    let kind = ANIMAL_WEIGHTS[0][0];
    for (const a of ANIMAL_WEIGHTS) {
      r -= a[1];
      if (r < 0) {
        kind = a[0];
        break;
      }
    }
    m.animals.push({ k: kind, x, taken: false });
    m.lastAnimalX = x;
    return true;
  }
  function placeJumpCoins(m, features) {
    for (let i = 0; i < features.length; ) {
      const first = features[i++];
      const speed = targetSpeedForDistance((first.x - START_X) / PX_PER_METER);
      let last2 = first, count = 3;
      while (i < features.length && features[i].x - first.x <= speed * 0.23) {
        last2 = features[i++];
        count += 3;
      }
      if (count === 3 && (first.kind === "rock-small" || first.kind === "log" || first.kind === "mud")) {
        for (let n = -1; n <= 1; n++) m.coins.push({ x: first.x + n * 42, h: n === 0 ? 102 : 80 });
        continue;
      }
      const nearEdge = first.kind === "gap" ? 0 : OBSTACLES[first.kind].hw;
      const farEdge = last2.kind === "gap" ? GAP_WIDTH_PX : OBSTACLES[last2.kind].hw;
      const launch = first.x - nearEdge - 30 - speed * 0.23;
      const startY = mapGroundY(m, launch);
      const launchVY = Math.min(0, mapGroundSlope(m, launch) * speed) - JUMP_VELOCITY;
      const clear = last2.x + farEdge + speed * 0.07;
      const endT = Math.max(0.55, (clear - launch) / speed);
      for (let n = 0; n < count; n++) {
        const t2 = 0.1 + (endT - 0.1) * n / (count - 1);
        const x = launch + speed * t2, wheelY = startY + launchVY * t2 + 0.5 * GRAVITY * t2 * t2;
        m.coins.push({ x, h: Math.max(58, mapGroundY(m, x) - wheelY + 60) });
      }
    }
  }
  function placeFlightCoin(m, launch, speed, vy, x, startY = mapGroundY(m, launch)) {
    const t2 = (x - launch) / speed;
    const wheelY = startY + vy * t2 + 0.5 * GRAVITY * t2 * t2;
    m.coins.push({ x, h: Math.max(35, mapGroundY(m, x) - wheelY + 35) });
  }
  function placeRampCoins(m, lip, gapLip) {
    const speed = targetSpeedForDistance((lip - START_X) / PX_PER_METER);
    const takeoff = lip - RAMP_LEN * 0.2;
    const deckEnd = lip - MAP_STEP * 1.5;
    const rollVY = Math.max(-JUMP_VELOCITY * 0.8, Math.min(0, mapGroundSlope(m, deckEnd - 2) * speed));
    m.coins.push({ x: takeoff, h: 35 });
    if (gapLip !== void 0) {
      placeFlightCoin(m, deckEnd, speed, rollVY, gapLip + GAP_WIDTH_PX * 0.4);
      placeFlightCoin(m, deckEnd, speed, rollVY, gapLip + GAP_WIDTH_PX + 38);
      return;
    }
    const jumpVY = Math.min(0, mapGroundSlope(m, takeoff)) * speed - JUMP_VELOCITY;
    placeFlightCoin(m, takeoff, speed, jumpVY, takeoff + speed * 0.24);
    placeFlightCoin(m, deckEnd, speed, rollVY, deckEnd + speed * 0.27);
    placeFlightCoin(m, takeoff, speed, jumpVY, takeoff + speed * 0.46);
    placeFlightCoin(m, takeoff, speed, jumpVY, takeoff + speed * 0.7);
    placeFlightCoin(m, deckEnd, speed, rollVY, deckEnd + speed * 0.73);
  }
  function placeTerracePools(m, reserve) {
    const first = m.x;
    const speed = targetSpeedForDistance((first - START_X) / PX_PER_METER);
    const launch = first - OBSTACLES.mud.hw - 30 - speed * 0.08;
    const grade = (mapSlopeBase(m, first + speed * 0.2) + mapSlopeBase(m, first + speed * 0.55)) * 0.5;
    const flight = 2 * (JUMP_VELOCITY + grade * speed) / GRAVITY;
    const landing = launch + speed * flight;
    const lastPool = landing - OBSTACLES.mud.hw - 28 - speed * 0.07;
    const second = Math.round(lastPool / MAP_STEP) * MAP_STEP;
    m.obstacles.push({ k: "mud", x: first, hit: false }, { k: "mud", x: second, hit: false });
    const width = second - first - OBSTACLES.mud.w;
    const ridgeHeight = Math.min(11, width * 0.12);
    const length = Math.ceil(reserve / MAP_STEP) * MAP_STEP;
    mapEmit(m, length, (t2) => {
      const u = (t2 * length - OBSTACLES.mud.w / 2) / width;
      return u > 0 && u < 1 ? -ridgeHeight * Math.sin(Math.PI * u) ** 2 : 0;
    });
    const vy = Math.min(0, mapGroundSlope(m, launch) * speed) - JUMP_VELOCITY;
    for (const x of [launch, launch + speed * flight / 2, second + OBSTACLES.mud.hw + 32]) {
      placeFlightCoin(m, launch, speed, vy, x);
    }
  }
  function mapAddNaturalBeat(m) {
    const meters = (m.x - START_X) / PX_PER_METER;
    const tier = tierIndexForDistance(meters);
    const v = Math.max(speedForDistance(meters), speedForDistance(meters + MAP_LOOKAHEAD_PX / PX_PER_METER));
    const { zone, startM } = zoneAt(meters);
    const warmup = meters < WARMUP_M;
    const first = m.previousBeat === null;
    const needsContrast = !warmup && m.beatsSinceVine >= 5;
    const firstAnimalDue = m.lastAnimalX < 0 && meters >= FIRST_ANIMAL_DUE_M;
    let choices = BEATS.filter(({ id, w }) => {
      if (w[tier] === 0) return false;
      if (first) return id === "rock" || id === "log";
      if (id === m.previousBeat || warmup && !WARMUP_BEATS.includes(id)) return false;
      if (!m.hasGeneratedVine && (id === "rock-vine" || id === "log-vine-gap")) return false;
      if (needsContrast) return VINE_BEATS.has(id);
      return m.quietBeats < 2 || !QUIET_BEATS.has(id);
    });
    if (firstAnimalDue && !needsContrast && m.quietBeats < 2) {
      choices = choices.filter(({ id }) => id === "coins" || id === "bump");
    } else if (!warmup && (m.lastRegionalBeatX < START_X + startM * PX_PER_METER || m.x - m.lastRegionalBeatX >= REGIONAL_BEAT_INTERVAL_M * PX_PER_METER)) {
      const local = choices.filter(({ id }) => zone.signature.includes(id));
      if (local.length) choices = local;
      else if (needsContrast) choices = choices.filter(({ id }) => id === "vine");
    }
    const weight = (b) => {
      var _a3;
      return b.w[tier] * ((_a3 = zone.mul[b.id]) != null ? _a3 : 1);
    };
    const total = choices.reduce((sum, beat2) => sum + weight(beat2), 0);
    let r = m.rng() * total;
    let beat = choices[0];
    for (const choice of choices) {
      r -= weight(choice);
      if (r < 0) {
        beat = choice;
        break;
      }
    }
    m.previousBeat = beat.id;
    m.quietBeats = QUIET_BEATS.has(beat.id) ? m.quietBeats + 1 : 0;
    m.beatsSinceVine = VINE_BEATS.has(beat.id) ? 0 : m.beatsSinceVine + 1;
    if (VINE_BEATS.has(beat.id)) m.hasGeneratedVine = true;
    if (zone.signature.includes(beat.id)) m.lastRegionalBeatX = m.x;
    const lead = () => mapEmit(m, Math.max(120, v * mapRand(m, LEAD_SEC[tier][0], LEAD_SEC[tier][1])), null);
    const space = hazardSpacing(v);
    const safe = () => mapEmit(m, Math.max(SAFE_LANDING_PX, space), null);
    const far = () => mapEmit(m, space, null);
    const offerAnimal = (x) => {
      const firstOffer = m.lastAnimalX < 0;
      if (mapMaybeAnimal(m, x, tier, firstAnimalDue) && firstOffer && m.x < x + space) {
        mapEmit(m, x + space - m.x, null);
      }
    };
    const jumps = [];
    const obs = (k) => {
      const x = k === "boar" ? m.x + BOAR_SPEED * BOAR_TRIGGER_PX / (v + BOAR_SPEED) : m.x;
      m.obstacles.push({ k, x, hit: false });
      if (k !== "vine") jumps.push({ x: m.x, kind: k });
    };
    const vine = () => {
      obs("vine");
      for (let i = -1; i <= 1; i++) m.coins.push({ x: m.x + i * 30, h: 28 });
    };
    const gap = (jumpLine = true) => {
      m.gaps.push(m.x);
      if (jumpLine) jumps.push({ x: m.x, kind: "gap" });
      mapEmit(m, GAP_WIDTH_PX, null);
      m.baseY += mapRand(m, GAP_DROP_MIN, GAP_DROP_MAX);
      if (tier >= 1 && m.rng() < 0.35) m.obstacles.push({ k: "mud", x: m.x + Math.round(v * 0.35), hit: false });
    };
    switch (beat.id) {
      case "coins": {
        const len = mapRand(m, 300, 500), x0 = m.x;
        mapEmit(m, len, null);
        for (let i = 0; i < 7; i++) m.coins.push({ x: x0 + len / 2 + (i - 3) * 42, h: 40 });
        offerAnimal(x0 + len - 40);
        break;
      }
      case "ramp":
      case "ramp-gap": {
        mapEmit(m, 200, null);
        const boardStart = m.x;
        mapEmit(m, RAMP_LEN, (t2) => -RAMP_H * t2 * t2);
        m.ramps.push({ x: boardStart, len: RAMP_LEN });
        const lip = m.x;
        let gapLip;
        if (beat.id === "ramp-gap") {
          mapEmit(m, 40, null);
          gapLip = m.x;
          gap(false);
        }
        mapEmit(m, space * (gapLip === void 0 ? 1.4 : 1.3), null);
        placeRampCoins(m, lip, gapLip);
        break;
      }
      case "bump": {
        const H = mapRand(m, 30, 55), L = mapRand(m, 260, 420), x0 = m.x;
        mapEmit(m, L, (t2) => -H * Math.pow(Math.sin(Math.PI * t2), 2));
        for (let i = -1; i <= 1; i++) m.coins.push({ x: x0 + L / 2 + i * 40, h: 40 });
        const animalX = m.x + 60;
        mapEmit(m, Math.max(120, v * 0.5), null);
        offerAnimal(animalX);
        break;
      }
      case "dip": {
        const H = mapRand(m, 25, 45), L = mapRand(m, 240, 380);
        mapEmit(m, L, (t2) => H * Math.pow(Math.sin(Math.PI * t2), 2));
        break;
      }
      case "rock":
        lead();
        obs("rock-small");
        safe();
        break;
      case "big-rock":
        lead();
        obs("rock-big");
        safe();
        break;
      case "rock-pair":
        lead();
        obs("rock-small");
        mapEmit(m, mapRand(m, 70, 100), null);
        obs("rock-small");
        safe();
        break;
      case "triple":
        lead();
        obs("rock-small");
        far();
        obs("rock-small");
        far();
        obs("rock-small");
        safe();
        break;
      case "gap":
        lead();
        gap();
        safe();
        break;
      case "rock-gap":
        lead();
        obs("rock-small");
        far();
        gap();
        safe();
        break;
      case "gap-rock":
        lead();
        gap();
        far();
        obs("rock-small");
        safe();
        break;
      case "gap-gap":
        lead();
        gap();
        far();
        gap();
        safe();
        break;
      case "log":
        lead();
        obs("log");
        safe();
        break;
      case "mud":
        lead();
        if (zone.id === "terraces" && mapSlopeBase(m, m.x) < BASE_SLOPE) {
          placeTerracePools(m, Math.max(SAFE_LANDING_PX, space));
        } else {
          obs("mud");
          safe();
        }
        break;
      case "vine":
        lead();
        vine();
        safe();
        break;
      case "rock-vine":
        lead();
        obs("rock-small");
        far();
        vine();
        safe();
        break;
      case "vine-log":
        lead();
        vine();
        far();
        obs("log");
        safe();
        break;
      case "log-vine-gap":
        lead();
        obs("log");
        far();
        vine();
        far();
        gap();
        safe();
        break;
      case "boar":
        lead();
        obs("boar");
        safe();
        break;
      case "rock-gap-close":
        lead();
        obs("rock-small");
        mapEmit(m, 55, null);
        gap();
        safe();
        break;
      // 陡降: 坡突然变陡, 冲过坡顶会轻轻飞起来; 后面留落地区。
      case "steep": {
        const L = mapRand(m, 300, 480), A = mapRand(m, 0.3, 0.45);
        mapShape(m, L, A);
        mapEmit(m, Math.max(120, v * 0.6), null);
        break;
      }
      // 缓坡: 坡突然变平, 放一排金币。
      case "flat": {
        const L = mapRand(m, 260, 420), A = mapRand(m, -0.28, -0.22), x0 = m.x;
        mapShape(m, L, A);
        for (let i = 0; i < 4; i++) m.coins.push({ x: x0 + L / 2 + (i - 1.5) * 45, h: 40 });
        break;
      }
      // 短上坡: 下坡中间冒一小段上坡, 坡顶会被颠起来。
      case "rise": {
        const L = mapRand(m, 220, 320), A = mapRand(m, -0.65, -0.5);
        mapShape(m, L, A);
        mapEmit(m, Math.max(120, v * 0.6), null);
        break;
      }
      // 台阶: 路面突然往下掉一截, 人直接冲出去。
      case "ledge":
        mapEmit(m, 120, null);
        m.baseY += mapRand(m, 25, 45);
        mapEmit(m, Math.max(160, v * 0.7), null);
        break;
      // 连续小鼓包。
      case "rollers": {
        const n = 2 + Math.floor(m.rng() * 2);
        for (let i = 0; i < n; i++) {
          const H = mapRand(m, 16, 30), L = mapRand(m, 190, 260);
          mapEmit(m, L, (t2) => -H * Math.pow(Math.sin(Math.PI * t2), 2));
        }
        mapEmit(m, Math.max(120, v * 0.5), null);
        break;
      }
    }
    placeJumpCoins(m, jumps);
  }
  function placeBambooBridge(m, meters) {
    const start = m.x, speed = targetSpeedForDistance(meters);
    const approachX = start + speed * 0.72;
    const firstX = approachX + speed * 0.31, firstEnd = approachX + speed * 0.99;
    const secondX = firstEnd + speed * 0.33, secondEnd = firstEnd + speed * 1.05;
    const mudX = secondEnd + speed * 0.38;
    const reserveEnd = mudX + hazardSpacing(speed) + 80;
    const terrainStart = m.ys.length;
    const obstacles = m.obstacles.length, coins = m.coins.length, gaps = m.gaps.length;
    const animals = m.animals.length, ramps = m.ramps.length;
    while (m.x < reserveEnd) mapAddNaturalBeat(m);
    m.obstacles.length = obstacles;
    m.coins.length = coins;
    m.gaps.length = gaps;
    m.animals.length = animals;
    m.ramps.length = ramps;
    const fromX = start - MAP_STEP, toX = m.x - MAP_STEP, span = toX - fromX;
    const y0 = m.ys[terrainStart - 1], y1 = m.ys[m.ys.length - 1];
    const entrySlope = mapSlopeBase(m, fromX), exitSlope = mapSlopeBase(m, toX);
    const halfBank = 106;
    for (let i = terrainStart; i < m.ys.length; i++) {
      const x = m.x0 + i * MAP_STEP;
      const t2 = (x - fromX) / span, u = 1 - t2;
      const center = (x - approachX) / halfBank;
      const bank = Math.abs(center) < 1 ? 28 * (0.5 + 0.5 * Math.cos(center * Math.PI)) : 0;
      m.ys[i] = y0 * u * u * (1 + 2 * t2) + y1 * t2 * t2 * (3 - 2 * t2) + span * (entrySlope * t2 * u * u - exitSlope * t2 * t2 * u) - bank;
    }
    const deck = (x, endX) => ({
      x,
      endX,
      y: mapGroundY(m, x) - 146,
      endY: mapGroundY(m, endX) - 146
    });
    const first = deck(firstX, firstEnd), second = deck(secondX, secondEnd);
    const vineX = first.x + (first.endX - first.x) * 0.48;
    m.bridges.push({ approachX, decks: [first, second], vineX, mudX });
    m.obstacles.push(
      { k: "vine", x: vineX, hit: false, vineTopY: bridgeDeckY(first, vineX) + 7 },
      { k: "mud", x: mudX, hit: false }
    );
    m.coins.push({ x: approachX, h: 42 });
    const entryVY = Math.min(0, mapGroundSlope(m, approachX) * speed) - JUMP_VELOCITY;
    placeFlightCoin(m, approachX, speed, entryVY, approachX + speed * 0.22);
    for (const deck2 of [first, second]) {
      if (deck2 === second) {
        const launch = first.endX - speed * 0.12;
        const vy = Math.min(0, bridgeDeckSlope(first) * speed) - JUMP_VELOCITY;
        placeFlightCoin(m, launch, speed, vy, launch + speed * 0.29, bridgeDeckY(first, launch));
      }
      for (const t2 of [0.7, 0.88]) {
        const x = deck2.x + (deck2.endX - deck2.x) * t2;
        m.coins.push({ x, h: mapGroundY(m, x) - bridgeDeckY(deck2, x) + 35 });
      }
    }
    for (const x of [vineX - 52, vineX, vineX + 52]) m.coins.push({ x, h: 30 });
    const takeoff = mudX - OBSTACLES.mud.hw - 30 - speed * 0.1;
    placeFlightCoin(m, takeoff, speed, -JUMP_VELOCITY, mudX);
  }
  function mapAddBeat(m) {
    const meters = (m.x - START_X) / PX_PER_METER;
    const { zone, index, startM } = zoneAt(meters);
    if (zone.id === "bamboo" && m.lastBridgeZone !== index && meters >= startM + 155) {
      m.lastBridgeZone = index;
      placeBambooBridge(m, meters);
    } else {
      mapAddNaturalBeat(m);
    }
  }
  function mapEnsure(m, untilX) {
    while (m.x < untilX) mapAddBeat(m);
  }
  function mapTrim(m, behindX) {
    const cut2 = behindX - 1500;
    const k = Math.floor((cut2 - m.x0) / MAP_STEP);
    if (k > 200) {
      m.ys.splice(0, k);
      m.x0 += k * MAP_STEP;
    }
    const keep = (o) => o.x > cut2;
    m.obstacles = m.obstacles.filter(keep);
    m.coins = m.coins.filter(keep);
    m.animals = m.animals.filter(keep);
    m.ramps = m.ramps.filter((r) => r.x + r.len > cut2);
    m.bridges = m.bridges.filter((bridge) => bridge.mudX + OBSTACLES.mud.hw >= cut2);
    m.gaps = m.gaps.filter((g) => g + GAP_WIDTH_PX > cut2);
  }
  function mapGroundY(m, x) {
    const f = (x - m.x0) / MAP_STEP;
    const last2 = m.ys.length - 1;
    if (f <= 0) return m.ys[0] + f * MAP_STEP * BASE_SLOPE;
    if (f >= last2) return m.ys[last2] + (f - last2) * MAP_STEP * BASE_SLOPE;
    const i = Math.floor(f), t2 = f - i;
    const p0 = m.ys[Math.max(0, i - 1)], p1 = m.ys[i], p2 = m.ys[i + 1], p3 = m.ys[Math.min(last2, i + 2)];
    const t22 = t2 * t2, t3 = t22 * t2;
    return 0.5 * (2 * p1 + (-p0 + p2) * t2 + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t22 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function mapGroundSlope(m, x) {
    return (mapGroundY(m, x + 2) - mapGroundY(m, x - 2)) / 4;
  }
  function mapGapAt(m, x) {
    for (const g of m.gaps) if (x >= g && x < g + GAP_WIDTH_PX) return g;
    return null;
  }
  var Chaser = class {
    constructor() {
      /** 追兵离玩家的距离(px)。0 = 追上, 游戏结束。 */
      this.distance = CHASER_START_DISTANCE;
      /** 已经摔过一次、还没恢复: 再摔一次就被追上。 */
      this.warned = false;
      this.cleanSec = 999;
    }
    /**
     * big = 摔一跤(石头/倒木/藤蔓/落地没摆正): 第一次 → 警告, 贴近到 CHASER_STRIKE_DISTANCE;
     *       没恢复前第二次 → 追上。
     * 小失误(泥坑 / 护盾挡了一下): 只贴近一点, 永远不会因此被追上。
     */
    stumble(big = false) {
      this.cleanSec = 0;
      if (big) {
        if (this.warned) {
          this.distance = 0;
          return;
        }
        this.warned = true;
        this.distance = Math.min(this.distance, CHASER_STRIKE_DISTANCE);
        return;
      }
      const floor = this.warned ? 60 : CHASER_STRIKE_DISTANCE;
      this.distance = Math.max(floor, this.distance - CHASER_CLOSE_ON_SLOW);
    }
    /** 每帧更新(按时间): 跑顺 CHASER_RECOVER_DELAY_SEC 秒后开始拉远, 拉满 = 容错恢复。 */
    update(dt) {
      this.cleanSec += dt;
      if (this.cleanSec >= CHASER_RECOVER_DELAY_SEC) {
        this.pushBack((CHASER_MAX_DISTANCE - CHASER_STRIKE_DISTANCE) / CHASER_RECOVER_FULL_SEC * dt);
      }
    }
    /** 把追兵推远(翻跟头奖励也用这个)。推满就恢复容错。 */
    pushBack(px) {
      this.distance = Math.min(CHASER_MAX_DISTANCE, this.distance + px);
      if (this.distance >= CHASER_MAX_DISTANCE) this.warned = false;
    }
    get caught() {
      return this.distance <= CHASER_CATCH_DISTANCE;
    }
  };
  function bikeById(id) {
    var _a3;
    return (_a3 = BIKES.find((b) => b.id === id)) != null ? _a3 : BIKES[0];
  }
  function mountFactors(animal) {
    if (animal === "elephant") return { speed: ELEPHANT_SPEED_FACTOR, jump: ELEPHANT_JUMP_FACTOR };
    return { speed: 1, jump: 1 };
  }
  function animalById(id) {
    return ANIMALS.find((a) => a.id === id);
  }
  function goal(id, target, reward) {
    return { id, key: "dailyTasks." + id, target, reward };
  }
  var dailyPools = [
    [goal("distance", 300, 25), goal("coins", 35, 20)],
    [goal("flips", 2, 30), goal("perfect", 2, 35), goal("gaps", 3, 30)],
    [goal("cat", 1, 20), goal("dog", 1, 20), goal("eagle", 1, 25), goal("elephant", 1, 25)]
  ];
  function dailySelection(day) {
    const rng = mulberry32(Number(day.replace(/-/g, "")));
    return dailyPools.map((pool) => pool[Math.floor(rng() * pool.length)]);
  }
  function restoreDaily(day, raw) {
    var _a3;
    const state = { day, progress: {}, claimed: [] };
    if (!raw || typeof raw !== "object") return state;
    const record = raw;
    if (record.day !== day) return state;
    for (const { id, target } of dailySelection(day)) {
      const value = (_a3 = record.progress) == null ? void 0 : _a3[id];
      if (typeof value === "number" && Number.isFinite(value) && value > 0) {
        state.progress[id] = Math.min(target, Math.floor(value));
      }
      if (Array.isArray(record.claimed) && record.claimed.includes(id)) {
        state.claimed.push(id);
        state.progress[id] = target;
      }
    }
    return state;
  }
  function advanceDaily(state, goals, events, meters, flips) {
    let next = state;
    for (const { id, target } of goals) {
      const old = state.progress[id] || 0;
      if (old >= target) continue;
      let value = old;
      if (id === "distance") value = Math.max(old, Math.floor(meters));
      else if (id === "flips") value = Math.max(old, flips);
      else for (const event of events) {
        if (id === "coins" && event.type === "coin" || id === "perfect" && event.type === "flip" && event.perfect || id === "gaps" && event.type === "gap-clear" || event.type === "mount" && id === event.animal) value++;
      }
      if (value <= old) continue;
      if (next === state) next = { ...state, progress: { ...state.progress } };
      next.progress[id] = Math.min(target, value);
    }
    return next;
  }
  function newWallet() {
    return {
      coins: 0,
      ownedBikes: ["starter"],
      equippedBike: "starter",
      ownedCosmetics: [],
      equippedCosmetics: {},
      lastLoginDay: ""
    };
  }
  function restoreWallet(value) {
    var _a3;
    const wallet = newWallet();
    if (!value || typeof value !== "object" || Array.isArray(value)) return wallet;
    const saved = value;
    const coins = typeof saved.coins === "string" && /^\d+$/.test(saved.coins) ? Number(saved.coins) : saved.coins;
    if (typeof coins === "number" && Number.isSafeInteger(coins) && coins >= 0) wallet.coins = coins;
    if (typeof saved.lastLoginDay === "string") wallet.lastLoginDay = saved.lastLoginDay;
    const dailyRewardTotal = saved.dailyRewardTotal;
    if (typeof dailyRewardTotal === "number" && Number.isSafeInteger(dailyRewardTotal) && dailyRewardTotal > 0) wallet.dailyRewardTotal = dailyRewardTotal;
    const daily = saved.dailyChallenges;
    if (daily && typeof daily.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(daily.day)) {
      wallet.dailyChallenges = restoreDaily(daily.day, daily);
    }
    const bikeList = Array.isArray(saved.ownedBikes) ? saved.ownedBikes : [saved.equippedBike];
    for (const bike of BIKES) if (bike.id !== "starter" && bikeList.includes(bike.id)) wallet.ownedBikes.push(bike.id);
    wallet.equippedBike = (_a3 = wallet.ownedBikes.find((id) => id === saved.equippedBike)) != null ? _a3 : "starter";
    const worn = saved.equippedCosmetics && typeof saved.equippedCosmetics === "object" ? saved.equippedCosmetics : {};
    const clothes = Array.isArray(saved.ownedCosmetics) ? saved.ownedCosmetics : Object.values(worn);
    for (const item of COSMETICS) {
      if (!clothes.includes(item.id)) continue;
      wallet.ownedCosmetics.push(item.id);
      if (worn[item.target] === item.id) wallet.equippedCosmetics[item.target] = item.id;
    }
    return wallet;
  }
  function canAfford(wallet, price) {
    return wallet.coins >= price;
  }
  function buyBike(wallet, id) {
    const bike = bikeById(id);
    if (wallet.ownedBikes.includes(id)) return true;
    if (!canAfford(wallet, bike.price)) return false;
    wallet.coins -= bike.price;
    wallet.ownedBikes.push(id);
    return true;
  }
  function buyCosmetic(wallet, id, price) {
    if (wallet.ownedCosmetics.includes(id)) return true;
    if (!canAfford(wallet, price)) return false;
    wallet.coins -= price;
    wallet.ownedCosmetics.push(id);
    return true;
  }
  function claimDailyLogin(wallet, today, bonus) {
    if (wallet.lastLoginDay === today) return 0;
    wallet.lastLoginDay = today;
    wallet.coins += bonus;
    return bonus;
  }
  function todayString(date = /* @__PURE__ */ new Date()) {
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${m}-${d}`;
  }
  function judgeFlipLanding(totalDeg, safeDeg) {
    if (totalDeg <= 0) return { result: "none" };
    const rem = totalDeg % 360;
    if (rem > safeDeg && rem < 360 - safeDeg) return { result: "crash" };
    const flips = Math.round(totalDeg / 360);
    return flips >= 1 ? { result: "clean", flips } : { result: "none" };
  }

  // assets/scripts/dailyChallenges.ts
  var DailyChallenges = class {
    constructor(wallet, save, localDay = todayString, persistence) {
      this.wallet = wallet;
      this.save = save;
      this.localDay = localDay;
      this.persistence = persistence;
      this.lastMeters = 0;
      this.startMeters = 0;
      this.flips = 0;
      this.dirty = false;
      this.savedMeters = 0;
      const day = localDay();
      this.state = restoreDaily(day, wallet.dailyChallenges);
      this.goals = dailySelection(day);
      this.baseline = { ...this.state.progress };
    }
    refresh() {
      var _a3;
      const day = this.localDay();
      if (day === this.state.day) {
        if (!this.dirty && ((_a3 = this.wallet.dailyChallenges) == null ? void 0 : _a3.day) === day) this.state = this.wallet.dailyChallenges;
        return;
      }
      this.state = restoreDaily(day, void 0);
      this.wallet.dailyChallenges = this.state;
      this.goals = dailySelection(day);
      this.baseline = {};
      this.flips = 0;
      this.startMeters = this.lastMeters;
      this.dirty = true;
    }
    card(goal2) {
      return { ...goal2, value: this.state.progress[goal2.id] || 0, claimed: this.state.claimed.includes(goal2.id) };
    }
    cards() {
      this.refresh();
      return this.goals.map((goal2) => this.card(goal2));
    }
    startRun() {
      this.flush();
      this.baseline = { ...this.state.progress };
      this.flips = 0;
      this.lastMeters = this.startMeters = this.savedMeters = 0;
    }
    advance(events, distanceM) {
      this.refresh();
      const meters = Math.floor(distanceM);
      if (meters === this.lastMeters && !events.length) return [];
      this.lastMeters = meters;
      for (const event of events) if (event.type === "flip") this.flips += event.flips;
      const old = this.state;
      this.state = advanceDaily(old, this.goals, events, Math.max(0, meters - this.startMeters), this.flips);
      if (this.state === old) return [];
      this.wallet.dailyChallenges = this.state;
      this.dirty = true;
      const completed = this.goals.filter((g) => this.state.progress[g.id] === g.target && old.progress[g.id] !== g.target);
      if (completed.length || events.length || meters - this.savedMeters >= 10) this.flush();
      return completed.map((g) => this.card(g));
    }
    changes() {
      return this.cards().map((card) => ({ card, delta: card.value - (this.baseline[card.id] || 0) })).filter((row) => row.delta > 0);
    }
    async claimOnce(id) {
      if (!this.persistence) return this.claim(id);
      this.flush();
      const paid = await this.persistence.claim(this.wallet, this.state.day, id, this.localDay);
      this.refresh();
      return paid;
    }
    claim(id) {
      const card = this.cards().find((g) => g.id === id);
      if (!card || card.claimed || card.value < card.target) return 0;
      this.state = { ...this.state, claimed: [...this.state.claimed, id] };
      this.wallet.dailyChallenges = this.state;
      this.wallet.coins += card.reward;
      this.dirty = true;
      this.flush();
      return card.reward;
    }
    flush() {
      this.refresh();
      if (!this.dirty) return;
      this.wallet.dailyChallenges = this.state;
      this.save(this.wallet);
      this.state = this.wallet.dailyChallenges || this.state;
      this.savedMeters = this.lastMeters;
      this.dirty = false;
    }
  };

  // assets/scripts/storageTurn.ts
  async function coordinateTabs(key2, update) {
    let database;
    let granted;
    try {
      if (!globalThis.indexedDB) return !!update();
      database = await new Promise((resolve, reject) => {
        const open = indexedDB.open(key2, 1);
        open.onupgradeneeded = () => open.result.createObjectStore("handoff");
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      const transaction = database.transaction("handoff", "readwrite");
      const store = transaction.objectStore("handoff");
      const read = store.get(key2);
      await new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
        read.onsuccess = () => {
          const last2 = read.result;
          granted = update((last2 == null ? void 0 : last2.until) > Date.now() ? last2.entry : void 0);
          if (granted) store.put({ entry: granted, until: Date.now() + 6e4 }, key2);
        };
      });
      return !!granted;
    } catch {
      return !!(granted || update());
    } finally {
      database == null ? void 0 : database.close();
    }
  }

  // assets/scripts/bikeTrials.ts
  var TRIAL_KEY = "jungle-moto-bike-trials-v1";
  var BikeTrials = class {
    constructor(store, localDay = todayString) {
      this.store = store;
      this.localDay = localDay;
      this.session = { day: "", bikes: [] };
      this.watching = false;
    }
    used(day) {
      var _a3;
      const bikes = new Set(this.session.day === day ? this.session.bikes : []);
      try {
        const data = JSON.parse(((_a3 = this.store) == null ? void 0 : _a3.getItem(TRIAL_KEY)) || "null");
        if ((data == null ? void 0 : data.day) === day && Array.isArray(data.bikes)) {
          for (const bike of BIKES) if (data.bikes.includes(bike.id)) bikes.add(bike.id);
        }
      } catch {
      }
      return [...bikes];
    }
    available(wallet, id, day = this.localDay()) {
      return BIKES.some((b) => b.id === id && b.price > 0) && !wallet.ownedBikes.includes(id) && !this.used(day).includes(id);
    }
    async watch(wallet, id, showAd, isCurrent = () => true) {
      if (this.watching || !this.available(wallet, id) || !isCurrent()) return false;
      this.watching = true;
      try {
        if (!await showAd()) return false;
        const grant = (recent) => {
          var _a3;
          const day = this.localDay();
          if (!isCurrent() || !this.available(wallet, id, day)) return;
          const used = new Set(this.used(day));
          if ((recent == null ? void 0 : recent.day) === day) for (const bike of recent.bikes) used.add(bike);
          if (used.has(id)) return;
          this.session = { day, bikes: [...used, id] };
          try {
            (_a3 = this.store) == null ? void 0 : _a3.setItem(TRIAL_KEY, JSON.stringify(this.session));
          } catch {
          }
          return this.session;
        };
        return this.store ? await coordinateTabs(TRIAL_KEY, grant) : !!grant();
      } catch {
        return false;
      } finally {
        this.watching = false;
      }
    }
  };

  // assets/scripts/boarGait.ts
  var STRIDE = 72;
  var STANCE = 0.32;
  var BOAR_LEGS = [[-15, 0], [-7, 0.18], [10, 0.5], [17, 0.68]];
  function boarIsCharging(x, riderX) {
    return x - riderX < BOAR_TRIGGER_PX && x > riderX - 80;
  }
  function boarXAfter(x, seconds) {
    return x - BOAR_SPEED * seconds;
  }
  function boarCycle(worldX) {
    return -worldX / STRIDE;
  }
  function boarHoof(leg, cycle, slopeAngle) {
    const [hip, offset] = BOAR_LEGS[leg];
    const phase = cycle + offset - Math.floor(cycle + offset);
    const swing = Math.max(0, (phase - STANCE) / (1 - STANCE));
    const recover = swing * swing * (3 - 2 * swing);
    return {
      x: hip + STRIDE * (phase - STANCE / 2 - recover) / Math.max(0.6, Math.cos(slopeAngle)),
      y: -5.6 * Math.sin(Math.PI * swing) ** 2
    };
  }
  function boarStep(sim, before, after) {
    if (after >= before) return;
    const halfStride = STRIDE / 2, stamp2 = Math.floor(-after / halfStride);
    if (stamp2 === Math.floor(-before / halfStride)) return;
    const center = -stamp2 * halfStride, hind = stamp2 % 2 !== 0;
    const angle = Math.atan(sim.groundSlope(center));
    const heel = boarHoof(hind ? 2 : 0, boarCycle(center), angle);
    const x = center + heel.x * Math.cos(angle);
    if (sim.isGapAt(x)) return;
    return { type: "boar-step", x, y: sim.groundY(x), time: sim.time - (center - after) / BOAR_SPEED, angle, hind };
  }
  var DUST_LIFE = 0.36;
  var BoarDust = class {
    constructor() {
      this.trails = /* @__PURE__ */ new WeakMap();
    }
    add(run, step) {
      var _a3;
      const marks = (_a3 = this.trails.get(run)) != null ? _a3 : [];
      while (marks.length && step.time - marks[0].time >= DUST_LIFE) marks.shift();
      marks.push(step);
      this.trails.set(run, marks);
    }
    draw(art, run, scrollX, cameraY) {
      const marks = this.trails.get(run);
      if (!marks) return;
      for (const m of marks) {
        const age = run.time + run.renderAheadSec - m.time;
        if (age < 0 || age >= DUST_LIFE) continue;
        const kick = m.hind ? 62 : 46, lift = m.hind ? 38 : 31;
        const cs = Math.cos(m.angle), sn = Math.sin(m.angle);
        const x = m.x + (kick * cs + lift * sn) * -Math.expm1(-4 * age) / 4;
        const y = m.y - 1 + (kick * sn - lift * cs) * age + 23 * age * age;
        const r = (m.hind ? 3.2 : 2.5) + 13 * age;
        art.beginPath();
        art.ellipse(x - scrollX, y - cameraY, r, r * 0.8, m.angle);
        art.setFill(`rgba(205,180,138,${0.64 * (1 - age / DUST_LIFE)})`);
        art.fill();
      }
    }
  };

  // assets/scripts/Animals.ts
  var MountState = class {
    constructor(animals = [], timeLeftSec = 0, doubleJumpUsed = false) {
      this.animals = animals;
      this.timeLeftSec = timeLeftSec;
      this.doubleJumpUsed = doubleJumpUsed;
    }
    /** 单只动物图鉴和旧调用方使用的主要坐骑。游戏判定通过 animals 读取各自的座位。 */
    get animal() {
      var _a3;
      if (this.animals.includes("elephant")) return "elephant";
      if (isFlying(this)) return "eagle";
      return (_a3 = this.animals[this.animals.length - 1]) != null ? _a3 : null;
    }
    set animal(id) {
      this.animals = id ? [id] : [];
      this.timeLeftSec = 0;
      this.doubleJumpUsed = false;
    }
    get dogShield() {
      return this.animals.includes("dog");
    }
  };
  function emptyMount() {
    return new MountState();
  }
  function mountAnimal(state, id) {
    if (state.animals.includes(id)) return state;
    let flight = state.timeLeftSec;
    if (id === "elephant") flight = 0;
    if (id === "eagle" && !state.animals.includes("elephant")) flight = animalById(id).durationSec;
    return new MountState([...state.animals, id], flight, id === "cat" ? false : state.doubleJumpUsed);
  }
  function dismount(state, id) {
    return new MountState(
      state.animals.filter((animal) => animal !== id),
      id === "eagle" ? 0 : state.timeLeftSec,
      id === "cat" ? false : state.doubleJumpUsed
    );
  }
  function isFlying(state) {
    return state.timeLeftSec > 0 && state.animals.includes("eagle");
  }
  function canDoubleJump(state) {
    return state.animals.includes("cat") && !state.doubleJumpUsed && !isFlying(state) && !state.animals.includes("elephant");
  }
  function onHitObstacle(state, kind, shield = false) {
    const onElephant = state.animals.includes("elephant");
    if (!onElephant && state.dogShield) return { result: "blocked", by: "dog", state: dismount(state, "dog") };
    if (shield) return { result: "blocked", by: "shield", state };
    if (onElephant && kind !== "rock-big") return { result: "blocked", by: "elephant", state };
    if (onElephant) return { result: "dismount", state: dismount(state, "elephant") };
    return { result: kind === "rock-big" ? "dead" : "stumble", state: emptyMount() };
  }
  function factorsForMount(state) {
    return mountFactors(state.animals.includes("elephant") ? "elephant" : null);
  }

  // assets/scripts/sim.ts
  var EAGLE_FLY_HEIGHT = 170;
  var FALL_DEATH_DEPTH = 240;
  var SIM_STEP = 1 / 120;
  var PERFECT_DEG = 12;
  var ELEPHANT_GAP_DISMOUNT_PX = 220;
  function eagleRideY(y, ground, time, dt) {
    const target = ground - EAGLE_FLY_HEIGHT + Math.sin(time * 3) * 8;
    return y + (target - y) * Math.min(1, dt * 6);
  }
  function landingBridgeDeck(map, fromX, fromY, x, y) {
    var _a3;
    if (!((_a3 = map == null ? void 0 : map.bridges) == null ? void 0 : _a3.length)) return;
    const deck = mapBridgeDeckAt(map, x);
    if (!deck || y < bridgeDeckY(deck, x)) return;
    const start = Math.max(fromX, deck.x);
    const entryY = start === fromX ? fromY : fromY + (y - fromY) * (start - fromX) / (x - fromX);
    return entryY <= bridgeDeckY(deck, start) ? deck : void 0;
  }
  function advanceFlipAngle(angle, turning, dt) {
    if (turning) return angle + FLIP_DEG_PER_SEC * dt;
    if (angle % 360 <= FLIP_SAFE_DEG) return angle;
    return Math.min(Math.ceil(angle / 360) * 360, angle + FLIP_DEG_PER_SEC * dt);
  }
  function parseRouteSeed(value) {
    if (value === null || !/^\d+$/.test(value)) return void 0;
    const seed = Number(value);
    return seed <= 4294967295 ? seed : void 0;
  }
  var GameSim = class {
    constructor(opts) {
      this.state = "running";
      this.dieCause = null;
      this.lastCrash = null;
      // 进度
      this.distanceM = 0;
      this.runCoins = 0;
      this.revivesUsed = 0;
      this.time = 0;
      /** 当前水平速度(px/s): 平滑地追目标速度, 不会突变。 */
      this.speedNow = 0;
      /** 当前区域下标(进入新区域时发 'zone' 事件)。 */
      this.zoneIndex = 0;
      // 玩家(世界坐标, 脚底)
      this.x = START_X;
      this.y = 0;
      this.vy = 0;
      this.grounded = true;
      /** 掉进断崖中。 */
      this.falling = false;
      this.fallFromY = 0;
      /** 这次离地是不是自己跳的(不是被地形颠起来的)。 */
      this.jumped = false;
      this.airT = 0;
      this.jumpBufT = 0;
      // 输入 / 翻跟头
      this.holding = false;
      this.holdT = 0;
      /** 本次腾空累计旋转角度(度)。 */
      this.flipAngle = 0;
      // 坐骑 / 护盾 / 追兵
      this.mount = emptyMount();
      this.chaser = new Chaser();
      // 计时
      this.stumbleT = 0;
      this.mudT = 0;
      this.graceT = 0;
      this.jumpFromX = null;
      this.events = [];
      this.stepRemainder = 0;
      this.nextZoneX = START_X + ZONES[0].lengthM * PX_PER_METER;
      var _a3;
      this.seed = opts.seed >>> 0;
      this.bike = (_a3 = BIKES.find((b) => b.id === opts.bikeId)) != null ? _a3 : BIKES[0];
      this.shield = this.bike.startShield;
      this.map = createMap(this.seed);
      this.ensureMap();
      this.speedNow = targetSpeedForDistance(0);
      this.resetPose();
    }
    // ---------------------------------------------------------------- 查询
    groundY(x) {
      return mapGroundY(this.map, x);
    }
    groundSlope(x) {
      return mapGroundSlope(this.map, x);
    }
    gapAt(x) {
      return mapGapAt(this.map, x);
    }
    isGapAt(x) {
      return mapGapAt(this.map, x) !== null;
    }
    get canFlip() {
      return !this.flying && !this.ridingElephant;
    }
    get flying() {
      return isFlying(this.mount);
    }
    get ridingElephant() {
      return this.hasAnimal("elephant");
    }
    get eagleOnShoulder() {
      return this.hasAnimal("eagle") && !this.flying && (this.ridingElephant || this.hasAnimal("dog"));
    }
    hasAnimal(id) {
      return this.mount.animals.includes(id);
    }
    canPickAnimal(id) {
      return this.state === "running" && !this.falling && !this.flying && !this.hasAnimal(id);
    }
    /** 本帧尚未积分的秒数，供画面细分移动。坠落或结束时为零，复活时重置。 */
    get renderAheadSec() {
      return this.state === "running" && !this.falling ? this.stepRemainder : 0;
    }
    // ---------------------------------------------------------------- 输入
    /** 按下: 跳(地上 / 刚被颠起 / 猫二段跳), 否则先记着落地就跳; 一直按住 = 翻跟头。 */
    press() {
      if (this.state !== "running" || this.holding) return;
      this.holding = true;
      this.holdT = 0;
      this.jump();
    }
    release() {
      this.holding = false;
    }
    jump() {
      if (this.state !== "running" || this.falling || this.flying) return;
      const jv = JUMP_VELOCITY * factorsForMount(this.mount).jump * (1 + this.bike.jumpBonus);
      const coyote = !this.grounded && !this.jumped && this.airT < COYOTE_SEC;
      if (this.grounded || coyote) {
        this.jumpFromX = this.x;
        this.bridgeDeck = void 0;
        this.vy = Math.min(0, this.vy) - jv;
        this.grounded = false;
        this.jumped = true;
        this.jumpBufT = 0;
        this.emit({ type: "jump", x: this.x, y: this.y, double: false });
      } else if (canDoubleJump(this.mount)) {
        this.mount.doubleJumpUsed = true;
        this.vy = -jv;
        this.emit({ type: "jump", x: this.x, y: this.y, double: true });
      } else {
        this.jumpBufT = JUMP_BUFFER_SEC;
      }
    }
    // ---------------------------------------------------------------- 主循环
    /** 推进 dt 秒。内部按固定小步长(1/120 秒)算, 帧率波动不影响手感。返回这段时间里的事件。 */
    step(dt) {
      if (dt > 0) {
        const elapsed = this.stepRemainder + Math.min(dt, 0.1);
        const ticks = Math.floor(elapsed / SIM_STEP + 1e-9);
        this.stepRemainder = Math.max(0, elapsed - ticks * SIM_STEP);
        for (let i = 0; i < ticks; i++) this.tick(SIM_STEP);
      }
      const out = this.events;
      this.events = [];
      return out;
    }
    tick(dt) {
      this.time += dt;
      if (this.state === "dead") {
        if (this.dieCause === "gap") {
          this.vy += GRAVITY * dt;
          this.y += this.vy * dt;
        }
        return;
      }
      this.stumbleT = Math.max(0, this.stumbleT - dt);
      this.mudT = Math.max(0, this.mudT - dt);
      this.graceT = Math.max(0, this.graceT - dt);
      this.jumpBufT = Math.max(0, this.jumpBufT - dt);
      if (this.holding) this.holdT += dt;
      if (!this.grounded) this.airT += dt;
      let target = targetSpeedForDistance(this.distanceM) * factorsForMount(this.mount).speed;
      if (this.stumbleT > 0) target *= TRIP_SLOW_FACTOR;
      if (this.mudT > 0) target *= MUD_SLOW_FACTOR;
      const rate = target < this.speedNow ? 9 : 3;
      this.speedNow += (target - this.speedNow) * Math.min(1, dt * rate);
      const speed = this.falling ? 0 : this.speedNow;
      this.distanceM += speed * dt / PX_PER_METER;
      const fromX = this.x;
      this.x += speed * dt;
      if (!this.falling) {
        const wasWarned = this.chaser.warned;
        this.chaser.update(dt);
        if (wasWarned && !this.chaser.warned) this.emit({ type: "recovered" });
      }
      this.ensureMap();
      if (this.x >= this.nextZoneX) {
        const { zone, index, startM } = zoneAt((this.x - START_X) / PX_PER_METER);
        this.nextZoneX = START_X + (startM + zone.lengthM) * PX_PER_METER;
        this.zoneIndex = index % ZONES.length;
        this.emit({ type: "zone", zone });
      }
      for (const o of this.map.obstacles) {
        if (o.k === "boar" && !o.hit && boarIsCharging(o.x, this.x)) {
          const previous = o.x;
          o.x = boarXAfter(o.x, dt);
          const contact = boarStep(this, previous, o.x);
          if (contact) this.emit(contact);
        }
      }
      const x = this.x;
      const gy = this.groundY(x);
      if (this.ridingElephant) {
        for (const g of this.map.gaps) {
          if (g - x > 0 && g - x < ELEPHANT_GAP_DISMOUNT_PX) {
            this.releaseAnimals(dismount(this.mount, "elephant"), "gap");
            break;
          }
        }
      }
      if (this.flying) {
        this.mount.timeLeftSec -= dt;
        if (this.mount.timeLeftSec <= 0) {
          if (this.eagleMustKeepFlying(speed)) {
            this.mount.timeLeftSec = 0.01;
          } else {
            this.mount.timeLeftSec = 0;
            this.grounded = false;
            this.vy = 0;
            this.emit({ type: "perch", animal: "eagle" });
          }
        }
      }
      if (this.flying) {
        this.bridgeDeck = void 0;
        this.y = eagleRideY(this.y, gy, this.time, dt);
        this.vy = 0;
        this.grounded = false;
        this.flipAngle = 0;
      } else if (this.grounded) {
        if (this.bridgeDeck && (x < this.bridgeDeck.x || x > this.bridgeDeck.endX)) this.bridgeDeck = void 0;
        const surface = this.bridgeDeck ? bridgeDeckY(this.bridgeDeck, x) : gy;
        if (!this.bridgeDeck && this.isGapAt(x)) {
          this.grounded = false;
          this.falling = true;
          this.fallFromY = gy;
          this.vy = Math.max(0, this.vy);
        } else {
          const free = this.y + (this.vy + GRAVITY * dt) * dt;
          if (free < surface - 2) {
            this.grounded = false;
            this.vy += GRAVITY * dt;
            this.y = free;
          } else {
            this.vy = (surface - this.y) / dt;
            this.y = surface;
          }
        }
      } else {
        const fromY = this.y;
        this.vy += GRAVITY * dt;
        this.y += this.vy * dt;
        if (this.canFlip && !this.falling) {
          this.flipAngle = advanceFlipAngle(this.flipAngle, this.holding && this.holdT >= FLIP_HOLD_SEC, dt);
        }
        const deck = this.falling ? void 0 : landingBridgeDeck(this.map, fromX, fromY, x, this.y);
        if (!this.falling && (deck || this.y >= gy)) {
          const g = deck ? null : this.gapAt(x);
          if (g !== null) {
            this.falling = true;
            this.fallFromY = this.groundY(g);
          } else {
            this.bridgeDeck = deck;
            this.land(deck ? bridgeDeckY(deck, x) : gy);
            if (this.jumpBufT > 0 && this.state === "running") {
              this.jump();
              this.holdT = 0;
            }
          }
        }
      }
      if (this.state !== "running") return;
      if (this.falling && this.y > this.fallFromY + FALL_DEATH_DEPTH) {
        this.die("gap");
        return;
      }
      if (this.chaser.caught) {
        this.die("chaser");
        return;
      }
      this.collide();
    }
    /** 复活(看完广告): 掉崖的放到对岸, 追兵重置, 给一小段无敌。 */
    revive() {
      if (this.state !== "dead" || this.revivesUsed >= REVIVES_PER_RUN) return false;
      this.revivesUsed += 1;
      const g = this.gapAt(this.x);
      if (g !== null) this.x = g + GAP_WIDTH_PX + 40;
      this.resetPose();
      this.mount = emptyMount();
      this.chaser = new Chaser();
      this.graceT = REVIVE_GRACE_SEC;
      this.state = "running";
      this.dieCause = null;
      this.lastCrash = null;
      this.emit({ type: "revive" });
      return true;
    }
    get canRevive() {
      return this.state === "dead" && this.revivesUsed < REVIVES_PER_RUN;
    }
    // ---------------------------------------------------------------- 内部
    emit(e) {
      this.events.push(e);
    }
    ensureMap() {
      const ahead = this.x + 2200;
      if (this.map.x >= ahead) return;
      mapEnsure(this.map, ahead);
      mapTrim(this.map, this.x - 800);
    }
    resetPose() {
      this.stepRemainder = 0;
      this.bridgeDeck = void 0;
      this.jumpFromX = null;
      this.y = this.groundY(this.x);
      this.vy = this.groundSlope(this.x) * (this.speedNow || targetSpeedForDistance(this.distanceM));
      this.grounded = true;
      this.falling = false;
      this.holding = false;
      this.holdT = 0;
      this.flipAngle = 0;
      this.stumbleT = 0;
      this.mudT = 0;
      this.jumped = false;
      this.airT = 0;
      this.jumpBufT = 0;
    }
    releaseAnimals(remaining, reason) {
      const previous = this.mount;
      this.mount = remaining;
      for (const animal of previous.animals) {
        if (!this.hasAnimal(animal)) this.emit({ type: "dismount", animal, reason });
      }
    }
    pickAnimal(id) {
      const firstAnimal = this.mount.animals.length === 0;
      this.mount = mountAnimal(this.mount, id);
      if (this.flying) this.jumpFromX = null;
      if (firstAnimal || id === "elephant" || this.flying) this.flipAngle = 0;
      this.emit({ type: "mount", animal: id });
    }
    /** 老鹰放人后要下落 + 落地反应, 这段距离里有断崖或障碍就先不放。 */
    eagleMustKeepFlying(speed) {
      const ahead = speed * 0.9 + 60;
      const x = this.x;
      for (const g of this.map.gaps) if (g + GAP_WIDTH_PX > x - 20 && g < x + ahead) return true;
      for (const o of this.map.obstacles) if (!o.hit && o.x > x - 60 && o.x < x + ahead) return true;
      return false;
    }
    land(gy) {
      const slope = this.bridgeDeck ? bridgeDeckSlope(this.bridgeDeck) : this.groundSlope(this.x);
      const impact = Math.max(0, this.vy - slope * this.speedNow);
      this.y = gy;
      this.vy = slope * this.speedNow;
      this.grounded = true;
      this.mount.doubleJumpUsed = false;
      this.jumped = false;
      this.airT = 0;
      this.emit({ type: "land", x: this.x, y: gy, impact });
      const flipDeg = this.flipAngle;
      const landing = judgeFlipLanding(flipDeg, FLIP_SAFE_DEG);
      this.flipAngle = 0;
      if (this.jumpFromX !== null && landing.result !== "crash") {
        for (const lip of this.map.gaps) {
          if (this.jumpFromX <= lip && this.x >= lip + GAP_WIDTH_PX) this.emit({ type: "gap-clear" });
        }
      }
      this.jumpFromX = null;
      if (landing.result === "crash") {
        this.crash("flip");
      } else if (landing.result === "clean") {
        const rem = flipDeg % 360;
        const perfect = rem <= PERFECT_DEG || rem >= 360 - PERFECT_DEG;
        const coins = landing.flips * FLIP_CLEAN_BONUS_COINS + (perfect ? 1 : 0);
        this.runCoins += coins;
        this.chaser.pushBack(20 * landing.flips + (perfect ? 20 : 0));
        this.emit({ type: "flip", x: this.x, y: gy, flips: landing.flips, coins, perfect });
      }
    }
    /** 摔一跤: 第一次 = 警告(巨石追近), 没恢复前第二次 = 被追上。 */
    crash(reason) {
      this.lastCrash = reason;
      const wasWarned = this.chaser.warned;
      this.chaser.stumble(true);
      this.stumbleT = TRIP_SLOW_SEC;
      this.flipAngle = 0;
      this.emit({ type: "crash", x: this.x, y: this.y, reason, warning: !wasWarned });
    }
    die(cause) {
      if (this.state !== "running") return;
      this.state = "dead";
      this.dieCause = cause;
      this.holding = false;
      this.emit({ type: "die", cause });
    }
    hitObstacle(o) {
      const oy = this.groundY(o.x);
      const shatter = () => {
        o.hit = true;
        this.emit({ type: "shatter", x: o.x, y: oy, kind: o.k });
      };
      const res = onHitObstacle(this.mount, o.k, this.shield);
      if (res.result === "blocked") {
        shatter();
        if (res.by === "shield") this.shield = false;
        if (res.by !== "elephant") this.chaser.stumble(false);
        this.emit({ type: "blocked", x: this.x, y: this.y, by: res.by, kind: o.k });
        this.releaseAnimals(res.state, "hit");
        return;
      }
      if (res.result === "dismount") {
        shatter();
        this.releaseAnimals(res.state, "hit");
        this.crash("elephant");
        return;
      }
      this.releaseAnimals(res.state, "hit");
      if (res.result === "dead") {
        this.die("obstacle");
        return;
      }
      shatter();
      this.crash(o.k === "log" ? "log" : o.k === "vine" ? "vine" : o.k === "boar" ? "boar" : "rock");
    }
    collide() {
      const x = this.x;
      const halfW = 26 * HITBOX_SCALE;
      const m = this.map;
      if (!this.flying && this.graceT <= 0 && !this.falling) {
        for (const o of m.obstacles) {
          if (o.hit) continue;
          if (Math.abs(o.x - x) >= OBSTACLES[o.k].hw + halfW) continue;
          if (o.vineTopY !== void 0) {
            const deck = mapBridgeDeckAt(m, o.x);
            const top = o.vineTopY + (deck ? (x - o.x) * bridgeDeckSlope(deck) : 0);
            if (this.y <= top) continue;
          }
          const c = obstacleContact(o.k, this.groundY(o.x) - this.y, this.grounded && !this.bridgeDeck);
          if (c === "mud") {
            o.hit = true;
            const slowed = !this.ridingElephant;
            if (slowed) {
              this.mudT = MUD_SLOW_SEC;
              this.chaser.stumble(false);
            }
            this.emit({ type: "mud", x: o.x, y: this.groundY(o.x), slowed });
          } else if (c === "hit") {
            this.hitObstacle(o);
            if (this.state !== "running") return;
          }
        }
      }
      const magnet = this.bike.magnetRadius;
      const reach = Math.max(30, magnet);
      for (const c of m.coins) {
        const dx = c.x - x;
        if (c.taken || Math.abs(dx) >= reach) continue;
        const cy = this.groundY(c.x) - c.h;
        const dy = cy - (this.y - 35);
        if (Math.abs(dx) < 30 && Math.abs(dy) < 50 || magnet > 0 && Math.abs(dx) < magnet && Math.abs(dy) < magnet) {
          c.taken = true;
          this.runCoins += 1;
          this.emit({ type: "coin", x: c.x, y: cy });
        }
      }
      for (const a of m.animals) {
        if (a.taken || Math.abs(a.x - x) >= 40 || !this.canPickAnimal(a.k)) continue;
        if (this.groundY(a.x) - this.y < 60) {
          a.taken = true;
          this.pickAnimal(a.k);
          break;
        }
      }
    }
  };

  // assets/scripts/rideInput.ts
  function rideClockMs() {
    return typeof performance !== "undefined" ? performance.now() : Date.now();
  }
  var IMPACT_SECONDS = 0.07;
  var RideInputClock = class {
    constructor() {
      this.advanced = 0;
      this.active = 0;
      this.impact = 0;
      this.events = [];
      this.activeFrameSeconds = 0;
    }
    reset() {
      this.suspend();
      this.impact = 0;
      this.active = this.activeFrameSeconds = 0;
      this.events = [];
    }
    suspend() {
      this.frameMs = void 0;
      this.resumedMs = void 0;
      this.advanced = 0;
    }
    pause(sim, now = rideClockMs()) {
      this.toInput(sim, now);
      sim.release();
      this.suspend();
    }
    resume(now = rideClockMs()) {
      this.resumedMs = this.frameMs = now;
    }
    setHeld(sim, down, now = rideClockMs()) {
      if (sim.state !== "running" || sim.holding === down) return;
      this.toInput(sim, now);
      if (down) sim.press();
      else sim.release();
    }
    toInput(sim, now) {
      if (this.frameMs === void 0) return;
      const elapsed = Math.min(0.1, Math.max(0, (now - this.frameMs) / 1e3));
      if (elapsed <= this.advanced) return;
      this.advance(sim, elapsed - this.advanced);
      this.advanced = elapsed;
    }
    advance(sim, seconds) {
      let left = seconds;
      while (left > 1e-12) {
        if (this.impact > 0) {
          const held = Math.min(left, this.impact);
          this.impact -= held;
          left -= held;
          continue;
        }
        const dt = Math.min(left, SIM_STEP - sim.renderAheadSec);
        const events = sim.step(dt);
        for (const event of events) {
          this.events.push(event);
          if (event.type === "crash") this.impact = IMPACT_SECONDS;
        }
        this.active += dt;
        left -= dt;
      }
    }
    frame(sim, dt, now = rideClockMs()) {
      let budget = Math.max(0, Math.min(0.1, dt));
      if (this.resumedMs !== void 0) {
        budget = Math.min(budget, Math.max(0, (now - this.resumedMs) / 1e3));
        this.resumedMs = void 0;
      }
      this.advance(sim, Math.max(0, budget - this.advanced));
      this.advanced = Math.max(0, this.advanced - budget);
      this.frameMs = now;
      this.activeFrameSeconds = this.active;
      this.active = 0;
      if (!this.impact) this.events.push(...sim.step(0));
      const events = this.events;
      this.events = [];
      return events;
    }
  };

  // assets/scripts/cocosRideAudio.ts
  function makeSource(root2, name, loop2) {
    const node = new Node(name);
    root2.addChild(node);
    const source = node.addComponent(AudioSource);
    source.playOnAwake = false;
    source.loop = loop2;
    return source;
  }
  var CocosRideAudio = class {
    constructor(root2) {
      this.cues = /* @__PURE__ */ new Map();
      this.lanes = /* @__PURE__ */ new Map();
      this.wanted = false;
      this.engineVolume = 0;
      this.loadingMusic = false;
      this.disposed = false;
      this.music = makeSource(root2, "trail-music", true);
      this.music.volume = MUSIC_VOLUME;
      this.loadMusic();
      this.engine = makeSource(root2, "engine", true);
      resources.load("sound/engine", AudioClip, (error, clip) => {
        if (this.disposed || error || !clip) return;
        this.engine.clip = clip;
        if (this.engineVolume > 0) this.engine.play();
      });
      for (const cue of Object.keys(cueLanes)) {
        const source = makeSource(root2, cue, false);
        this.cues.set(cue, source);
        resources.load("sound/" + cue, AudioClip, (error, clip) => {
          if (!this.disposed && !error && clip) source.clip = clip;
        });
      }
    }
    loadMusic() {
      this.loadingMusic = true;
      resources.load("sound/trail-music", AudioClip, (error, clip) => {
        this.loadingMusic = false;
        if (this.disposed || error || !clip) return;
        this.music.clip = clip;
        if (this.wanted) this.music.play();
      });
    }
    setPlaying(playing) {
      if (this.disposed || this.wanted === playing) return;
      this.wanted = playing;
      if (!this.music.clip) {
        if (playing && !this.loadingMusic) this.loadMusic();
      } else if (playing) {
        this.music.play();
      } else {
        this.music.pause();
      }
    }
    setEngine(volume) {
      if (this.disposed || this.engineVolume === volume) return;
      const wasRunning = this.engineVolume > 0;
      this.engineVolume = volume;
      this.engine.volume = volume;
      if (!this.engine.clip) return;
      if (!volume) this.engine.stop();
      else if (!wasRunning) this.engine.play();
    }
    playCue(cue, volume) {
      var _a3;
      const source = this.cues.get(cue);
      if (this.disposed || !(source == null ? void 0 : source.clip) || volume <= 0) return;
      const lane = cueLanes[cue];
      (_a3 = this.lanes.get(lane)) == null ? void 0 : _a3.stop();
      this.lanes.set(lane, source);
      source.volume = volume;
      source.play();
    }
    stopEffects() {
      for (const source of this.lanes.values()) source.stop();
      this.lanes.clear();
    }
    dispose() {
      if (this.disposed) return;
      this.setEngine(0);
      this.stopEffects();
      this.disposed = true;
      this.wanted = false;
      this.music.stop();
      for (const source of [this.music, this.engine, ...this.cues.values()]) source.clip = null;
    }
  };

  // assets/scripts/Pen.ts
  var tmpColor = new Color();
  function parseColor(css, alphaMul = 1) {
    let r = 0, g = 0, b = 0, a = 1;
    if (css[0] === "#") {
      const h = css.length === 4 ? css.replace(/#(.)(.)(.)/, "#$1$1$2$2$3$3") : css;
      r = parseInt(h.slice(1, 3), 16);
      g = parseInt(h.slice(3, 5), 16);
      b = parseInt(h.slice(5, 7), 16);
    } else {
      const m = css.match(/rgba?\(([^)]+)\)/);
      if (m) {
        const p = m[1].split(",").map((v) => parseFloat(v));
        r = p[0];
        g = p[1];
        b = p[2];
        a = p.length > 3 ? p[3] : 1;
      }
    }
    tmpColor.r = r;
    tmpColor.g = g;
    tmpColor.b = b;
    tmpColor.a = Math.round(Math.max(0, Math.min(1, a * alphaMul)) * 255);
    return tmpColor;
  }
  var Pen = class {
    constructor(g) {
      this.g = g;
      /** 屏幕(逻辑)宽高, 由 GameManager 按设备算。 */
      this.W = 960;
      this.H = 540;
      this.alpha = 1;
      this.m = [1, 0, 0, 1, 0, 0];
      this.stack = [];
      this.started = false;
    }
    /** 换一个 Graphics 接着画(变换栈保留): 用来把画面分成“后景 / 角色 / 前景”几层。 */
    setTarget(g) {
      this.g = g;
    }
    /** 当前变换矩阵 [a b c d e f](屏幕坐标, y 向下)。贴图画笔用它摆 Sprite。 */
    get matrix() {
      return this.m;
    }
    // ---- 状态
    clear() {
      this.g.clear();
      this.m = [1, 0, 0, 1, 0, 0];
      this.stack = [];
      this.alpha = 1;
      this.started = false;
    }
    save() {
      this.stack.push({ m: [...this.m], alpha: this.alpha });
    }
    restore() {
      const s = this.stack.pop();
      if (s) {
        this.m = s.m;
        this.alpha = s.alpha;
      }
    }
    translate(x, y) {
      const [a, b, c, d, e, f] = this.m;
      this.m = [a, b, c, d, a * x + c * y + e, b * x + d * y + f];
    }
    rotate(rad) {
      const cs = Math.cos(rad), sn = Math.sin(rad);
      const [a, b, c, d, e, f] = this.m;
      this.m = [a * cs + c * sn, b * cs + d * sn, -a * sn + c * cs, -b * sn + d * cs, e, f];
    }
    scale(sx, sy) {
      const [a, b, c, d, e, f] = this.m;
      this.m = [a * sx, b * sx, c * sy, d * sy, e, f];
    }
    set fill(css) {
      this.g.fillColor = parseColor(css, this.alpha);
    }
    set strokeStyle(css) {
      this.g.strokeColor = parseColor(css, this.alpha);
    }
    set lineWidth(w) {
      this.g.lineWidth = w * Math.hypot(this.m[0], this.m[1]);
    }
    // ---- 路径(屏幕坐标 → Cocos 坐标)
    viewX(x, y) {
      const m = this.m;
      return m[0] * x + m[2] * y + m[4] - this.W / 2;
    }
    viewY(x, y) {
      const m = this.m;
      return this.H / 2 - (m[1] * x + m[3] * y + m[5]);
    }
    beginPath() {
      this.started = false;
    }
    moveTo(x, y) {
      this.g.moveTo(this.viewX(x, y), this.viewY(x, y));
      this.started = true;
    }
    lineTo(x, y) {
      const px = this.viewX(x, y), py = this.viewY(x, y);
      if (!this.started) {
        this.g.moveTo(px, py);
        this.started = true;
      } else this.g.lineTo(px, py);
    }
    quadraticCurveTo(cx, cy, x, y) {
      this.g.quadraticCurveTo(this.viewX(cx, cy), this.viewY(cx, cy), this.viewX(x, y), this.viewY(x, y));
    }
    closePath() {
      this.g.close();
    }
    doFill() {
      this.g.fill();
    }
    doStroke() {
      this.g.stroke();
    }
    /** 椭圆(可旋转): 用多边形近似(边数按大小自适应, 小圆少画点省性能), 在当前变换下画。 */
    ellipse(cx, cy, rx, ry, rot = 0, seg2 = 0) {
      if (!seg2) seg2 = Math.max(8, Math.min(24, Math.round(Math.max(rx, ry) * 0.7)));
      const cs = Math.cos(rot), sn = Math.sin(rot);
      for (let i = 0; i <= seg2; i++) {
        const t2 = i / seg2 * Math.PI * 2;
        const px = Math.cos(t2) * rx, py = Math.sin(t2) * ry;
        const x = cx + px * cs - py * sn, y = cy + px * sn + py * cs;
        if (i === 0) this.moveTo(x, y);
        else this.lineTo(x, y);
      }
      this.closePath();
    }
    circle(cx, cy, r) {
      this.ellipse(cx, cy, r, r, 0);
    }
    rect(x, y, w, h) {
      this.moveTo(x, y);
      this.lineTo(x + w, y);
      this.lineTo(x + w, y + h);
      this.lineTo(x, y + h);
      this.closePath();
    }
    roundRect(x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      const seg2 = 4;
      const corner = (cx, cy, a0) => {
        for (let i = 0; i <= seg2; i++) {
          const a = a0 + i / seg2 * (Math.PI / 2);
          this.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
      };
      this.beginPath();
      corner(x + w - r, y + r, -Math.PI / 2);
      corner(x + w - r, y + h - r, 0);
      corner(x + r, y + h - r, Math.PI / 2);
      corner(x + r, y + r, Math.PI);
      this.closePath();
    }
    // ---- 便捷
    fillRect(x, y, w, h, css) {
      this.fill = css;
      this.beginPath();
      this.rect(x, y, w, h);
      this.doFill();
    }
    fillCircle(cx, cy, r, css) {
      this.fill = css;
      this.beginPath();
      this.circle(cx, cy, r);
      this.doFill();
    }
    fillEllipse(cx, cy, rx, ry, css, rot = 0) {
      this.fill = css;
      this.beginPath();
      this.ellipse(cx, cy, rx, ry, rot);
      this.doFill();
    }
    /**
     * 几个椭圆一起填(树冠 / 云)。注意: Cocos 的 Graphics 会把每个子路径分别三角化, 重叠处不合并,
     * 半透明颜色在重叠处会变深 —— 这里只用不透明颜色。
     */
    blobs(list, css) {
      this.fill = css;
      this.beginPath();
      for (const [x, y, rx, ry] of list) this.ellipse(x, y, rx, ry, 0);
      this.doFill();
    }
    line(x0, y0, x1, y1, css, w) {
      this.strokeStyle = css;
      this.lineWidth = w;
      this.beginPath();
      this.moveTo(x0, y0);
      this.lineTo(x1, y1);
      this.doStroke();
    }
    /** 当前变换下某点的屏幕坐标(给 Label 定位用)。 */
    toScreen(x, y) {
      const [a, b, c, d, e, f] = this.m;
      return [a * x + c * y + e, b * x + d * y + f];
    }
  };
  var PenArt = class {
    constructor(p) {
      this.p = p;
    }
    save() {
      this.p.save();
    }
    restore() {
      this.p.restore();
    }
    translate(x, y) {
      this.p.translate(x, y);
    }
    rotate(r) {
      this.p.rotate(r);
    }
    scale(x, y) {
      this.p.scale(x, y);
    }
    setFill(css) {
      this.p.fill = css;
    }
    setStroke(css, w) {
      this.p.strokeStyle = css;
      this.p.lineWidth = w;
    }
    beginPath() {
      this.p.beginPath();
    }
    moveTo(x, y) {
      this.p.moveTo(x, y);
    }
    lineTo(x, y) {
      this.p.lineTo(x, y);
    }
    quadraticCurveTo(cx, cy, x, y) {
      this.p.quadraticCurveTo(cx, cy, x, y);
    }
    closePath() {
      this.p.closePath();
    }
    ellipse(cx, cy, rx, ry, rot) {
      this.p.ellipse(cx, cy, rx, ry, rot);
    }
    fill() {
      this.p.doFill();
    }
    stroke() {
      this.p.doStroke();
    }
  };

  // assets/scripts/SpritePainter.ts
  var DIM = new Color(184, 184, 184, 255);
  var WHITE = new Color(255, 255, 255, 255);
  var SpritePainter = class {
    constructor(pen, layer) {
      this.pen = pen;
      this.layer = layer;
      this.frames = /* @__PURE__ */ new Map();
      this.pool = [];
      this.used = 0;
      this.dimmed = false;
      /** 整层的色调(黄昏 / 夜里让贴图跟着变暗变色), 乘在每张图上。默认白色 = 不变。 */
      this.tint = [255, 255, 255];
      this.vec = new PenArt(pen);
    }
    /** resources.loadDir('art', SpriteFrame) 加载完调用。 */
    setFrames(list) {
      for (const f of list) this.frames.set(f.name, f);
    }
    get ready() {
      return this.frames.size > 0;
    }
    has(name) {
      return this.frames.has(name) && !!ART_PARTS[name];
    }
    save() {
      this.pen.save();
    }
    restore() {
      this.pen.restore();
    }
    translate(x, y) {
      this.pen.translate(x, y);
    }
    rotate(r) {
      this.pen.rotate(r);
    }
    scale(x, y) {
      this.pen.scale(x, y);
    }
    fade(opacity) {
      this.pen.alpha *= opacity;
    }
    dim(on) {
      this.dimmed = on;
    }
    begin() {
      this.used = 0;
    }
    end() {
      for (let i = this.used; i < this.pool.length; i++) this.pool[i].node.active = false;
    }
    part(name) {
      const frame2 = this.frames.get(name), meta = ART_PARTS[name];
      if (!frame2 || !meta) return;
      let sp = this.pool[this.used];
      if (!sp) {
        const n2 = new Node("part");
        n2.layer = this.layer.layer;
        this.layer.addChild(n2);
        sp = n2.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        this.pool.push(sp);
      }
      this.used++;
      const n = sp.node;
      n.active = true;
      sp.spriteFrame = frame2;
      const [vx, vy, vw, vh] = meta.vb;
      const ui = n.getComponent(UITransform);
      ui.setContentSize(vw, vh);
      ui.setAnchorPoint(-vx / vw, (vh + vy) / vh);
      const [a, b, c, d, e, f] = this.pen.matrix;
      const A = a, B = -b, C = -c, D = d;
      const sx = Math.hypot(A, B);
      const det = A * D - B * C;
      n.setPosition(e - this.pen.W / 2, this.pen.H / 2 - f, 0);
      n.setRotationFromEuler(0, 0, Math.atan2(B, A) * 180 / Math.PI);
      n.setScale(sx, sx ? det / sx : 0, 1);
      const col = this.dimmed ? DIM : WHITE, t2 = this.tint;
      const red = Math.round(col.r * t2[0] / 255), green = Math.round(col.g * t2[1] / 255);
      const blue = Math.round(col.b * t2[2] / 255), alpha = Math.round(255 * this.pen.alpha);
      const ink = sp.color;
      if (ink.r !== red || ink.g !== green || ink.b !== blue || ink.a !== alpha) {
        sp.color = new Color(red, green, blue, alpha);
      }
    }
  };

  // assets/scripts/ridePose.ts
  var PLAYER_ART_SCALE = 1.2;
  var REAR_AXLE_X = -26;
  var FRONT_AXLE_X = 27;
  var TYRE_RADIUS = 14.45;
  var HOP_SECONDS = 0.34;
  var STANDARD_BIKE = {
    rear: REAR_AXLE_X,
    front: FRONT_AXLE_X,
    tyre: TYRE_RADIUS,
    hip: [-10, -40],
    hand: [23, -10],
    foot: [6.8, 17.4],
    lean: 0,
    fork: [19, -42],
    swing: [-4, -23],
    shock: [-14, -34],
    basket: [0, 0],
    pillion: [0, 0],
    lamp: [28, -43],
    exhaust: [-40, -28]
  };
  var BIKE_GEOMETRY = {
    // 破旧摩托：乡下旧越野小摩托（标准尺寸）
    starter: STANDARD_BIKE,
    // 丛林绿：街车 / 裸车。17 寸宽胎、车身紧凑、宽把直立坐姿
    jungle: {
      rear: -27,
      front: 29,
      tyre: 13.8,
      hip: [-10, -39],
      hand: [21, -14],
      foot: [6, 16.5],
      lean: -0.1,
      fork: [20, -45],
      swing: [-3, -22],
      shock: [-12, -33],
      basket: [2, -1],
      pillion: [0, -1],
      lamp: [28, -43],
      exhaust: [-34, -26]
    },
    // 泰式花纹：复古巡航车。车身长、座低、前叉斜长、高把往回拉、脚往前伸、上身往后靠
    thai: {
      rear: -36,
      front: 38,
      tyre: 13.6,
      hip: [-16, -30],
      hand: [21, -21],
      foot: [19, 12],
      lean: -0.38,
      fork: [23, -43],
      swing: [-8, -21],
      shock: [-19, -30],
      basket: [8, 3],
      pillion: [-8, 8],
      lamp: [35, -40],
      exhaust: [-48, -21]
    },
    // 金色：大型拉力探险车。大轮子、车身高、坐得高、身体直立
    gold: {
      rear: -28,
      front: 31,
      tyre: 17,
      hip: [-10, -50],
      hand: [21, -12],
      foot: [6, 22],
      lean: -0.08,
      fork: [21, -53],
      swing: [-4, -28],
      shock: [-14, -42],
      basket: [3, -8],
      pillion: [0, -9],
      lamp: [31, -55],
      exhaust: [-41, -36]
    },
    // 终极黑金：仿赛超跑。低矮宽胎、低把、后移脚踏、趴着骑
    blackgold: {
      rear: -28,
      front: 29,
      tyre: 13,
      hip: [-13, -42],
      hand: [26, -1],
      foot: [1, 12],
      lean: 0.6,
      fork: [22, -44],
      swing: [-4, -24],
      shock: [-12, -35],
      basket: [5, -2],
      pillion: [-2, -4],
      lamp: [31, -41],
      exhaust: [-37, -27]
    }
  };
  function bikeGeometry(id) {
    return id && BIKE_GEOMETRY[id] || STANDARD_BIKE;
  }
  var PIVOT_Y = -29;
  var ramp = (x) => Math.max(0, Math.min(1, x));
  var ease = (t2) => t2 * t2 * (3 - 2 * t2);
  var rampUp = (distance) => ramp(distance / 9);
  function trackSurface(s, x) {
    const ground = s.groundY(x);
    for (const board of s.map.ramps) {
      const start = board.x + 18;
      if (x >= start && x <= board.x + board.len - MAP_STEP) return ground - 6 * rampUp(x - start);
    }
    return ground;
  }
  function wheelContact(s, visualAngle) {
    var _a3, _b;
    const center = s.x + s.speedNow * ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
    if (s.bridgeDeck) {
      return { angle: Math.atan(bridgeDeckSlope(s.bridgeDeck)), height: bridgeDeckY(s.bridgeDeck, center) - s.y };
    }
    const reach = PLAYER_ART_SCALE * Math.cos(visualAngle);
    const g = bikeGeometry(s.ridingElephant ? null : (_b = s.bike) == null ? void 0 : _b.id);
    let rearX = center + g.rear * reach, frontX = center + g.front * reach;
    if (s.isGapAt(rearX)) rearX = center;
    if (s.isGapAt(frontX)) frontX = center;
    let rearLift = 0, frontLift = 0;
    for (const ramp2 of s.map.ramps) {
      const lip = ramp2.x + ramp2.len - MAP_STEP, start = ramp2.x + 18;
      if (frontX < start || rearX > lip) continue;
      if (frontX > lip) {
        if (center <= lip || s.y < s.groundY(lip) + 5) frontX = lip;
        else rearX = Math.min(center, lip + MAP_STEP * 2);
      }
      const deck = (x) => x >= start && x <= lip ? 6 * rampUp(x - start) : 0;
      rearLift = deck(rearX);
      frontLift = deck(frontX);
      break;
    }
    const rearY = s.groundY(rearX) - rearLift, frontY = s.groundY(frontX) - frontLift;
    const width = Math.max(1, frontX - rearX);
    return {
      angle: Math.atan2(frontY - rearY, width),
      height: rearY + (frontY - rearY) * (center - rearX) / width - s.y
    };
  }
  function ridePresentationTime(s) {
    var _a3;
    return s.time + ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
  }
  function rideRenderY(s) {
    var _a3;
    const ahead = (_a3 = s.renderAheadSec) != null ? _a3 : 0;
    if (ahead < 1e-9 || s.grounded || s.falling || s.state !== "running") return s.y;
    if (s.flying) {
      if (s.mount.timeLeftSec <= SIM_STEP) return s.y;
      const nextX = s.x + s.speedNow * SIM_STEP;
      return eagleRideY(s.y, s.groundY(nextX), s.time + SIM_STEP, ahead);
    }
    const x = s.x + s.speedNow * ahead, y = s.y + (s.vy + GRAVITY * SIM_STEP) * ahead;
    const deck = landingBridgeDeck(s.map, s.x, s.y, x, y);
    if (deck) return bridgeDeckY(deck, x);
    return s.isGapAt(x) ? y : Math.min(y, s.groundY(x));
  }
  function rideFlip(s) {
    var _a3;
    const ahead = (_a3 = s.renderAheadSec) != null ? _a3 : 0, angle = s.flipAngle;
    if (ahead < 1e-9 || !angle || s.grounded || s.falling || !s.canFlip || s.state !== "running") return angle;
    return advanceFlipAngle(angle, s.holding && s.holdT >= FLIP_HOLD_SEC, ahead);
  }
  function rideFrame(s, visualAngle, fallTime, crashTime) {
    var _a3;
    const size = PLAYER_ART_SCALE;
    let grade = 0, angle = visualAngle, height = rideRenderY(s) - s.y;
    if (s.grounded && !s.falling) {
      const contact = wheelContact(s, visualAngle);
      grade = angle = contact.angle;
      height = contact.height;
    } else if (s.falling) {
      angle += Math.min(1.1, fallTime * 2.2);
    } else if (s.airT < 0.12 && !s.flying) {
      const releaseX = s.x - s.speedNow * s.airT;
      for (const board of s.map.ramps) {
        if (releaseX >= board.x + 18 && releaseX <= board.x + board.len) {
          height -= 6 * (1 - ease(ramp((s.airT + ((_a3 = s.renderAheadSec) != null ? _a3 : 0)) / 0.12)));
          break;
        }
      }
    }
    if (crashTime > 0) {
      const t2 = ramp(1 - crashTime / 0.55);
      const kick = Math.sin(Math.min(1, t2 * 1.6) * Math.PI) * (1 - t2 * 0.5);
      angle += -0.5 * kick + Math.sin(crashTime * 45) * 0.18 * crashTime;
      height -= 12 * kick;
    }
    angle -= rideFlip(s) * Math.PI / 180;
    const pivot = PIVOT_Y * size;
    return {
      x: pivot * (Math.sin(angle) - Math.sin(grade)),
      y: height + pivot * (Math.cos(grade) - Math.cos(angle)),
      angle,
      size
    };
  }
  function ridePoint(frame2, localX, localY) {
    const c = Math.cos(frame2.angle) * frame2.size, s = Math.sin(frame2.angle) * frame2.size;
    return { x: frame2.x + localX * c - localY * s, y: frame2.y + localX * s + localY * c };
  }
  var wrapped = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
  function beginPickupRotation(s, frame2, rotation) {
    var _a3, _b;
    const prev = rotation.last, now = s.time + ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
    if (!prev || prev.flip <= 0 || now < prev.time || now - prev.time > 0.12) return;
    const dt = now - prev.time, angle = prev.angle + prev.speed * dt;
    let arc = wrapped(frame2.angle - angle);
    if (Math.abs(arc) < 0.44) return;
    if (Math.abs(arc) > 2.15 && arc * prev.speed < 0) arc -= Math.sign(arc) * Math.PI * 2;
    const at = ridePoint(frame2, 0, PIVOT_Y);
    rotation.recovery = {
      start: now,
      time: now,
      angle,
      speed: prev.speed,
      target: angle + arc,
      rawAngle: frame2.angle,
      cx: prev.cx + prev.vx * dt - s.x - s.speedNow * ((_b = s.renderAheadSec) != null ? _b : 0) - at.x,
      cy: prev.cy + prev.vy * dt - s.y - at.y
    };
  }
  function presentedRideFrame(s, frame2, rotation) {
    var _a3, _b;
    const ahead = (_a3 = s.renderAheadSec) != null ? _a3 : 0, now = s.time + ahead, recovery = rotation.recovery;
    if (recovery && now < recovery.start) {
      rotation.recovery = rotation.last = void 0;
      return frame2;
    }
    if (!recovery && !s.flipAngle) {
      rotation.last = void 0;
      return frame2;
    }
    let displayedFlip = rideFlip(s);
    const previous = rotation.last;
    const shallowRelease = !s.holding && s.canFlip && !s.grounded && !s.falling && s.state === "running";
    if (shallowRelease && !recovery && previous && previous.flip === s.flipAngle && previous.displayedFlip > displayedFlip) {
      const excess = previous.displayedFlip - displayedFlip - 120 * Math.max(0, now - previous.time);
      if (excess > 0) {
        const angle = frame2.angle - excess * Math.PI / 180, pivot = PIVOT_Y * frame2.size;
        frame2 = {
          ...frame2,
          angle,
          x: frame2.x + pivot * (Math.sin(angle) - Math.sin(frame2.angle)),
          y: frame2.y + pivot * (Math.cos(frame2.angle) - Math.cos(angle))
        };
        displayedFlip += excess;
      }
    }
    if (recovery) {
      const dt2 = Math.max(0, Math.min(0.1, now - recovery.time)), age = now - recovery.start;
      const offset = wrapped(frame2.angle - recovery.rawAngle);
      const target = recovery.target + offset;
      if (dt2 > 1e-6) {
        const targetSpeed = Math.max(-13, Math.min(13, offset / dt2));
        const error = recovery.angle - (target - targetSpeed * dt2), velocity = recovery.speed - targetSpeed;
        const spring = 16, c = velocity + spring * error, damp = Math.exp(-spring * dt2);
        recovery.angle = target + (error + c * dt2) * damp;
        recovery.speed = targetSpeed + (velocity - spring * c * dt2) * damp;
      }
      recovery.rawAngle = frame2.angle;
      recovery.target = target;
      recovery.time = now;
      const angle = recovery.angle, pivot = PIVOT_Y * frame2.size, decay = Math.exp(-age * 13);
      const corrected = {
        angle,
        size: frame2.size,
        x: frame2.x + pivot * (Math.sin(angle) - Math.sin(frame2.angle)) + recovery.cx * decay,
        y: frame2.y + pivot * (Math.cos(frame2.angle) - Math.cos(angle)) + recovery.cy * decay
      };
      let sunk = 0;
      const g = bikeGeometry((_b = s.bike) == null ? void 0 : _b.id);
      for (const [x, y, r] of [[g.rear, -g.tyre, g.tyre], [g.front, -g.tyre, g.tyre], [0, -72, 8]]) {
        const at = ridePoint(corrected, x, y), wx = s.x + s.speedNow * ahead + at.x;
        if (!s.isGapAt(wx)) {
          const deck = s.bridgeDeck;
          const floor = deck && wx >= deck.x && wx <= deck.endX ? bridgeDeckY(deck, wx) : s.groundY(wx);
          sunk = Math.max(sunk, s.y + at.y + r * frame2.size - floor);
        }
      }
      corrected.y -= Math.min(27, sunk) * ease(ramp(age / 0.13)) * Math.min(1, Math.abs(wrapped(target - angle)) * 2);
      frame2 = corrected;
      const settled = age > 0.2 && Math.abs(wrapped(target - angle)) < 5e-3 && Math.abs(recovery.speed) < 0.3;
      if (settled || age > 0.85) {
        rotation.recovery = void 0;
      }
    }
    const com = ridePoint(frame2, 0, PIVOT_Y), cx = s.x + s.speedNow * ahead + com.x, cy = s.y + com.y;
    const prev = rotation.last, dt = prev ? now - prev.time : 0;
    if (prev && dt >= 0 && dt < 0.15) {
      if (dt > 1e-6) {
        prev.speed = wrapped(frame2.angle - prev.angle) / dt;
        prev.vx = (cx - prev.cx) / dt;
        prev.vy = (cy - prev.cy) / dt;
      }
      prev.angle = frame2.angle;
      prev.time = now;
      prev.flip = s.flipAngle;
      prev.displayedFlip = displayedFlip;
      prev.cx = cx;
      prev.cy = cy;
    } else rotation.last = { angle: frame2.angle, speed: 0, time: now, flip: s.flipAngle, displayedFlip, cx, cy, vx: s.speedNow, vy: s.vy };
    return frame2;
  }
  function landingLoad(remaining, strength) {
    const t2 = ramp(1 - remaining / 0.16);
    return strength * Math.sin(Math.PI * t2) * (1 - 0.34 * t2);
  }
  function chassisPosition(wheelAngle, grounded, load) {
    const road = grounded ? 0.85 * Math.sin(wheelAngle * 0.34) + 0.38 * Math.sin(wheelAngle * 0.69 + 0.8) : -0.75;
    return road + 4.5 * load;
  }
  function passengerSeat(animal, chassisY, bikeId) {
    const g = bikeGeometry(bikeId);
    return animal === "cat" ? { x: 28 + g.basket[0], y: -35.8 + g.basket[1] + chassisY, angle: 0, scale: 0.84 } : { x: -30 + g.pillion[0], y: -39.5 + g.pillion[1] + chassisY, angle: 0, scale: 0.9 };
  }
  function pickupOrigin(s, animal) {
    let startX = s.x + 30, distance = 45;
    for (const pickup of s.map.animals) {
      const d = Math.abs(pickup.x - s.x);
      if (pickup.k === animal && pickup.taken && d < distance) {
        startX = pickup.x;
        distance = d;
      }
    }
    return { x: startX, y: s.groundY(startX) + 2, grade: Math.atan(s.groundSlope(startX)) };
  }
  function startBoarding(s, animal) {
    const at = pickupOrigin(s, animal);
    return { animal, startedAt: s.time, startX: at.x, startY: at.y, startGrade: at.grade };
  }
  function bikeSpace(s, ride, x, y) {
    var _a3;
    const renderX = s.x + s.speedNow * ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
    const dx = x - renderX - ride.x, dy = y - s.y - ride.y;
    const c = Math.cos(ride.angle) / ride.size, sn = Math.sin(ride.angle) / ride.size;
    return { x: dx * c + dy * sn, y: -dx * sn + dy * c };
  }
  function boardingPose(s, ride, boarding, chassisY) {
    var _a3;
    const k = ramp((ridePresentationTime(s) - boarding.startedAt) / HOP_SECONDS), e = ease(k);
    const seat = passengerSeat(boarding.animal, chassisY, (_a3 = s.bike) == null ? void 0 : _a3.id);
    const launch = bikeSpace(s, ride, boarding.startX, boarding.startY);
    const arc = 16 * k * k * (1 - k) * (1 - k);
    const angle = Math.atan2(Math.sin(boarding.startGrade - ride.angle), Math.cos(boarding.startGrade - ride.angle));
    return {
      x: launch.x + (seat.x - launch.x) * e + (boarding.animal === "cat" ? 4 : -4) * arc,
      y: launch.y + (seat.y - launch.y) * e - (boarding.animal === "cat" ? 23 : 30) * arc,
      angle: angle * (1 - e) - 0.32 * Math.sin(e * 2 * Math.PI),
      scale: (boarding.animal === "cat" ? 1.25 : 1.2) / ride.size * (1 - e) + seat.scale * e
    };
  }
  function emissionPoint(s, angle, fallTime, crashTime, wheelA, load, exhaust) {
    var _a3, _b;
    const frame2 = rideFrame(s, angle, fallTime, crashTime);
    const chassisY = exhaust ? chassisPosition(wheelA, s.grounded, load) : 0;
    const g = bikeGeometry((_a3 = s.bike) == null ? void 0 : _a3.id);
    const at = ridePoint(frame2, exhaust ? g.exhaust[0] : g.rear, exhaust ? g.exhaust[1] + chassisY : -0.8);
    return { x: s.x + s.speedNow * ((_b = s.renderAheadSec) != null ? _b : 0) + at.x, y: s.y + at.y };
  }

  // assets/scripts/rideCamera.ts
  var CAMERA_GROUND_Y = 282;
  var RIDE_ZOOM = 0.8;
  function resetRideCamera(view2, sim) {
    view2.camY = sim.y - CAMERA_GROUND_Y;
    view2.camV = 0;
    view2.visAngle = Math.atan(sim.groundSlope(sim.x));
    view2.zoom = RIDE_ZOOM;
  }
  function updateRideCamera(view2, sim, dt, boost) {
    if (dt <= 0) return;
    const ground = sim.falling ? sim.fallFromY : sim.groundY(sim.x);
    const speed = sim.speedNow || 420;
    const advance = Math.min(370, Math.max(230, speed * 0.52));
    const ahead = sim.falling ? ground : sim.groundY(sim.x + advance);
    const terrainTarget = ground - CAMERA_GROUND_Y + (ahead - ground) * 0.34;
    const riderY = rideRenderY(sim);
    const headroom = (sim.flying ? 198 : sim.ridingElephant ? 183 : 153) + (sim.eagleOnShoulder ? 18 : 0);
    const descent = Math.min(150, Math.max(0, sim.vy) * 0.2);
    const target = Math.min(terrainTarget, riderY - headroom + descent);
    const delta = view2.camY - target;
    if (Math.abs(delta) > 440) {
      view2.camY = target;
      view2.camV = 0;
    } else {
      const rate = 6.5, decay = Math.exp(-rate * dt);
      const velocity = view2.camV + rate * delta;
      view2.camY = target + (delta + velocity * dt) * decay;
      view2.camV = (view2.camV - rate * velocity * dt) * decay;
    }
    const topLimit = riderY - headroom + 20;
    if (view2.camY > topLimit) {
      view2.camY = topLimit;
      view2.camV = Math.min(0, view2.camV);
    }
    const air = sim.grounded || sim.falling ? 0 : Math.max(0, ground - riderY);
    const speedZoom = Math.max(0, speed - 500) / 2400;
    const airZoom = Math.max(0, air - 190) / 760;
    const targetZoom = Math.max(0.6, RIDE_ZOOM - speedZoom - airZoom - Math.min(1, boost / 0.8) * 0.035);
    view2.zoom += (targetZoom - view2.zoom) * -Math.expm1(-2.5 * dt);
    const slope = sim.grounded ? wheelContact(sim, view2.visAngle).angle : sim.flying ? 0.05 : Math.max(-0.5, Math.min(0.6, Math.atan2(sim.vy, Math.max(200, speed)) * 0.6));
    const turn2 = (slope - view2.visAngle) * -Math.expm1(-(sim.grounded ? 16 : 6) * dt);
    view2.visAngle += Math.min(5 * dt, Math.max(-5 * dt, turn2));
  }
  function impactOffset(time, strength) {
    return [
      strength * 0.5 * (0.6 * Math.sin(time * 61) + 0.4 * Math.sin(time * 37.3)),
      strength * 0.5 * (0.6 * Math.sin(time * 53.7) + 0.4 * Math.sin(time * 29.1))
    ];
  }

  // assets/scripts/art.ts
  var OUT = "rgba(28,18,10,0.75)";
  function shade(hex, k) {
    const p = (i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    const c = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, "0");
    return "#" + c(p(0)) + c(p(1)) + c(p(2));
  }
  function ell(a, cx, cy, rx, ry, fill, rot = 0, outline = true, lw = 1.5) {
    a.beginPath();
    a.ellipse(cx, cy, rx, ry, rot);
    a.setFill(fill);
    a.fill();
    if (outline) {
      a.setStroke(OUT, lw);
      a.stroke();
    }
  }
  function poly(a, pts, fill, outline = true, lw = 1.5) {
    a.beginPath();
    a.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) a.lineTo(pts[i], pts[i + 1]);
    a.closePath();
    a.setFill(fill);
    a.fill();
    if (outline) {
      a.setStroke(OUT, lw);
      a.stroke();
    }
  }
  function seg(a, x0, y0, x1, y1, w, color, outline = true) {
    if (outline) {
      a.beginPath();
      a.moveTo(x0, y0);
      a.lineTo(x1, y1);
      a.setStroke(OUT, w + 2.4);
      a.stroke();
      ell(a, x0, y0, (w + 2.4) / 2, (w + 2.4) / 2, OUT, 0, false);
      ell(a, x1, y1, (w + 2.4) / 2, (w + 2.4) / 2, OUT, 0, false);
    }
    a.beginPath();
    a.moveTo(x0, y0);
    a.lineTo(x1, y1);
    a.setStroke(color, w);
    a.stroke();
    ell(a, x0, y0, w / 2, w / 2, color, 0, false);
    ell(a, x1, y1, w / 2, w / 2, color, 0, false);
  }
  function limb(a, x0, y0, x1, y1, x2, y2, w0, w1, color) {
    seg(a, x0, y0, x1, y1, w0, color);
    seg(a, x1, y1, x2, y2, w1, color);
  }
  function joint(x0, y0, x2, y2, l1, l2, bend) {
    const dx = x2 - x0, dy = y2 - y0;
    const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
    return [x0 + ux * a - uy * h * bend, y0 + uy * a + ux * h * bend];
  }
  function wheel(a, x, y, r, ang, exposure = 0) {
    ell(a, x, y, r, r, "#1c1c1c", 0, true, 1.2);
    const tread = `rgba(46,46,46,${1 - exposure})`;
    for (let k = 0; k < 14 && exposure < 1; k++) {
      const t2 = ang + k / 14 * Math.PI * 2;
      ell(a, x + Math.cos(t2) * (r - 0.5), y + Math.sin(t2) * (r - 0.5), 2.2, 1.4, tread, t2, false);
    }
    ell(a, x, y, r - 4.5, r - 4.5, "#3a3a3a", 0, false);
    ell(a, x, y, r - 5.5, r - 5.5, "#b9bcc0", 0, false);
    ell(a, x, y, r - 7, r - 7, "#3a3a3a", 0, false);
    const wire = `rgba(215,217,220,${1 - exposure})`;
    for (let k = 0; k < 6 && exposure < 1; k++) {
      const t2 = ang * 1 + k / 6 * Math.PI;
      a.beginPath();
      a.moveTo(x - Math.cos(t2) * (r - 6), y - Math.sin(t2) * (r - 6));
      a.lineTo(x + Math.cos(t2) * (r - 6), y + Math.sin(t2) * (r - 6));
      a.setStroke(wire, 1);
      a.stroke();
    }
    if (exposure > 0) {
      ell(a, x, y, r - 6.5, r - 6.5, `rgba(176,174,152,${exposure * 0.32})`, 0, false);
      a.save();
      a.translate(x, y);
      a.rotate(ang);
      a.beginPath();
      a.moveTo(-5, -r + 3);
      a.quadraticCurveTo(-3, -r + 1, -0.5, -r + 1);
      a.setStroke(`rgba(188,177,145,${exposure * 0.7})`, 1);
      a.stroke();
      a.restore();
    }
    ell(a, x, y, 2.6, 2.6, "#e6e6e6", 0, true, 1);
  }
  function drawBike(a, b) {
    const c = b.color, dark = shade(c, -0.35), light = shade(c, 0.35);
    seg(a, -24, -14, -4, -24, 4, "#5a5a5a");
    wheel(a, -24, -14, 14, b.wheelA, b.exposure);
    wheel(a, 25, -14, 14, b.wheelA, b.exposure);
    a.save();
    a.translate(0, b.bob);
    seg(a, 25, -14, 17, -40, 3.4, "#9a9a9a");
    seg(a, 24, -18, 20, -30, 5, "#c8c8c8", false);
    poly(a, [-10, -26, 8, -26, 10, -16, -2, -12, -12, -16], "#4b4d52");
    for (let k = 0; k < 3; k++) {
      a.beginPath();
      a.moveTo(-6 + k * 5, -25);
      a.lineTo(-6 + k * 5, -16);
      a.setStroke("#2c2d30", 1.2);
      a.stroke();
    }
    a.beginPath();
    a.moveTo(4, -17);
    a.quadraticCurveTo(-8, -10, -20, -24);
    a.setStroke(OUT, 5.4);
    a.stroke();
    a.beginPath();
    a.moveTo(4, -17);
    a.quadraticCurveTo(-8, -10, -20, -24);
    a.setStroke("#c4c4c4", 3.4);
    a.stroke();
    ell(a, -27, -26, 9, 3.6, "#9da0a4", -0.35);
    poly(a, [-40, -30, -30, -36, -12, -36, -8, -30, -22, -28], c);
    poly(a, [-20, -35, -6, -36, -4, -27, -18, -27], dark);
    ell(a, -12, -31, 5, 3.6, "#f4f4f4", 0, true, 1);
    poly(a, [-4, -38, 6, -42, 16, -38, 14, -30, -2, -30], c);
    poly(a, [0, -38, 6, -40.5, 12, -38, 6, -36], light, false);
    if (b.id === "thai" || b.id === "blackgold") {
      const deco = b.id === "thai" ? "#b0122b" : "#e2b93b";
      for (let k = 0; k < 3; k++) ell(a, 1 + k * 5, -33, 1.8, 1.8, deco, 0, false);
    }
    poly(a, [-22, -38, -2, -39, 0, -36, -20, -35], "#262626");
    a.beginPath();
    a.moveTo(14, -31);
    a.quadraticCurveTo(25, -36, 36, -29);
    a.setStroke(OUT, 5.4);
    a.stroke();
    a.beginPath();
    a.moveTo(14, -31);
    a.quadraticCurveTo(25, -36, 36, -29);
    a.setStroke(c, 3.4);
    a.stroke();
    ell(a, 21, -40, 4.5, 5, "#3a3a3a");
    ell(a, 23, -40, 2.8, 3.6, "#fff4b0", 0, false);
    seg(a, 17, -42, 13, -50, 2.6, "#2a2a2a");
    seg(a, 11, -51, 16, -50, 3.2, "#1a1a1a");
    a.restore();
  }
  var OUTFIT = {
    default: { shirt: "#ff8c42", deco: "", pants: "#2c4a7a" },
    "rider-floral": { shirt: "#ff5fa2", deco: "flower", pants: "#2c4a7a" },
    "rider-explorer": { shirt: "#b8955a", deco: "pocket", pants: "#6b5a3a" },
    "rider-apron": { shirt: "#f2efe6", deco: "apron", pants: "#2c4a7a" },
    "rider-songkran": { shirt: "#22b8c4", deco: "flower", pants: "#2c4a7a" }
  };
  function drawRider(a, hipX, hipY, p) {
    var _a3, _b;
    const o = (_b = OUTFIT[(_a3 = p.outfit) != null ? _a3 : "default"]) != null ? _b : OUTFIT.default;
    const skin = "#e3a77a";
    const fl = p.flail;
    const torsoAng = 0.25 + p.lean * 0.35 + p.tuck * 0.5 - p.absorb * 0.1 + Math.sin(p.t * 30) * fl * 0.4;
    const hip = [hipX, hipY + p.absorb * 3];
    const sh = [hip[0] + Math.sin(torsoAng) * 21, hip[1] - Math.cos(torsoAng) * 21];
    let foot, hand;
    if (p.mode === "elephant") {
      foot = [hip[0] + 6, hip[1] + 16];
      hand = [sh[0] + 12, sh[1] + 10];
    } else if (p.mode === "carried") {
      foot = [hip[0] + 4 + Math.sin(p.t * 9) * 4, hip[1] + 22];
      hand = [sh[0] + 2, sh[1] - 16];
    } else {
      foot = [hipX + 10 - p.tuck * 2, hipY + 18 - p.tuck * 10];
      hand = [hipX + 22 - p.tuck * 6, hipY - 12 + p.tuck * 4];
    }
    if (fl > 0) {
      foot = [foot[0] + Math.sin(p.t * 37) * 8 * fl, foot[1] - Math.abs(Math.cos(p.t * 31)) * 6 * fl];
      hand = [hand[0] + Math.cos(p.t * 41) * 10 * fl, hand[1] - 10 * fl];
    }
    const pants = o.pants, pantsDark = shade(pants, -0.3), shirt = o.shirt;
    const kneeFar = joint(hip[0], hip[1], foot[0] - 3, foot[1], 12, 12, -1);
    limb(a, hip[0], hip[1], kneeFar[0], kneeFar[1], foot[0] - 3, foot[1], 6.5, 5.5, pantsDark);
    ell(a, foot[0] - 1, foot[1] + 1, 4.5, 2.6, "#3b2a1e");
    const nx = sh[0] - 1, ny = sh[1] + 2;
    const top = [], bot = [];
    for (let i = 0; i <= 5; i++) {
      const x = nx - i * 5.5, y = ny + Math.sin(p.t * 20 - i * 0.9) * i * 0.9 - i * 0.6;
      const w = 3 - i * 0.45;
      top.push(x, y - w);
      bot.unshift(x, y + w);
    }
    poly(a, [...top, ...bot], "#ffd23f", true, 1.2);
    poly(a, [nx - 2, ny - 1, nx + 2, ny - 1, nx + 2, ny + 3, nx - 2, ny + 3], "#ffd23f", false);
    a.save();
    a.translate(hip[0], hip[1]);
    a.rotate(torsoAng);
    poly(a, [-6, 1, 6, 1, 7, -12, 5, -22, -5, -22, -7, -12], shirt);
    if (o.deco === "flower") {
      for (const [x, y] of [[-2, -6], [3, -14], [-3, -17], [2, -3]]) ell(a, x, y, 1.8, 1.8, "#fff7c2", 0, false);
    }
    if (o.deco === "pocket") {
      poly(a, [1, -16, 5, -16, 5, -12, 1, -12], shade(shirt, -0.2), true, 1);
    }
    if (o.deco === "apron") {
      poly(a, [-4, -1, 5, -1, 5, -15, -4, -15], "#3d7fd9", true, 1);
    }
    poly(a, [-6, 1, 6, 1, 6, -3, -6, -3], shade(pants, -0.1), false);
    a.restore();
    const knee = joint(hip[0], hip[1], foot[0], foot[1], 12, 12, -1);
    limb(a, hip[0], hip[1], knee[0], knee[1], foot[0], foot[1], 7, 6, pants);
    ell(a, foot[0] + 2, foot[1] + 1, 5, 3, "#4a3424");
    const elbow = joint(sh[0], sh[1], hand[0], hand[1], 10.5, 10.5, 1);
    limb(a, sh[0], sh[1], elbow[0], elbow[1], hand[0], hand[1], 5.5, 4.6, shirt);
    seg(a, elbow[0] + (hand[0] - elbow[0]) * 0.55, elbow[1] + (hand[1] - elbow[1]) * 0.55, hand[0], hand[1], 4.2, skin, false);
    ell(a, hand[0], hand[1], 3, 3, "#222222");
    const hx = sh[0] + Math.sin(torsoAng) * 9 + 2, hy = sh[1] - Math.cos(torsoAng) * 9;
    a.save();
    a.translate(hx, hy);
    a.rotate(torsoAng * 0.4);
    ell(a, 0, 0, 9.5, 9, "#e63946");
    poly(a, [-9, -2, 9.5, -3, 9, 0, -9, 1], "#ffffff", false);
    poly(a, [2, -2, 10, -2, 10.5, 4, 3, 4], "#1d3557");
    ell(a, 6, -0.5, 2.2, 1.2, "rgba(255,255,255,0.7)", 0, false);
    poly(a, [4, 4, 10, 4, 8, 8, 3, 7], "#c22f3a");
    ell(a, -3, -5, 3, 2, "rgba(255,255,255,0.45)", -0.4, false);
    a.restore();
  }
  function drawCat(a, t2, pose, wear, wind = 0) {
    const fur = "#f2a541", stripe = "#d7802a", belly = "#fde9c8";
    const blink = t2 % 3.2 < 0.12;
    const run = pose === "run" || pose === "leap";
    if (pose !== "basket") {
      const sw = Math.sin(t2 * (run ? 14 : 3)) * 6;
      a.beginPath();
      a.moveTo(-8, -6);
      a.quadraticCurveTo(-20, -10 + sw * 0.3, -16 + sw, -26);
      a.setStroke(OUT, 6.4);
      a.stroke();
      a.beginPath();
      a.moveTo(-8, -6);
      a.quadraticCurveTo(-20, -10 + sw * 0.3, -16 + sw, -26);
      a.setStroke(fur, 4.2);
      a.stroke();
    }
    if (pose === "basket") {
      ell(a, 0, -6, 8, 7, fur);
    } else if (run) {
      const g = Math.sin(t2 * 22);
      seg(a, -6, -6, -8 - g * 4, 0, 3.4, fur);
      seg(a, 6, -6, 8 + g * 4, 0, 3.4, fur);
      ell(a, 0, -9, 11, 6.5, fur);
    } else {
      seg(a, 3, -6, 4, 0, 3.4, fur);
      seg(a, 7, -6, 8, 0, 3.4, fur);
      ell(a, 0, -9, 9, 9.5, fur);
      ell(a, 3, -7, 4.5, 6, belly, 0, false);
      for (const y of [-14, -10]) {
        a.beginPath();
        a.moveTo(-8, y);
        a.lineTo(-3, y - 1);
        a.setStroke(stripe, 1.6);
        a.stroke();
      }
    }
    const hx = run ? 10 : 4, hy = run ? -14 : pose === "basket" ? -17 : -21;
    a.save();
    a.translate(hx, hy);
    const earBack = wind * 0.5;
    a.save();
    a.rotate(-earBack);
    poly(a, [-7, -3, -5, -12, -1, -6], fur);
    poly(a, [-5.5, -4, -4.6, -9.5, -2.2, -5.8], "#f7b6b0", false);
    a.restore();
    a.save();
    a.rotate(-earBack);
    poly(a, [2, -6, 6, -12, 7.5, -3], fur);
    poly(a, [3, -6, 5.6, -9.6, 6.5, -4.4], "#f7b6b0", false);
    a.restore();
    ell(a, 0, 0, 8.5, 7.5, fur);
    for (const x of [-3, 0, 3]) {
      a.beginPath();
      a.moveTo(x, -7);
      a.lineTo(x, -4);
      a.setStroke(stripe, 1.4);
      a.stroke();
    }
    ell(a, 3, 2.5, 4, 2.8, belly, 0, false);
    if (blink) {
      a.beginPath();
      a.moveTo(-1, -1);
      a.lineTo(2, -1);
      a.moveTo(4, -1);
      a.lineTo(7, -1);
      a.setStroke("#222222", 1.2);
      a.stroke();
    } else {
      ell(a, 0.5, -1, 1.3, 1.9, "#222222", 0, false);
      ell(a, 5.5, -1, 1.3, 1.9, "#222222", 0, false);
    }
    ell(a, 3.2, 1.6, 1.3, 1, "#ff8fa0", 0, false);
    a.beginPath();
    a.moveTo(6, 2.5);
    a.lineTo(12, 1.5);
    a.moveTo(6, 3.5);
    a.lineTo(12, 4);
    a.setStroke("rgba(60,40,30,0.55)", 0.7);
    a.stroke();
    if (wear === "cat-glasses") {
      poly(a, [-1.5, -2.5, 8, -2.5, 8, 0.5, -1.5, 0.5], "#111111", false);
    }
    if (wear === "cat-bandana") {
      poly(a, [-7, 4.5, 7, 4.5, 0, 10], "#e63946");
    }
    a.restore();
    if (wear === "cat-vest" && pose !== "basket") poly(a, [-7, -15, 7, -15, 8, -4, -8, -4], "#3d7fd9");
  }
  function drawDog(a, t2, pose, wear, wind = 0) {
    const fur = "#d98a3a", cream = "#fbe7c6", dark = "#a8622a";
    const run = pose === "run";
    const wag = Math.sin(t2 * (pose === "sit" ? 12 : 8)) * 0.35;
    a.save();
    a.translate(-10, -16);
    a.rotate(wag);
    ell(a, -2, -5, 5.5, 5, fur);
    ell(a, -2, -5, 2.4, 2.2, cream, 0, false);
    a.restore();
    if (run) {
      const g = Math.sin(t2 * 20);
      seg(a, -7, -8, -10 - g * 5, 0, 4, fur);
      seg(a, 8, -8, 11 + g * 5, 0, 4, fur);
      ell(a, 0, -12, 13, 7.5, fur);
    } else {
      seg(a, -6, -8, -6, 0, 4, dark);
      seg(a, 7, -8, 8, 0, 4, fur);
      ell(a, 0, -12, 11, 9, fur);
      ell(a, 5, -9, 5, 6, cream, 0, false);
    }
    if (wear === "dog-cape") poly(a, [-10, -18, 4, -20, -12 + Math.sin(t2 * 15) * 3, -6], "#7b2cbf");
    a.save();
    a.translate(run ? 13 : 9, run ? -18 : -22);
    const back = wind * 0.6;
    a.save();
    a.rotate(-back);
    poly(a, [-6, -4, -4, -13, 0, -6], fur);
    poly(a, [-4.8, -5, -3.8, -10.5, -1.2, -6.2], "#f3c08a", false);
    a.restore();
    a.save();
    a.rotate(-back);
    poly(a, [1, -6, 5, -13, 6.5, -3], dark);
    a.restore();
    ell(a, 0, 0, 8.5, 7.5, fur);
    ell(a, 5, 2.5, 5.5, 3.8, cream, 0, true, 1);
    ell(a, 9.5, 1.2, 1.8, 1.4, "#222222", 0, false);
    ell(a, 2, -2, 1.3, 1.6, "#222222", 0, false);
    if (pose !== "sit" || Math.sin(t2 * 2) > 0) {
      const tw = Math.sin(t2 * 16) * 1.2;
      ell(a, 6.5, 6.5 + tw * 0.3, 2, 3.2, "#ff7a8a", 0.2 + tw * 0.05, true, 0.8);
    }
    if (wear === "dog-bandana" || wear === "dog-collar") poly(a, [-6, 5, 6, 5, wear === "dog-collar" ? 6 : 0, wear === "dog-collar" ? 7.5 : 11, -6, 7.5], wear === "dog-collar" ? "#d62828" : "#ff9f1c", true, 1);
    a.restore();
  }
  function drawEagle(a, t2, flap, wear, perched = false) {
    const brown = wear === "eagle-gold" ? "#c9962a" : "#6b4423", light = shade(brown, 0.25);
    const wingAng = perched ? 0.25 + Math.max(0, Math.sin(t2 * 2.2)) * Math.max(0, Math.sin(t2 * 9)) * 0.6 : Math.sin(flap) * 0.9;
    const wing = (side) => {
      a.save();
      a.translate(-2, -14);
      a.rotate(-0.25 - wingAng * side * 0.5);
      a.scale(1, perched ? 0.55 : 0.75 + Math.cos(flap) * 0.25 * side);
      poly(a, [0, 0, -14, -14, -30, -18, -40, -14, -34, -10, -38, -6, -30, -4, -32, 0, -22, 2, -10, 4], side > 0 ? brown : shade(brown, -0.25));
      for (let k = 0; k < 4; k++) {
        a.beginPath();
        a.moveTo(-14 - k * 6, -6);
        a.lineTo(-22 - k * 6, -10);
        a.setStroke(light, 1);
        a.stroke();
      }
      a.restore();
    };
    if (perched) {
      poly(a, [-14, -12, -26, -16, -26, -6, -14, -8], "#f4f1e6");
      ell(a, -2, -12, 14, 7.5, brown);
      a.save();
      a.translate(-4, -13);
      a.rotate(0.15 - wingAng * 0.6);
      ell(a, -4, 0, 13, 5.5, shade(brown, -0.2));
      for (let k = 0; k < 3; k++) {
        a.beginPath();
        a.moveTo(-10 + k * 5, -2);
        a.lineTo(-14 + k * 5, 3);
        a.setStroke(light, 1);
        a.stroke();
      }
      a.restore();
      seg(a, 0, -6, 0, 0, 2, "#f2c12e");
      seg(a, 5, -6, 5, 0, 2, "#f2c12e");
      a.save();
      a.translate(12, -17);
      ell(a, 0, 0, 6.5, 6, "#fbfaf4");
      poly(a, [5, -1, 11, 0, 9, 4, 5, 3], "#f2c12e");
      ell(a, 2.5, -1.2, 1.2, 1.2, "#2a1a10", 0, false);
      if (wear === "eagle-band") poly(a, [-6, -3, 5, -5, 5, -2, -6, 0], "#e63946", false);
      a.restore();
      return;
    }
    wing(-1);
    poly(a, [-14, -12, -26, -16, -26, -6, -14, -8], "#f4f1e6");
    ell(a, -2, -12, 14, 7.5, brown);
    if (!perched) {
      seg(a, 0, -6, 2, 2, 2, "#f2c12e");
      seg(a, 5, -6, 8, 2, 2, "#f2c12e");
    }
    a.save();
    a.translate(12, -17);
    ell(a, 0, 0, 6.5, 6, "#fbfaf4");
    poly(a, [5, -1, 11, 0, 9, 4, 5, 3], "#f2c12e");
    ell(a, 2.5, -1.2, 1.2, 1.2, "#2a1a10", 0, false);
    if (wear === "eagle-band") poly(a, [-6, -3, 5, -5, 5, -2, -6, 0], "#e63946", false);
    a.restore();
    wing(1);
  }
  function drawElephant(a, t2, walk2, wear) {
    const grey = "#9ba3ab", dark = "#7a838c";
    const legs = [[-22, 0], [-8, Math.PI], [14, Math.PI / 2], [28, Math.PI * 1.5]];
    for (const [i, [x, ph]] of legs.entries()) {
      if (i % 2 === 0) continue;
      const sw2 = Math.sin(walk2 + ph) * 5, lift = Math.max(0, Math.sin(walk2 + ph)) * 4;
      poly(a, [x - 6, -30, x + 6, -30, x + 6 + sw2, -lift, x - 6 + sw2, -lift], dark);
    }
    a.beginPath();
    a.moveTo(-36, -44);
    a.quadraticCurveTo(-44, -36 + Math.sin(t2 * 4) * 3, -42, -26);
    a.setStroke(OUT, 3.4);
    a.stroke();
    a.beginPath();
    a.moveTo(-36, -44);
    a.quadraticCurveTo(-44, -36 + Math.sin(t2 * 4) * 3, -42, -26);
    a.setStroke(grey, 2);
    a.stroke();
    ell(a, 0, -44, 38, 22, grey);
    for (const [i, [x, ph]] of legs.entries()) {
      if (i % 2 === 1) continue;
      const sw2 = Math.sin(walk2 + ph) * 5, lift = Math.max(0, Math.sin(walk2 + ph)) * 4;
      poly(a, [x - 7, -32, x + 7, -32, x + 7 + sw2, -lift, x - 7 + sw2, -lift], grey);
      ell(a, x + sw2, -lift - 1, 6.5, 2, "#d9d4c7", 0, false);
    }
    {
      const red = wear === "elephant-blanket" ? "#7b2cbf" : "#c9184a";
      poly(a, [-18, -62, 16, -62, 20, -42, -22, -42], red);
      poly(a, [-18, -62, 16, -62, 16.5, -59, -18.5, -59], "#ffd23f", false);
      poly(a, [-21, -45, 19.5, -45, 20, -42, -22, -42], "#ffd23f", false);
      for (let k = 0; k < 6; k++) ell(a, -18 + k * 7, -40, 1.6, 2.4, "#ffd23f", 0, false);
    }
    a.save();
    a.translate(32, -50);
    const sw = Math.sin(t2 * 2.6) * 6;
    a.beginPath();
    a.moveTo(10, 4);
    a.quadraticCurveTo(20, 18, 16 + sw, 42);
    a.setStroke(OUT, 10.4);
    a.stroke();
    a.beginPath();
    a.moveTo(10, 4);
    a.quadraticCurveTo(20, 18, 16 + sw, 42);
    a.setStroke(grey, 8);
    a.stroke();
    ell(a, 16 + sw, 42, 4.5, 3, dark);
    ell(a, 2, 0, 17, 16, grey);
    a.beginPath();
    a.moveTo(9, 10);
    a.quadraticCurveTo(16, 18, 22, 14);
    a.setStroke(OUT, 4.4);
    a.stroke();
    a.beginPath();
    a.moveTo(9, 10);
    a.quadraticCurveTo(16, 18, 22, 14);
    a.setStroke("#f8f4e6", 3);
    a.stroke();
    ell(a, 7, -4, 2, 2.4, "#2a1a10", 0, false);
    const flapE = 1 + Math.sin(t2 * 5) * 0.12;
    a.save();
    a.translate(-6, 0);
    a.scale(flapE, 1);
    ell(a, -4, 2, 10, 14, dark);
    ell(a, -4, 2, 6.5, 10, "#c79a98", 0, false);
    a.restore();
    if (wear === "elephant-headdress") {
      poly(a, [-4, -15, 8, -16, 12, -10, 0, -8], "#ffb703");
      ell(a, 4, -16, 2.4, 2.4, "#e63946", 0, false);
    }
    a.restore();
  }
  function drawBoar(a, t2, charging, cycle = t2 * 14 / (2 * Math.PI), tilt = 0) {
    const bob = charging ? (1 - Math.cos(cycle * 4 * Math.PI)) * 0.86 : 0.45 * Math.sin(t2 * 2.9);
    for (let i = 0; i < BOAR_LEGS.length; i++) {
      const x = BOAR_LEGS[i][0], hoof = charging ? boarHoof(i, cycle, tilt) : { x: x + 0.55, y: 0 };
      seg(a, x, -14 - bob, hoof.x, hoof.y, 3.6, "#2a1a10", false);
    }
    a.save();
    a.translate(0, -bob);
    ell(a, 4, -24, 24, 14, "#5b3a24");
    a.beginPath();
    a.moveTo(-14, -34);
    for (let i = 0; i <= 6; i++) a.lineTo(-14 + i * 6, -38 - i % 2 * 6);
    a.lineTo(22, -32);
    a.closePath();
    a.setFill("#2f1d10");
    a.fill();
    ell(a, 14, -20, 7, 8, "#4a2f1d", 0, false);
    ell(a, -22, -22, 13, 11, "#6b4630", -0.2);
    ell(a, -34, -18, 5, 5, "#c98c7a");
    poly(a, [-30, -14, -38, -24, -28, -18], "#f4ead0");
    ell(a, -24, -26, 2.2, 2.2, "#ff3b30", 0, false);
    poly(a, [-18, -32, -12, -42, -10, -30], "#4a2f1d");
    a.restore();
  }
  function drawBoulder(a, R, roll) {
    const lump = (i) => 0.9 + (Math.sin(i * 127.1 + 311.7) * 43758.5453 % 1 + 1) % 1 * 0.12;
    const outline = (k) => {
      a.beginPath();
      for (let i = 0; i < 16; i++) {
        const t2 = roll + i / 16 * Math.PI * 2, r = R * lump(i) * k;
        if (i === 0) a.moveTo(Math.cos(t2) * r, Math.sin(t2) * r);
        else a.lineTo(Math.cos(t2) * r, Math.sin(t2) * r);
      }
      a.closePath();
    };
    outline(1);
    a.setFill("#7d7668");
    a.fill();
    a.setStroke(OUT, 3);
    a.stroke();
    ell(a, R * 0.18, R * 0.2, R * 0.78, R * 0.74, "rgba(40,34,28,0.28)", 0.5, false);
    ell(a, -R * 0.3, -R * 0.34, R * 0.42, R * 0.32, "rgba(255,250,235,0.22)", -0.5, false);
    a.save();
    a.rotate(roll);
    a.beginPath();
    a.moveTo(-R * 0.5, -R * 0.15);
    a.lineTo(-R * 0.15, R * 0.05);
    a.lineTo(R * 0.05, -R * 0.3);
    a.lineTo(R * 0.3, -R * 0.38);
    a.moveTo(-R * 0.15, R * 0.05);
    a.lineTo(-R * 0.05, R * 0.38);
    a.moveTo(R * 0.35, R * 0.2);
    a.lineTo(R * 0.55, R * 0.05);
    a.setStroke("rgba(35,28,22,0.7)", 2.4);
    a.stroke();
    ell(a, R * 0.15, -R * 0.68, R * 0.3, R * 0.11, "#6f9440", 0.35, true, 1.2);
    ell(a, -R * 0.62, R * 0.3, R * 0.16, R * 0.08, "#6f9440", -0.9, true, 1);
    ell(a, R * 0.42, R * 0.52, R * 0.09, R * 0.07, "rgba(40,34,28,0.45)", 0, false);
    ell(a, -R * 0.35, -R * 0.55, R * 0.07, R * 0.05, "rgba(40,34,28,0.45)", 0, false);
    a.restore();
  }
  function drawCoinArt(a, t2, phase) {
    const spin = Math.cos(t2 * 5 + phase);
    const k = Math.max(0.12, Math.abs(spin));
    const front = spin > 0;
    ell(a, (1 - k) * 2.2 * (front ? 1 : -1), 0, 11 * k + 0.8, 11, "#a86c00", 0, true, 1.1);
    a.save();
    a.scale(k, 1);
    ell(a, 0, 0, 11, 11, front ? "#ffd23f" : "#f2b705", 0, true, 1.3);
    ell(a, 0, 0, 8, 8, front ? "#ffe680" : "#f7c531", 0, false);
    a.beginPath();
    a.ellipse(0, 0, 8, 8, 0);
    a.setStroke("#d99a00", 1.1);
    a.stroke();
    poly(a, [0, -5.2, 1.4, -1.4, 5.2, 0, 1.4, 1.4, 0, 5.2, -1.4, 1.4, -5.2, 0, -1.4, -1.4], front ? "#f2a900" : "#d99a00", false);
    if (front) ell(a, -4, -4.5, 3.2, 1.6, "rgba(255,255,255,0.8)", -0.7, false);
    a.restore();
    const glint = (Math.sin(t2 * 2.3 + phase * 7) + 1) / 2;
    if (glint > 0.96) {
      const g = (glint - 0.96) / 0.04;
      poly(a, [6, -10 - g * 3, 7, -7, 10 + g * 3, -6, 7, -5, 6, -2 + g * 3, 5, -5, 2 - g * 3, -6, 5, -7], "rgba(255,255,255,0.95)", false);
    }
  }

  // assets/scripts/rollingStone.ts
  var STONE_RADIUS = 54;
  function stoneInView(x, riderX, zoom) {
    return riderX + (x + STONE_RADIUS + 3 - riderX) * zoom >= -2;
  }
  function drawChasingStone(p, x, y, roll) {
    p.save();
    p.translate(x, y);
    if (p.has("chaser-granite")) {
      p.save();
      p.rotate(roll);
      p.part("chaser-granite");
      p.restore();
      if (p.has("boulder-shade")) p.part("boulder-shade");
    } else drawBoulder(p.vec, STONE_RADIUS, roll);
    p.restore();
  }
  function resetStone(view2, sim, riderX) {
    view2.boulderVisX = riderX - sim.chaser.distance;
    view2.boulderRoll = 0;
    view2.stoneWorldX = sim.x - sim.chaser.distance;
    view2.stoneDustDistance = 0;
  }
  function advanceStone(view2, sim, dt, riderX) {
    const target = riderX - sim.chaser.distance;
    const change = (target - view2.boulderVisX) * -Math.expm1(-7 * dt);
    view2.boulderVisX += Math.max(-Math.max(0, sim.speedNow) * dt * 0.9, change);
    const x = sim.x - riderX + view2.boulderVisX;
    const traveled = Math.max(0, x - view2.stoneWorldX);
    view2.stoneWorldX = x;
    if (!traveled) return false;
    const arc = traveled * Math.hypot(1, sim.groundSlope(x));
    view2.boulderRoll += arc / STONE_RADIUS;
    view2.stoneDustDistance += arc;
    if (view2.stoneDustDistance < 28) return false;
    view2.stoneDustDistance %= 28;
    return !sim.isGapAt(x);
  }
  function stoneContact(sim, x) {
    const slope = sim.groundSlope(x), angle = Math.atan(slope);
    let centerY = sim.groundY(x) - STONE_RADIUS * Math.hypot(1, slope);
    const contactX = x - STONE_RADIUS * Math.sin(angle);
    const lip = sim.map.gaps.find((g) => x > g && x < g + GAP_WIDTH_PX);
    if (lip !== void 0) {
      const u = (x - lip) / GAP_WIDTH_PX;
      centerY -= 4 * u * (1 - u) * 23;
    }
    return { centerY, x: contactX, y: sim.groundY(contactX), angle, grounded: lip === void 0 && !sim.isGapAt(contactX) };
  }

  // assets/scripts/scenery.ts
  function noise(slot) {
    const n = Math.sin(slot * 127.1 + 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  var winds = Array.from({ length: 12 }, (_, i) => ({
    lane: i % 2 === 0 ? 0.07 + noise(i + 12) * 0.15 : 0.88 + noise(i + 12) * 0.1,
    phase: noise(i + 82),
    rate: 1.6 + noise(i + 23) * 1.12,
    size: 0.7 + noise(i) * 0.52
  }));
  function drawTrailWind(a, width, height, scroll, speed, boostT) {
    const steady = Math.max(0, Math.min(1, (speed - 560) / 300));
    const burst = Math.min(1, Math.max(0, boostT / 0.9));
    const amount = Math.max(steady, burst);
    if (amount <= 0) return;
    const period = width + 160;
    a.setFill(`rgba(242,241,219,${(0.04 + steady * 0.08 + burst * 0.09).toFixed(3)})`);
    a.beginPath();
    for (let i = 0; i < winds.length; i++) {
      const stroke2 = winds[i], appear = Math.min(1, (3 + steady * 5 + burst * 4 - i) * amount);
      if (appear <= 0) break;
      const travel = scroll * stroke2.rate + stroke2.phase * period;
      const x = width + 60 - (travel % period + period) % period, y = height * stroke2.lane;
      const len = (15 + steady * 24 + burst * 23) * stroke2.size * appear;
      a.moveTo(x, y);
      a.lineTo(x + len, y + 0.11 * len);
      a.lineTo(x + len * 0.79, y + 0.087 * len + 1.2 * appear);
      a.closePath();
    }
    a.fill();
  }
  function drawTrailFireflies(a, left, right, scroll, cameraY, groundY, isGap, time, night, still) {
    if (night < 0.03) return;
    const spacing = 184;
    for (let cell = Math.floor((left - 70) / spacing); cell <= Math.floor((right + 70) / spacing); cell++) {
      const base = cell * spacing + noise(cell + 47) * 86;
      const zone = zoneAt((base - START_X) / PX_PER_METER).zone.id;
      const wet = zone === "river" || zone === "terraces";
      if (noise(cell + 87) > (wet ? 0.86 : 0.5)) continue;
      const phase = noise(cell + 23) * Math.PI * 2;
      for (let j = 0; j < (wet ? 3 : 2); j++) {
        const seed = cell * 7 + j, drift = still ? 0 : time;
        const wx = base + noise(seed + 17) * 46 + Math.sin(drift * 0.67 + phase + j) * 9;
        if (wx < left || wx > right || isGap(wx)) continue;
        const x = wx - scroll, y = groundY(wx) - cameraY - 15 - noise(seed + 11) * 61 + Math.sin(drift * 0.94 + phase + j * 2) * 4;
        const pulse = 0.5 + 0.5 * Math.sin(drift * (1.21 + 0.24 * noise(seed)) + phase + j * 1.83);
        const glow = night * (0.12 + 0.68 * pulse * pulse);
        a.setFill(`rgba(224,214,107,${(glow * 0.15).toFixed(3)})`);
        a.beginPath();
        a.ellipse(x, y, 4, 3.7, 0);
        a.fill();
        a.setFill(`rgba(233,229,144,${glow.toFixed(3)})`);
        a.beginPath();
        a.ellipse(x, y, 1.4, 1.2, 0);
        a.fill();
      }
    }
  }
  function drawCliffWarning(p, x, roadY) {
    p.save();
    p.translate(x, roadY - 3);
    if (p.has("prop-cliff-warning")) p.part("prop-cliff-warning");
    else {
      const a = p.vec;
      a.setStroke("#796644", 3);
      a.beginPath();
      a.moveTo(0, 0);
      a.lineTo(-1, -35);
      a.stroke();
      a.setFill("#f1c56a");
      a.setStroke("#554b35", 1.5);
      a.beginPath();
      a.moveTo(-2, -45);
      a.lineTo(12, -23);
      a.lineTo(-13, -21);
      a.closePath();
      a.fill();
      a.stroke();
      a.setStroke("#423d2f", 2.4);
      a.beginPath();
      a.moveTo(-2, -37);
      a.lineTo(-1, -31);
      a.stroke();
      a.setFill("#423d2f");
      a.beginPath();
      a.ellipse(-1, -27.7, 1.2, 1.2, 0);
      a.fill();
    }
    p.restore();
  }
  function bankFootprint(gaps, center, half) {
    let left = center - half, right = center + half;
    for (const lip of gaps) {
      const bank = lip + GAP_WIDTH_PX;
      if (bank <= left || lip >= right) continue;
      if (left < lip) right = lip;
      else left = Math.max(left, bank);
      if (left >= right) return { x: center, half: 0 };
    }
    return { x: (left + right) * 0.5, half: (right - left) * 0.5 };
  }
  function drawContactShade(p, x, y, grade, width, height, opacity) {
    var _a3;
    if (opacity < 0.015 || width < 1) return;
    p.save();
    p.translate(x, y);
    p.rotate(grade);
    p.scale(width / Math.cos(grade) / 32, height / 5);
    (_a3 = p.fade) == null ? void 0 : _a3.call(p, opacity);
    if (p.has("fx-contact")) p.part("fx-contact");
    else {
      const a = p.vec;
      a.setFill("rgba(47,40,30,.45)");
      a.beginPath();
      a.ellipse(0, 0, 29, 4, 0);
      a.fill();
    }
    p.restore();
  }
  function drawWaysideShade(p, s, wx, scroll, cameraY, half, depth, opacity) {
    const support = bankFootprint(s.map.gaps, wx, half);
    if (support.half < 1) return;
    const x = support.x;
    drawContactShade(p, x - scroll, s.groundY(x) - cameraY + 1.2, Math.atan(s.groundSlope(x)), support.half, depth, opacity * support.half / half);
  }
  function waysideFoot(gaps, x, halfWidth) {
    for (const lip of gaps) {
      const left = lip - halfWidth, right = lip + GAP_WIDTH_PX + halfWidth;
      if (x > left && x < right) return x - left <= right - x ? left : right;
    }
    return x;
  }
  function drawZoneGate(p, x, y, leftFoot, rightFoot) {
    if (!p.has("prop-zone-crosspiece") && p.has("prop-zone-sign")) {
      p.save();
      p.translate(x, y);
      p.part("prop-zone-sign");
      p.restore();
      return;
    }
    const a = p.vec, top = y - 85;
    function post(cx, floor) {
      a.beginPath();
      a.moveTo(cx - 2.6, top);
      a.lineTo(cx + 2.7, top);
      a.lineTo(cx + 2.4, floor + 0.6);
      a.quadraticCurveTo(cx, floor + 1.3, cx - 3, floor - 0.25);
      a.closePath();
      a.setFill("#906d45");
      a.fill();
      a.setStroke("#4e4936", 1.25);
      a.stroke();
      line(a, "#c3a16b", 0.95, [[cx - 1.3, top + 9], [cx - 1.55, floor - 2]]);
      line(a, "#6e6243", 0.8, [[cx - 2.7, floor - 15], [cx + 2.25, floor - 15.7]]);
    }
    post(x - 36, leftFoot);
    post(x + 36, rightFoot);
    if (p.has("prop-zone-crosspiece")) {
      p.save();
      p.translate(x, y);
      p.part("prop-zone-crosspiece");
      p.restore();
    } else {
      a.beginPath();
      a.moveTo(x - 44, y - 89);
      a.lineTo(x + 44, y - 89);
      a.lineTo(x + 44, y - 64);
      a.lineTo(x - 44, y - 64);
      a.closePath();
      a.setFill("#dbb27e");
      a.fill();
      a.setStroke("#694e36", 1.5);
      a.stroke();
    }
  }
  function drawRecordPennant(a, footX, footY, x, ground, time) {
    const top = ground - 91, bow = (x - footX) * 0.08;
    function mast(dx, color, width) {
      a.beginPath();
      a.moveTo(footX + dx, footY + 0.5);
      a.quadraticCurveTo((footX + x) * 0.5 + bow + dx, (footY + top) * 0.5, x + dx, top - 3);
      a.setStroke(color, width);
      a.stroke();
    }
    mast(0, "#564b35", 4.6);
    mast(-0.5, "#bb9f65", 2);
    const lift = Math.sin(time * 4.2) * 2.1, tip = Math.sin(time * 4.2 - 0.78) * 3;
    a.beginPath();
    a.moveTo(x + 1, top + 2);
    a.quadraticCurveTo(x + 17, top + 1, x + 30, top + 3 + lift * 0.42);
    a.quadraticCurveTo(x + 39, top + 5 + lift, x + 53, top + 2 + tip);
    a.lineTo(x + 45, top + 13 + tip * 0.72);
    a.lineTo(x + 51, top + 22 + tip);
    a.quadraticCurveTo(x + 35, top + 25 + lift, x + 24, top + 22);
    a.quadraticCurveTo(x + 10, top + 20, x + 1, top + 23);
    a.closePath();
    a.setFill("#edc478");
    a.fill();
    a.setStroke("#7c5d39", 1.2);
    a.stroke();
    line(a, "#ac733f", 1.3, [[x + 38, top + 6 + lift], [x + 36, top + 12 + lift], [x + 38, top + 19 + lift]]);
    line(a, "#f8e1a4", 1, [[x + 3, top + 4], [x + 16, top + 3.6], [x + 28, top + 5 + lift * 0.3]]);
    for (const offset of [3.5, 21]) line(a, "#dfd1a7", 1.1, [[x - 2, top + offset], [x + 2.1, top + offset - 1]]);
  }
  function vistaLayout(scroll, height) {
    const h = height + 72, w = 3 * h;
    return { h, w, offset: scroll * 0.047 + w * 0.18 };
  }
  var valleySites = {
    "vista-jungle": { part: "forest-fig", x: 493, y: 250, size: 1.3, opacity: 0.88 },
    "vista-bamboo": { part: "bamboo-walk", x: 716, y: 262, size: 1.3, opacity: 0.86 },
    "vista-terraces": { part: "field-granary", x: 333, y: 226, size: 0.91, opacity: 0.89 },
    "vista-river": { part: "river-skiff", x: 735, y: 252, size: 1.08, opacity: 0.85 }
  };
  function visitValleyTiles(scroll, width, height, has, paint, overlay) {
    const current2 = zoneAt((scroll + width / 2 - START_X) / PX_PER_METER);
    const part = "vista-" + current2.zone.id;
    if (!has(part)) return false;
    const { h, w, offset } = vistaLayout(scroll, height);
    const first = Math.floor((offset - 30) / w);
    let next = "", blend = 0;
    if (current2.t > 0.88) {
      next = "vista-" + zoneAt(current2.startM + current2.zone.lengthM + 1).zone.id;
      const t2 = (current2.t - 0.88) / 0.12;
      if (has(next)) blend = t2 * t2 * (3 - 2 * t2);
    }
    for (let i = first; i * w - offset < width + 30; i++) {
      const mirror = Math.abs(i % 2) === 1, bleed = 0.95;
      const x = i * w - offset + (mirror ? w + bleed : -bleed);
      const sx = (mirror ? -1 : 1) * (w + 2 * bleed) / 1728;
      paint(part, x, -56, sx, h / 576, 1, 1 - blend);
      if (blend > 0) paint(next, x, -56, sx, h / 576, blend, blend);
      if (overlay) {
        overlay(part, x, -56, sx, h / 576, 1, 1 - blend);
        if (blend > 0) overlay(next, x, -56, sx, h / 576, blend, blend);
      }
    }
    return true;
  }
  function visitValleySite(site, x, y, sx, sy, opacity, width, stamp2) {
    const center = valleySiteCenter(site, x, sx, width), half = Math.abs(sx) * 120 * site.size;
    if (center + half < -2 || center - half > width + 2) return;
    stamp2(site.part, center, y + sy * (576 / 307) * site.y, sx * site.size, sy * site.size, opacity);
  }
  function valleySiteCenter(site, x, sx, width) {
    const bank = x + sx * (1728 / 920) * site.x;
    return bank + Math.max(-0.6, Math.min(0.6, (bank - width * 0.5) / width)) * 74;
  }
  function paintValleyPanorama(scroll, width, height, has, stamp2, water) {
    return visitValleyTiles(scroll, width, height, has, (name, x, y, sx, sy, opacity) => {
      stamp2(name, x, y, sx, sy, opacity);
      const site = valleySites[name];
      if (site && has(site.part)) {
        visitValleySite(site, x, y, sx, sy, site.opacity * opacity, width, stamp2);
      }
    }, water && ((name, x, y, sx, sy, _opacity, cover) => {
      if (cover > 0.015 && (name === "vista-river" || name === "vista-terraces"))
        water(name, x, y, sx, sy, cover);
    }));
  }
  var valleyWindows = {
    "vista-temple": [[661, 176, 1.4], [698, 175, 1.25], [779, 176, 2]],
    "vista-river": [[235, 153, 0.9], [245, 151, 1], [261, 153, 0.85]],
    "vista-terraces": [[146, 162, 1]]
  };
  function valleyLamp(a, x, y, r, light) {
    if (light < 0.03) return;
    a.setFill("rgba(255,178,78," + (0.14 * light).toFixed(3) + ")");
    a.beginPath();
    a.ellipse(x, y, r * 2.5, r * 2.2, 0);
    a.fill();
    a.setFill("rgba(255,212,135," + (0.85 * light).toFixed(3) + ")");
    a.beginPath();
    a.ellipse(x, y, r * 0.77, r, 0);
    a.fill();
  }
  function drawValleyDetails(a, scroll, width, height, has, night, time, reducedMotion) {
    if (night < 0.1 && reducedMotion) return;
    const lamp = Math.max(0, (night - 0.1) / 0.9);
    visitValleyTiles(scroll, width, height, has, (name, x, y, sx, sy, _opacity, cover) => {
      if (cover < 0.015) return;
      if (lamp > 0) {
        if (name === "vista-river" || name === "vista-terraces")
          drawMoonOnWater(a, name, x, y, sx, sy, width, lamp * cover, reducedMotion ? 0 : time);
        for (const [cx, cy, r] of valleyWindows[name] || []) {
          const px = x + sx * 1728 / 920 * cx;
          if (px < -9 || px > width + 9) continue;
          valleyLamp(a, px, y + sy * 576 / 307 * cy, r * sy * 576 / 307, lamp * cover);
        }
      }
      const site = valleySites[name];
      if (!site || !has(site.part) || site.part !== "forest-fig" && site.part !== "field-granary") return;
      if (site.part === "forest-fig" && reducedMotion || site.part === "field-granary" && lamp === 0) return;
      visitValleySite(site, x, y, sx, sy, cover, width, (part, cx, cy, scaleX, scaleY, alpha) => {
        a.save();
        a.translate(cx, cy);
        a.scale(scaleX, scaleY);
        if (part === "field-granary") {
          valleyLamp(a, -43, -49, 1.5, lamp * alpha);
        } else {
          a.setStroke("rgba(225,237,221," + (0.59 * alpha * (1 - night * 0.75)).toFixed(3) + ")", 0.7);
          a.beginPath();
          for (let j = 0; j < 8; j++) {
            const phase = (time * (0.75 + j % 3 * 0.08) + j * 0.357) % 1;
            const low = j >= 5, start = low ? -54 : -63, drop = low ? 21 : 31;
            const px = (low ? 32 + (j - 5) * 2 : 3 + j * 2.05) + phase * (low ? 4.5 : 6.8);
            const py = start + phase * drop, h = Math.sin(Math.PI * phase) * 4;
            a.moveTo(px, py);
            a.quadraticCurveTo(px + 0.48, py + h * 0.47, px + 0.6, py + h);
          }
          a.stroke();
        }
        a.restore();
      });
    });
  }
  var cascades = [[315, 248, 13, 9], [381, 243, 53, 12], [503, 215, 71, 8], [746, 258, 22, 6]];
  var riverRipples = [[400, 262, 28], [552, 226, 23], [631, 244, 26], [726, 274, 33], [626, 290, 38]];
  var paddyRipples = [[91, 281, 16], [185, 270, 12], [317, 257, 14], [453, 233, 8], [650, 271, 12], [709, 260, 10], [825, 291, 16]];
  function drawMoonOnWater(a, part, x, y, sx, sy, width, light, time) {
    const river = part === "vista-river", water = river ? riverRipples : paddyRipples;
    const scaleX = sx * 1728 / 920, scaleY = sy * 576 / 307;
    for (const [cx, cy, length] of water) {
      const px = x + cx * scaleX, distance = Math.abs(px - width * 0.23) / (width * 0.48);
      if (distance >= 1 || px < -12) continue;
      const strength = light * (1 - distance) * (1 - distance);
      const wave = 0.72 + 0.28 * Math.sin(time * (river ? 1.52 : 1.08) + cx * 0.37);
      const half = length * Math.abs(scaleX) * wave * (river ? 0.49 : 0.57);
      const py = y + cy * scaleY;
      a.setFill("rgba(197,213,210," + (0.65 * strength).toFixed(3) + ")");
      a.beginPath();
      a.moveTo(px - half, py);
      a.quadraticCurveTo(px - half * 0.17, py - scaleY * 0.63, px + half, py + scaleY * 0.1);
      a.quadraticCurveTo(px + half * 0.16, py + scaleY * 0.7, px - half, py);
      a.fill();
      a.beginPath();
      a.moveTo(px - half * 0.4, py + scaleY * 2.7);
      a.quadraticCurveTo(px + half * 0.2, py + scaleY * 2.95, px + half * 0.48, py + scaleY * 2.48);
      a.quadraticCurveTo(px, py + scaleY * 3.67, px - half * 0.4, py + scaleY * 2.7);
      a.fill();
    }
  }
  function drawValleyWater(a, part, x, y, sx, sy, opacity, time, width) {
    const river = part === "vista-river", scaleX = sx * 1728 / 920, scaleY = sy * 576 / 307;
    const visible = (left, right) => {
      const x0 = x + left * scaleX, x1 = x + right * scaleX;
      return Math.max(x0, x1) >= -4 && Math.min(x0, x1) <= width + 4;
    };
    a.save();
    a.translate(x, y);
    a.scale(scaleX, scaleY);
    if (river) {
      a.beginPath();
      a.setStroke("rgba(243,249,230," + (0.62 * opacity).toFixed(3) + ")", 0.76);
      for (const [left, top, span, drop] of cascades) {
        if (!visible(left - 2, left + span + 4)) continue;
        for (let j = 0; j < 5; j++) {
          const cx = left + (j + 0.35) * span / 5, phase = (time * 0.83 + left * 0.037 + j * 0.36) % 1;
          const pulse = Math.sin(Math.PI * phase), cy = top + phase * (drop - 2);
          const lean = phase * 2.4, h = pulse * pulse * (1.5 + drop * 0.23);
          a.moveTo(cx + lean, cy);
          a.quadraticCurveTo(cx + lean + 1.2, cy + h * 0.45, cx + lean + 1.45, cy + h);
        }
      }
      a.stroke();
    }
    const eddies = river ? riverRipples : paddyRipples;
    a.beginPath();
    a.setStroke(river ? "rgba(239,244,218," + (0.49 * opacity).toFixed(3) + ")" : "rgba(244,232,185," + (0.57 * opacity).toFixed(3) + ")", river ? 0.76 : 0.67);
    for (const [cx, cy, span] of eddies) {
      if (!visible(cx - span, cx + span)) continue;
      const phase = (time * (river ? 0.42 : 0.26) + cx * 0.071) % 1;
      const radius = span * (0.17 + 0.65 * phase), softness = Math.sin(Math.PI * phase);
      const wx = cx + (river ? phase * 5 : 0), wy = cy + phase * 1.45;
      const chord = radius * softness;
      a.moveTo(wx - chord, wy);
      a.quadraticCurveTo(wx - 0.08 * chord, wy + 1.25 * softness, wx + chord * 0.87, wy + 0.23);
      const echo = chord * Math.max(0, softness - 0.22) * 0.56;
      if (echo > 0.1) {
        a.moveTo(wx - echo, wy + 1.55);
        a.quadraticCurveTo(wx, wy + 1.55 + 0.43 * softness, wx + echo * 0.9, wy + 1.55);
      }
    }
    a.stroke();
    a.restore();
  }
  function lightValley(p, width, height, dusk, night, time) {
    const wash = (color) => {
      p.setFill(color);
      p.beginPath();
      p.moveTo(-30, -30);
      p.lineTo(width + 30, -30);
      p.lineTo(width + 30, height + 30);
      p.lineTo(-30, height + 30);
      p.closePath();
      p.fill();
    };
    if (dusk > 0) wash(`rgba(245,146,91,${0.3 * dusk})`);
    if (night <= 0) return;
    wash(`rgba(16,30,66,${0.78 * night})`);
    for (let i = 0; i < 26; i++) {
      const x2 = noise(i + 83) * width, y2 = 6 + noise(i + 5) * height * 0.14;
      const twinkle = 0.46 + 0.25 * Math.sin(time * 1.4 + i);
      p.setFill(`rgba(245,244,221,${night * twinkle})`);
      p.beginPath();
      p.ellipse(x2, y2, 1, 1, 0);
      p.fill();
    }
    const x = width * 0.23, y = height * 0.103;
    p.setFill(`rgba(248,239,201,${night * 0.9})`);
    p.beginPath();
    p.moveTo(x + 5, y - 11);
    p.quadraticCurveTo(x - 5, y - 1, x + 8, y + 9);
    p.quadraticCurveTo(x - 4, y + 15, x - 9, y + 4);
    p.quadraticCurveTo(x - 13, y - 7, x + 5, y - 11);
    p.closePath();
    p.fill();
  }
  function paintEgret(p, x, y, size, flight, wing, opacity) {
    p.save();
    p.translate(x, y);
    p.scale(-size, size);
    const ink = (color) => "rgba(" + color + "," + opacity + ")";
    const legX = -2.5 - flight * 10, legY = 7.4 - flight * 5.8;
    p.setStroke(ink("100,105,87"), 0.72);
    p.beginPath();
    p.moveTo(-1.5, 1);
    p.lineTo(legX + 1.3, legY * 0.55);
    p.lineTo(legX, legY);
    p.moveTo(-0.2, 1.2);
    p.lineTo(legX + 3.5, legY * 0.52);
    p.lineTo(legX + 2, legY + 0.7);
    p.stroke();
    const tip = -1.65 - flight * (1.6 + wing * 12.1);
    if (flight > 0.025) {
      p.setFill(ink("143,163,157"));
      p.beginPath();
      p.moveTo(0.2, -0.5);
      p.quadraticCurveTo(1.8, tip * 0.58 - 1.2, -0.5, tip * 0.76 - 0.8);
      p.quadraticCurveTo(-3.6, tip * 0.92 - 1.5, -6.3, tip * 0.86 - 1.3);
      p.quadraticCurveTo(-3.4, tip * 0.53 + 0.5, -2.8, tip * 0.42 + 1.7);
      p.quadraticCurveTo(-2.3, 0.7, 0.2, -0.5);
      p.closePath();
      p.fill();
    }
    const headY = -7.9 + 4.6 * flight, headX = 4.6 + 2.3 * flight;
    p.setFill(ink("234,232,211"));
    p.beginPath();
    p.moveTo(-7.4, 1.1);
    p.quadraticCurveTo(-4.5, -1.7, -0.9, -2);
    p.quadraticCurveTo(2.7, -2.1, 3.4, headY + 4);
    p.quadraticCurveTo(4.9, headY + 1.8, headX - 0.8, headY + 0.7);
    p.quadraticCurveTo(headX - 0.4, headY - 1.5, headX + 1.6, headY - 0.9);
    p.lineTo(headX + 2.5, headY + 0.2);
    p.lineTo(headX + 0.7, headY + 1.1);
    p.quadraticCurveTo(headX + 1.4, headY + 3.4, 4, headY + 4.7);
    p.quadraticCurveTo(4.3, 2.4, -0.6, 2.6);
    p.quadraticCurveTo(-4.1, 2.6, -7.4, 1.1);
    p.closePath();
    p.fill();
    p.setFill(ink("130,116,76"));
    p.beginPath();
    p.moveTo(headX + 1.8, headY - 0.4);
    p.lineTo(headX + 7.1, headY + 0.2);
    p.lineTo(headX + 1.8, headY + 0.6);
    p.closePath();
    p.fill();
    p.setFill(ink("211,218,205"));
    p.beginPath();
    p.moveTo(1.2, -0.7);
    p.quadraticCurveTo(-1.4, tip * 0.43 - 1.5, -4.4, tip * 0.86);
    const end = -7.8 - flight * (3.6 + 1.4 * wing);
    p.quadraticCurveTo(-7, tip - 1.4, end, tip - 0.65);
    p.lineTo(end + 2.8, tip + 0.7);
    p.lineTo(end + 1.7, tip + 0.95);
    p.quadraticCurveTo(-6, tip + 2.8, -4.1, tip + 3);
    p.quadraticCurveTo(-1.2, 1.7, 1.2, -0.7);
    p.closePath();
    p.fill();
    p.restore();
  }
  function swiftOutline(p, x, y, size, wing, bank) {
    const tip = -2.8 + 4.8 * wing;
    const far = tip * 0.8 - 1 - bank * 1.7, near = tip + 2.1 + bank * 2.5;
    p.moveTo(x - 5.9 * size, y + 0.4 * size);
    p.quadraticCurveTo(x - 4.5 * size, y - 1.2 * size, x - 2.3 * size, y - 0.9 * size);
    p.quadraticCurveTo(x - 0.3 * size, y + far * 0.55 * size, x + 4.4 * size, y + far * size);
    p.quadraticCurveTo(x + 2.3 * size, y + (far * 0.45 + 0.5) * size, x + 1.1 * size, y - 0.4 * size);
    p.lineTo(x + 6.7 * size, y - 1.05 * size);
    p.lineTo(x + 4.8 * size, y + 0.5 * size);
    p.lineTo(x + 6.6 * size, y + 1.7 * size);
    p.lineTo(x + 0.6 * size, y + 1.2 * size);
    p.quadraticCurveTo(x + 1.6 * size, y + (near * 0.6 + 1.1) * size, x + 3.6 * size, y + (near + 1.2) * size);
    p.quadraticCurveTo(x - 0.6 * size, y + (near * 0.72 + 1.6) * size, x - 2.9 * size, y + 0.8 * size);
    p.quadraticCurveTo(x - 4.4 * size, y + 1.2 * size, x - 5.9 * size, y + 0.4 * size);
    p.closePath();
  }
  function drawValleyBirds(p, scroll, width, height, time, night, reducedMotion, paintedValley = true) {
    const region = zoneAt((scroll + width / 2 - START_X) / PX_PER_METER);
    const wetland = paintedValley && (region.zone.id === "terraces" || region.zone.id === "river");
    let highFlock = wetland ? 0 : 1;
    if (paintedValley && region.t > 0.88) {
      const next = zoneAt(region.startM + region.zone.lengthM + 1).zone.id;
      const target = next === "terraces" || next === "river" ? 0 : 1;
      const u = (region.t - 0.88) / 0.12;
      highFlock += (target - highFlock) * u * u * (3 - 2 * u);
    }
    const flocks = highFlock < 0.01 ? 1 : 2;
    const daylight = Math.max(0, 1 - night / 0.68);
    if (daylight > 0.02) {
      for (let f = 0; f < flocks; f++) {
        const opacity = f ? highFlock : 1;
        if (opacity < 0.02) continue;
        const period = 14 + f * 5;
        const t2 = reducedMotion ? scroll * 65e-5 : time;
        const phase = ((t2 + f * 7) % period + period) % period / period;
        const bx = width + 80 - phase * (width + 260);
        const by = 68 + f * 48 + Math.sin(t2 * 0.38 + f) * 8;
        p.setFill("rgba(62,78,73," + (0.68 * daylight * opacity).toFixed(3) + ")");
        p.beginPath();
        for (let k = 0; k < (f ? 3 : 5); k++) {
          const offset2 = k * 23 + 8 * Math.sin(k * 3.5 + f);
          const x = bx + offset2, y = by + Math.abs(k - 1.7) * 7.4 + 3.1 * Math.sin(t2 * 0.62 + k * 1.9);
          if (x < -12 || x > width + 12) continue;
          const beat = t2 * (7.6 + 0.31 * k) + k * 1.8;
          const burst = Math.max(0, Math.sin(t2 * 1.6 + k * 1.1));
          const wing = reducedMotion ? -0.19 : -0.2 + 0.87 * Math.sin(beat) * burst;
          const bank = 0.39 * Math.sin(t2 * 0.73 + k * 1.7);
          swiftOutline(p, x, y, 0.78 + 0.13 * (k % 3), wing, bank);
        }
        p.fill();
      }
    }
    if (!wetland || night >= 0.57 || reducedMotion) return;
    const veil = Math.max(0, 1 - night / 0.57) * Math.min(1, region.t / 0.035, (1 - region.t) / 0.1);
    if (veil <= 0.03) return;
    const { h, w, offset } = vistaLayout(scroll, height);
    const terraces = region.zone.id === "terraces";
    const first = Math.floor((offset - 35) / w), last2 = Math.floor((offset + width + 35) / w);
    for (let i = first; i <= last2; i++) {
      const flipped = Math.abs(i % 2) === 1;
      const u = terraces ? 0.245 : 0.658;
      const shore = i * w - offset + (flipped ? 1 - u : u) * w;
      if (shore < -25 || shore > width + 35) continue;
      const bank = -56 + (terraces ? 0.683 : 0.696) * h;
      for (let k = 0; k < 2; k++) {
        const start = shore + k * 24, drive = Math.max(0, width * 0.8 - start - k * 14);
        const flight = Math.min(1, drive / 44), climb = (1 - Math.exp(-drive / 174)) * (110 - k * 16);
        const wing = Math.sin(time * (k ? 6.75 : 7.15) + i * 1.6 + k * 2.4);
        const x = start - drive * (0.43 + 0.04 * k), size = k ? 0.88 : 1.08;
        if (x < -24 || x > width + 24) continue;
        const y = bank - k * 7 - 7.4 * size - climb + flight * wing * 1.15;
        paintEgret(p, x, y, size, flight, wing, veil * (k ? 0.81 : 0.92));
      }
    }
  }
  var wayside = {
    jungle: ["bg-tree-a", "bg-banyan", "bg-bush", "bg-palm", "bg-tree-b"],
    bamboo: ["bg-bamboo", "bg-tree-b", "bg-bush", "bg-bamboo"],
    terraces: ["bg-rice", "bg-bush", "bg-rice", "bg-reeds", "bg-tree-b"],
    temple: ["bg-bush", "bg-tree-b", "bg-banyan", "bg-bush"],
    river: ["bg-reeds", "bg-bush", "bg-palm", "bg-reeds"]
  };
  function waysidePlant(zone, slot, mapSeed) {
    slot += mapSeed % 251;
    if (slot % 29 === 8) {
      const near = {
        jungle: "bg-banyan",
        bamboo: "bg-bamboo",
        terraces: "bg-hut",
        temple: "bg-ruin-wall",
        river: "bg-reeds"
      };
      return near[zone];
    }
    if (zone === "temple" && slot % 17 === 3 + Math.floor(noise(Math.floor(slot / 17) + 31) * 7)) return "bg-ruin-pillar";
    const canopy = 0.5 + 0.5 * Math.cos(slot * 0.32 + 1.2 * Math.sin(slot * 0.075));
    if (noise(slot + 11) < 0.27 + 0.53 * canopy) return null;
    const plants = wayside[zone];
    const name = plants[Math.floor(noise(slot + 3) * plants.length)];
    if (zone === "jungle" && name === "bg-palm" && slot % 3 !== 0) return "bg-tree-a";
    return name;
  }
  var shadeByMaterial = {
    "ob-vine": 0.15,
    "ob-log": 0.39,
    "ob-block": 0.27,
    "ob-rock-big": 0.65
  };
  function obstacleNightShade(part) {
    var _a3;
    return (_a3 = shadeByMaterial[part]) != null ? _a3 : 1;
  }
  var foundation = { "bg-hut": 28, "bg-ruin-wall": 36, "bg-ruin-pillar": 17 };
  function waysideBase(s, name, x, scale) {
    var _a3;
    const half = ((_a3 = foundation[name]) != null ? _a3 : 0) * scale;
    if (!half) return s.groundY(x) + 10;
    if (s.isGapAt(x - half) || s.isGapAt(x + half)) return null;
    return Math.max(s.groundY(x - half), s.groundY(x + half)) + 4;
  }
  function waysideSway(name, slot, time, reducedMotion) {
    if (reducedMotion || foundation[name]) return 0;
    const flexible = name === "bg-reeds" || name === "bg-rice";
    const bend = flexible ? 0.044 : name === "bg-bamboo" ? 0.026 : 0.01;
    const gust = 0.57 + 0.43 * Math.sin(time * 0.72 - slot * 0.27);
    return bend * gust * (0.76 * Math.sin(time * 1.55 - slot * 0.48) + 0.24 * Math.sin(time * 2.49 + slot * 0.73));
  }
  function visitEarthTiles(left, right, top, bottom, paint) {
    const width = 924, height = 462;
    for (let row = Math.floor(top / height); row < Math.ceil(bottom / height); row++) {
      for (let col = Math.floor(left / width); col < Math.ceil(right / width); col++) {
        paint(col * width, row * height, (width + 0.32) / 1056, (height + 0.32) / 528);
      }
    }
  }
  function visitSediment(a, b, bottomY, ground, paint) {
    const spacing = 390;
    for (let slot = Math.floor((a - 280) / spacing); slot <= Math.ceil((b + 280) / spacing); slot++) {
      const x = (slot + 0.24 + noise(slot + 121) * 0.52) * spacing;
      if (noise(slot + 147) < 0.25) continue;
      const width = 257 + noise(slot + 139) * 347;
      const height = 46 + noise(slot + 118) * 62;
      const slope = (ground(x + width * 0.4) - ground(x - width * 0.4)) / (width * 0.8);
      const angle = Math.max(-0.43, Math.min(0.49, Math.atan(slope) * 0.66 + (noise(slot + 149) - 0.75) * 0.26));
      const tilt = Math.tan(angle);
      const rx = 0.5 * (width * Math.cos(angle) + height * Math.abs(Math.sin(angle)));
      const ry = 0.5 * (width * Math.abs(Math.sin(angle)) + height * Math.cos(angle));
      const lo = x - rx, hi = x + rx;
      if (hi < a || lo > b) continue;
      let crest = ground(lo) + tilt * rx;
      for (let sx = lo + 16; sx < hi; sx += 16) crest = Math.max(crest, ground(sx) - tilt * (sx - x));
      crest = Math.max(crest, ground(hi) - tilt * rx);
      const y = crest + height / (2 * Math.cos(angle)) + 20 + noise(slot + 161) ** 1.4 * 98;
      if (y - ry > bottomY) continue;
      paint(
        x,
        y,
        angle,
        width / 760 * (noise(slot + 163) < 0.5 ? 1 : -1),
        height / 177,
        0.35 + noise(slot + 157) * 0.24
      );
    }
  }
  function drawTrailEdge(p, a, b, ground, shadow, moss, clay, time) {
    const profile = [];
    const at = (x) => {
      const breadth = 0.5 + 0.5 * Math.sin(x * 0.012 + 0.64 * Math.sin(x * 0.025));
      profile.push({ x, y: ground(x), depth: 2.2 + breadth * 3.8 + noise(Math.floor(x / 9) + 7) * 1.8 });
    };
    at(a);
    for (let x = (Math.floor(a / 9) + 1) * 9; x < b; x += 9) at(x);
    at(b);
    function band(color, extra) {
      p.setFill(color);
      p.beginPath();
      p.moveTo(a, profile[0].y - 0.8);
      for (const v of profile) p.lineTo(v.x, v.y - 0.8);
      for (let i = profile.length - 1; i >= 0; i--) {
        const v = profile[i];
        p.lineTo(v.x, v.y + v.depth + extra);
      }
      p.closePath();
      p.fill();
    }
    band(shadow, 1.7);
    band(clay, 0);
    const first = Math.floor((a - 38) / 28), last2 = Math.ceil(b / 28);
    for (let pass = 0; pass < 2; pass++) {
      p.setFill(pass ? "rgba(48,38,28,.28)" : "rgba(237,215,173,.39)");
      p.beginPath();
      for (let i = first; i <= last2; i++) {
        const x0 = i * 28 + noise(i + 123 + pass * 13) * 18;
        const len = (pass ? 3 : 7) + noise(i + 47) ** 2 * (pass ? 14 : 30);
        const x = Math.max(a, x0), end = Math.min(b, x0 + len);
        if (x >= end || noise(i + pass * 4) < 0.35) continue;
        const mx = (x + end) * 0.5, v = pass ? 1.7 + noise(i + 4) * 2.4 : 0.35;
        p.moveTo(x, ground(x) + v);
        p.lineTo(mx, ground(mx) + v - 0.65);
        p.lineTo(end, ground(end) + v);
        p.lineTo(mx, ground(mx) + v + 0.85);
        p.closePath();
      }
      p.fill();
    }
    p.setFill(moss);
    p.beginPath();
    for (let i = Math.floor((a - 55) / 66); i * 66 < b; i++) {
      const x = i * 66 + 5 + noise(i + 28) * 31;
      const length = 9 + noise(i + 19) * 19;
      if (x < a || x + length > b || noise(i + 7) < 0.38) continue;
      const mid = x + length * 0.43;
      p.moveTo(x, ground(x));
      p.quadraticCurveTo(mid, ground(mid) - 2.5, x + length, ground(x + length));
      p.quadraticCurveTo(mid, ground(mid) + 2, x, ground(x));
      p.closePath();
      const blades = 2 + Math.floor(noise(i + 50) * 3);
      for (let j = 0; j < blades; j++) {
        const bx = x + 2 + j * 2.8, by = ground(bx) + 0.45;
        const bend = (j - blades * 0.46) * 3.1 + Math.sin(time * 1.6 + i) * 1.6;
        const h = 2.8 + noise(i * 7 + j + 32) * 5.7;
        p.moveTo(bx - 1, by);
        p.quadraticCurveTo(bx + bend * 0.35 - 1.6, by - h * 0.78, bx + bend, by - h);
        p.quadraticCurveTo(bx + bend * 0.58 + 1.1, by - h * 0.46, bx + 1.3, by);
        p.closePath();
      }
    }
    p.fill();
  }
  function visitTrailMaterial(sim, left, right, stamp2) {
    const step = 145, salt = sim.seed % 65521;
    for (let slot = Math.floor((left - 40) / step); slot * step < right + 40; slot++) {
      const key2 = slot + salt;
      if (noise(key2 + 37) < 0.26) continue;
      const x = slot * step + 32 + noise(key2 + 83) * 72;
      const size = 0.63 + 0.42 * noise(key2 + 12), reach = 36 * size;
      if (x + reach < left || x - reach > right) continue;
      if (sim.map.gaps.some((gap) => x + reach >= gap && x - reach <= gap + GAP_WIDTH_PX)) continue;
      if (sim.map.ramps.some((ramp2) => x + reach >= ramp2.x && x - reach <= ramp2.x + ramp2.len)) continue;
      const ground = sim.groundY(x), slope = (sim.groundY(x + 9) - sim.groundY(x - 9)) / 18;
      let depth = 0;
      for (let j = -2; j <= 2; j++) {
        const dx = j * reach / 2;
        depth = Math.max(depth, sim.groundY(x + dx) - ground - dx * slope);
      }
      if (depth > 6) continue;
      const zone = zoneAt((x - START_X) / PX_PER_METER).zone.id;
      const burial = 3.7 + depth + noise(key2 + 91) * 4.2;
      stamp2("bg-tread-" + zone, x, ground + burial, Math.atan(slope), noise(key2 + 57) > 0.5 ? size : -size, size);
    }
  }
  function earthGlaze(worldX, night) {
    const pigments2 = {
      jungle: [144, 79, 49, 0.21],
      bamboo: [100, 112, 69, 0.4],
      terraces: [179, 151, 93, 0.3],
      temple: [154, 73, 51, 0.32],
      river: [84, 118, 119, 0.34]
    };
    const z = zoneAt((worldX - START_X) / PX_PER_METER);
    const next = zoneAt(z.startM + z.zone.lengthM + 1);
    const u = Math.max(0, (z.t - 0.88) / 0.12), t2 = u * u * (3 - 2 * u);
    const a = pigments2[z.zone.id], b = pigments2[next.zone.id];
    const value = (i) => a[i] + (b[i] - a[i]) * t2;
    const nightInk = [41, 49, 63];
    const channel = (i) => Math.round(value(i) * (1 - night * 0.78) + nightInk[i] * night * 0.78);
    return `rgba(${channel(0)},${channel(1)},${channel(2)},${value(3)})`;
  }
  function line(p, color, weight, points) {
    p.setStroke(color, weight);
    p.beginPath();
    p.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) p.lineTo(points[i][0], points[i][1]);
    p.stroke();
  }
  function drawRavineDepth(p, left, yl, right, yr, bottom, river, night, seed, time, stamp2) {
    const floor = Math.max(yl, yr) + (river ? 88 : 112), span = right - left;
    if (floor - 64 > bottom) return;
    const x = (t2) => left + span * t2;
    if (stamp2) {
      const top = floor - 83 + noise(seed + 67) * 9, h = 132 + noise(seed + 19) * 25;
      const reversed = noise(seed + 13) > 0.5;
      const sx = (span + 1) / 150;
      stamp2(reversed ? right + 0.5 : left - 0.5, top, reversed ? -sx : sx, h / 100);
      if (!river) {
        const start = top + h - 30;
        const color = [42 - 15 * night, 49 - 16 * night, 44 - 4 * night].map(Math.round).join(",");
        for (let i = 0; i < 10 && start + 3 * i < bottom; i++) {
          const y = start + 3 * i, alpha = (i + 0.5) / 10;
          p.setFill("rgba(" + color + "," + alpha + ")");
          p.beginPath();
          p.moveTo(left, y);
          p.lineTo(right, y);
          p.lineTo(right, y + 3.2);
          p.lineTo(left, y + 3.2);
          p.closePath();
          p.fill();
        }
        if (bottom > top + h - 0.6) {
          p.setFill("rgb(" + color + ")");
          p.beginPath();
          p.moveTo(left, top + h - 0.6);
          p.lineTo(right, top + h - 0.6);
          p.lineTo(right, bottom + 1);
          p.lineTo(left, bottom + 1);
          p.closePath();
          p.fill();
        }
        return;
      }
    } else {
      const crest = (t2) => floor - 43 + (t2 - 0.45) * 18 + 10 * Math.sin(5.6 * t2 + seed * 0.013) + 4 * Math.sin(20 * t2 + seed * 0.021);
      const bank = (color, offset, lift) => {
        p.setFill(color);
        p.beginPath();
        p.moveTo(left, crest(0) + offset);
        for (let i = 1; i <= 16; i++) {
          const t2 = i / 16;
          p.lineTo(x(t2), crest(t2) + offset + Math.sin(t2 * 9 + seed * 0.021) * lift);
        }
        p.lineTo(right, bottom + 1);
        p.lineTo(left, bottom + 1);
        p.closePath();
        p.fill();
      };
      bank("rgba(89,99,89,.36)", 0, 3);
      bank(river ? "rgba(64,81,75,.69)" : "rgba(58,65,59,.73)", 11, 4);
      bank(river ? "rgba(48,66,64,.78)" : "rgba(46,51,49,.86)", 25, 7);
      for (let i = 0; i < 9; i++) {
        const t2 = 0.06 + noise(seed + i * 9) * 0.78, y = crest(t2) + 16 + noise(seed + i * 7) * 15;
        const dx = 3 + noise(seed + i * 12) * 13;
        line(p, "rgba(185,178,139,.25)", 1.1, [[x(t2), y], [x(t2) + dx * 0.45, y - 1.2], [x(t2) + dx, y - 0.8]]);
      }
    }
    if (!river) {
      for (let i = 0; i < 3; i++) {
        const y = floor + i * 19 + 3 * Math.sin(time * 0.37 + i);
        p.setFill("rgba(177,174,151,.09)");
        p.beginPath();
        p.moveTo(left + 4, y + 4);
        p.quadraticCurveTo(x(0.34), y - 4, x(0.57), y + 1);
        p.quadraticCurveTo(x(0.75), y + 4, right - 5, y);
        p.quadraticCurveTo(x(0.75), y + 11, x(0.45), y + 7);
        p.quadraticCurveTo(x(0.24), y + 5, left + 4, y + 4);
        p.closePath();
        p.fill();
      }
      return;
    }
    const surface = (t2) => floor + 1.2 * Math.sin(t2 * 18 - time * 1.8) + 0.8 * Math.sin(t2 * 29 + time) + (t2 - 0.4) * 2;
    const light = (day, dark) => "rgb(" + day.map((v, i) => Math.round(v + (dark[i] - v) * night)).join(",") + ")";
    const water = (offset, color) => {
      p.setFill(color);
      p.beginPath();
      p.moveTo(left, surface(0) + offset);
      for (let i = 1; i <= 19; i++) {
        const t2 = i / 19;
        p.lineTo(x(t2), surface(t2) + offset + Math.sin(t2 * 5 + 0.48) * offset * 0.15);
      }
      p.lineTo(right, bottom + 1);
      p.lineTo(left, bottom + 1);
      p.closePath();
      p.fill();
    };
    water(0, light([107, 145, 143], [52, 70, 81]));
    for (let i = 1; i <= 6; i++) water(i * 8, "rgba(41,72,83,.12)");
    for (const t2 of [0.08, 0.87]) {
      const cx = x(t2), y = surface(t2) + 8, radius = 4 + noise(t2 * 80 + seed) * 3;
      p.setFill("rgba(57,72,64,.84)");
      p.beginPath();
      p.moveTo(cx - radius, y);
      p.quadraticCurveTo(cx - radius * 0.78, y - 3, cx + radius * 0.12, y - 3.6);
      p.quadraticCurveTo(cx + radius * 0.77, y - 4.1, cx + radius, y + 0.5);
      p.quadraticCurveTo(cx - 0.5, y + 1, cx - radius, y);
      p.closePath();
      p.fill();
      line(p, "rgba(207,217,194,.62)", 1, [
        [cx - radius - 1, y + 0.6],
        [cx - radius * 0.4, y + 1.9],
        [cx + radius, y + 1.5],
        [cx + radius + 5, y + 0.75]
      ]);
    }
    p.setFill(`rgba(222,222,183,${0.66 - 0.45 * night})`);
    p.beginPath();
    for (let i = 0; i < 16; i++) {
      const t2 = 0.04 + noise(seed + i * 43) * 0.8;
      const dx = 2 + noise(seed + i * 31) * 11;
      const q = (1 + Math.sin(time * 1.28 + i * 1.87)) * 0.5;
      const y = surface(t2) + 1 + noise(seed + 431 + i) ** 1.7 * 45;
      p.moveTo(x(t2), y);
      p.quadraticCurveTo(x(t2) + dx * 0.4, y - 1.35, x(t2) + dx * (0.6 + q * 0.6), y - 0.45);
      p.quadraticCurveTo(x(t2) + dx * 0.6, y + 1.1, x(t2), y);
      p.closePath();
    }
    p.fill();
  }
  var lianas = [
    [-28, 149, 12, 0.98],
    [-15, 150, 3, -1.18],
    [0, 152, 0, 1.24],
    [12, 155, 2, -0.92],
    [28, 160, 12, 1.04]
  ];
  function visitHangingVines(worldX, time, reducedMotion, stamp2) {
    const phase = worldX * 31e-4, breeze = Math.sin(time * 1.28 + phase);
    for (let i = 0; i < lianas.length; i++) {
      const [x, top, shorter, width] = lianas[i];
      const drift = reducedMotion ? 0 : breeze * 0.045 + Math.sin(time * 2.09 + phase * 0.63 + i * 0.84) * 0.031;
      const rest = Math.sin(phase + i * 2.2) * 0.024;
      stamp2(x, -top, rest + drift, width, (top - VINE_CLEARANCE - shorter) / 66);
    }
  }
  function drawVineTrunk(p, x, top, foot, tint) {
    const h = foot - top, bend = Math.min(8, h * 0.052);
    p.save();
    p.translate(x, top);
    p.setFill("rgba(48,40,28,.24)");
    p.beginPath();
    p.ellipse(4, h - 1.2, 21, 2.8, 0);
    p.fill();
    p.setFill(tint("#654c37"));
    p.beginPath();
    p.moveTo(-8.7, 0);
    p.lineTo(8.3, 0);
    p.quadraticCurveTo(5.5, h * 0.26, 7.1 + bend, h * 0.56);
    p.quadraticCurveTo(9 + bend, h * 0.85, 9.8 + bend, h - 10);
    p.quadraticCurveTo(13 + bend, h - 3.4, 24 + bend, h + 0.5);
    p.quadraticCurveTo(16 + bend, h + 0.6, 12 + bend, h - 0.9);
    p.lineTo(7 + bend, h + 1);
    p.lineTo(2.4, h - 1);
    p.quadraticCurveTo(-7.5, h + 1.4, -19, h + 0.3);
    p.quadraticCurveTo(-8, h - 3.5, -6.3, h - 14);
    p.quadraticCurveTo(-3.5, h * 0.78, -5.5 + bend, h * 0.58);
    p.quadraticCurveTo(-11, h * 0.25, -8.7, 0);
    p.closePath();
    p.fill();
    p.setFill(tint("#947452"));
    p.beginPath();
    p.moveTo(-6.8, 0);
    p.lineTo(-1.9, 0);
    p.quadraticCurveTo(-6.3, h * 0.19, 0.4, h * 0.47);
    p.lineTo(bend - 1.7, h * 0.58);
    p.quadraticCurveTo(2.1, h * 0.51, 0.6, h * 0.49);
    p.quadraticCurveTo(3.9, h * 0.73, bend - 1.9, h * 0.83);
    p.quadraticCurveTo(0, h - 2.6, -14.4, h - 0.5);
    p.quadraticCurveTo(-4.3, h - 6, -2.4, h - 16);
    p.quadraticCurveTo(1.4, h * 0.71, -1, h * 0.55);
    p.quadraticCurveTo(-9, h * 0.27, -6.8, 0);
    p.closePath();
    p.fill();
    p.setFill(tint("#514337"));
    p.beginPath();
    p.moveTo(4.6, 0);
    p.lineTo(7.8, 0);
    p.quadraticCurveTo(4.8, h * 0.32, 8 + bend, h * 0.64);
    p.lineTo(9.8 + bend, h - 12);
    p.lineTo(15.7 + bend, h - 2.4);
    p.quadraticCurveTo(8 + bend, h - 6, 6.5 + bend, h - 15);
    p.lineTo(5.4 + bend, h * 0.7);
    p.quadraticCurveTo(4.7, h * 0.34, 3.8, h * 0.17);
    p.closePath();
    p.fill();
    line(p, tint("#ab8863"), 1, [[-5.9, 3], [-6.3, h * 0.13], [-5.1, h * 0.24]]);
    line(p, tint("#514435"), 1.1, [[-2, h * 0.25], [-0.9, h * 0.32], [-1.8, h * 0.38], [0, h * 0.48]]);
    line(p, tint("#a48c64"), 1.5, [[0.1, h * 0.69], [-0.2, h * 0.79], [-2.4, h - 13], [-7.6, h - 4.9]]);
    line(p, tint("#827957"), 1.4, [[6.1 + bend, h * 0.71], [6.4 + bend, h * 0.82], [8.9 + bend, h - 10]]);
    p.restore();
  }
  function drawRavineLips(p, left, yl, right, yr, bottom, river, seed, time, night = 0) {
    for (let side = 0; side < 2; side++) {
      const ex = side ? right : left, ey = side ? yr : yl, inside = side ? 1 : -1;
      const maxDepth = Math.min(260, bottom - ey + 2);
      if (maxDepth < 2) continue;
      const salt = seed + 78 * side, distance = (v) => ex + inside * v;
      const broad = river ? 10 : 14;
      const shade3 = (r, g, b) => "rgb(" + [r * (1 - 0.43 * night), g * (1 - 0.39 * night), b * (1 - 0.22 * night) + 6 * night].map(Math.round).join(",") + ")";
      const spine = shade3(side ? 112 : 91, side ? 91 : 77, side ? 67 : 60);
      let depth = 7, shoulder = 0.35;
      for (let bed = 0; depth < maxDepth; bed++) {
        const fullHeight = 17 + noise(salt + bed * 17 + 9) * 22;
        const h = Math.min(fullHeight, maxDepth - depth);
        const toe = Math.min(depth * 0.25, 3 + broad * noise(salt + bed * 11 + 4));
        const next = 1.5 + noise(salt + bed * 19 + 7) * 5;
        const y = ey + depth, joint2 = y + h * 0.68, x = (out) => distance(-out);
        p.setFill(spine);
        p.beginPath();
        p.moveTo(distance(2), y - 0.4);
        p.lineTo(x(shoulder), y - 0.4);
        p.lineTo(x(toe * 0.76), y + h * 0.29);
        p.lineTo(x(toe), joint2);
        p.lineTo(x(toe * 0.91), joint2 + h * 0.09);
        p.lineTo(x(next), y + h);
        p.lineTo(distance(2), y + h);
        p.closePath();
        p.fill();
        p.setFill("rgba(39,37,35,.35)");
        p.beginPath();
        p.moveTo(distance(2), joint2 - h * 0.12);
        p.lineTo(x(toe), joint2);
        p.lineTo(x(next), y + h);
        p.lineTo(distance(2), y + h);
        p.closePath();
        p.fill();
        if (toe > 5) line(
          p,
          "rgba(231,204,145," + (0.27 - 0.17 * night) + ")",
          0.9,
          [[distance(2), y + h * 0.25], [x(toe * 0.47), y + h * 0.33], [x(toe * 0.75), y + h * 0.39]]
        );
        depth += h;
        shoulder = next;
      }
      const width = (z) => 4 + 4 * Math.sin(z * 0.052 + salt * 0.07) + noise(Math.floor(z / 17) + salt) * 9;
      p.setFill("rgba(54,47,41,.47)");
      p.beginPath();
      p.moveTo(ex, ey + 1);
      for (let depth2 = 4; depth2 < maxDepth; depth2 += 9) p.lineTo(distance(width(depth2)), ey + depth2);
      p.lineTo(distance(width(maxDepth)), ey + maxDepth);
      p.lineTo(ex, ey + maxDepth);
      p.closePath();
      p.fill();
      for (let i = 0; i < 7; i++) {
        const z = 11 + i * 23 + noise(salt + i * 9) * 11;
        if (z >= maxDepth) break;
        const w = width(z) + 2;
        p.setFill(i % 3 === 1 ? "rgba(221,176,123,.30)" : "rgba(54,45,39,.34)");
        p.beginPath();
        p.moveTo(ex, ey + z);
        p.lineTo(distance(w * 0.48), ey + z + 1.3);
        p.lineTo(distance(w + 11), ey + z - 3);
        p.lineTo(distance(w), ey + z + 1);
        p.lineTo(distance(w * 0.22), ey + z + 4);
        p.lineTo(ex, ey + z + 3);
        p.closePath();
        p.fill();
      }
      line(p, "rgba(61,51,39,.74)", 2, [[distance(23), ey + 6], [distance(12), ey + 7], [ex, ey + 5]]);
      line(p, "rgba(227,197,142,.79)", 1.3, [[distance(8), ey + 0.7], [distance(3), ey + 1.2], [ex, ey]]);
      if (river) {
        const end = ex - inside * (12 + noise(salt + 41) * 8);
        line(p, "#76604a", 3.4, [[distance(6), ey + 4], [ex, ey + 7], [end, ey + 30]]);
        line(p, "rgba(205,175,126,.72)", 1.1, [[ex, ey + 6], [end, ey + 28]]);
      }
      for (let j = 0; j < 4; j++) {
        const z = 6 + noise(salt + j * 5) * 21, len = 12 + noise(salt + j * 6) * 35;
        const ox = 1.3 + j * 2.4, bend = Math.sin(time * 1.3 + salt + j) * (1 + j * 0.27);
        const tail = ex - inside * (ox + 3 + bend), by = ey + z;
        p.setStroke(j === 2 ? "#646744" : "#6c5842", j === 0 ? 1.9 : 1.15);
        p.beginPath();
        p.moveTo(distance(2.5), by - 3);
        p.quadraticCurveTo(ex - inside * ox, by + 2, ex - inside * ox, by + len * 0.38);
        p.quadraticCurveTo(tail + inside * 2, by + len * 0.78, tail, by + len);
        p.stroke();
        if (j === 2) {
          p.setFill("#778353");
          p.beginPath();
          p.moveTo(tail, by + len * 0.58);
          p.quadraticCurveTo(tail - 3.6, by + len * 0.57, tail - 4.7, by + len * 0.69);
          p.quadraticCurveTo(tail - 1.5, by + len * 0.69, tail, by + len * 0.58);
          p.closePath();
          p.fill();
        }
      }
    }
  }
  var landmarks = {
    jungle: ["bg-jungle-cascade", "bg-banyan", "bg-bamboo-arch"],
    bamboo: ["bg-bamboo-arch", "bg-jungle-cascade", "bg-bamboo"],
    terraces: ["bg-rice-terraces", "bg-hut", "bg-rice-terraces"],
    temple: ["bg-lanna-court", "bg-ruin-wall", "bg-lanna-court"],
    river: ["bg-river-bridge", "bg-jungle-cascade", "bg-river-bridge"]
  };
  function drawVergeLeaves(p, scroll, width, height, time, shade3, light, surfaceAt) {
    const offset = scroll * 1.3, step = 122;
    for (let i = Math.floor((offset - 70) / step); i * step < offset + width + 50; i++) {
      if (noise(i + 73) < 0.48) continue;
      const x = i * step + 40 * noise(i + 61) - offset;
      const naturalSize = 13 + 16 * noise(i + 91), reach = naturalSize * 1.45 + 12;
      const road = Math.max(surfaceAt(x - reach), surfaceAt(x), surfaceAt(x + reach));
      const size = Math.min(naturalSize, (height - road - 18) / 1.15);
      if (size < 1.4) continue;
      const sway = 2.4 * Math.sin(time * 1.9 + i);
      for (let j = 0; j < 5; j++) {
        const bx = x + j * 2.6, by = height + 3;
        const dx = (j - 2.2) * size * 0.58 + sway, rise = size * (0.58 + 0.52 * noise(i * 3 + j + 2));
        p.setFill(j % 3 === 0 ? light : shade3);
        p.beginPath();
        p.moveTo(bx - 2, by);
        p.quadraticCurveTo(bx + dx * 0.18 - 3, by - rise * 0.92, bx + dx, by - rise);
        p.quadraticCurveTo(bx + dx * 0.53 + 4, by - rise * 0.67, bx + 2, by);
        p.closePath();
        p.fill();
      }
    }
  }
  var valleySpeed = 0.24;
  function hillsideY(x, offset) {
    const u = x + offset;
    return 210 + x * 0.17 + 16 * Math.sin(u / 147) + 9 * Math.sin(u / 59);
  }
  function drawValleySlope(p, scroll, width, color, contour) {
    const offset = scroll * valleySpeed;
    p.beginPath();
    p.moveTo(-30, hillsideY(-30, offset));
    for (let x = Math.ceil((offset - 30) / 16) * 16 - offset; x < width + 46; x += 16) {
      p.lineTo(x, hillsideY(x, offset));
    }
    p.lineTo(width + 46, 650);
    p.lineTo(-30, 650);
    p.closePath();
    p.setFill(color);
    p.fill();
    const first = Math.floor((offset - 240) / 207);
    for (let i = first; i * 207 < offset + width + 60; i++) {
      const x = i * 207 - offset + noise(i + 36) * 52;
      const y = hillsideY(x, offset) + 22 + noise(i + 38) * 18;
      const fall = 12 + 20 * noise(i + 41);
      p.beginPath();
      p.moveTo(x - 31, y - 2);
      p.quadraticCurveTo(x + 5, y - 8, x + 52, y + 7);
      p.quadraticCurveTo(x + 86, y + fall, x + 148, y + fall);
      p.quadraticCurveTo(x + 99, y + fall + 8, x + 51, y + 12);
      p.quadraticCurveTo(x + 7, y - 4, x - 31, y - 2);
      p.closePath();
      p.setFill(contour);
      p.fill();
    }
  }
  function visitLandmarks(scroll, width, mapSeed, paint) {
    const pattern = mapSeed % 251;
    const spacing = 710, offset = scroll * valleySpeed;
    const first = Math.floor((offset - 750) / spacing);
    const last2 = Math.ceil((offset + width) / spacing);
    for (let i = first; i <= last2; i++) {
      const anchor = i * spacing + 495 + (noise(i + pattern + 13) - 0.5) * 174;
      const x = anchor - offset;
      if (x < -240 || x > width + 240) continue;
      const worldX = (anchor - 480) / valleySpeed + 480;
      const zone = zoneAt((worldX - START_X) / PX_PER_METER).zone.id;
      const choices = landmarks[zone];
      const index = i === 0 ? 0 : i + pattern;
      const name = choices[(index % choices.length + choices.length) % choices.length];
      const y = hillsideY(x, offset) + 16;
      paint(name, x, y, 0.95 + 0.27 * noise(i + pattern + 71));
    }
  }
  function drawDistantPeaks(p, scroll, width, base, shadow) {
    const offset = scroll * 0.043, spacing = 285;
    const first = Math.floor((offset - 30) / spacing);
    const last2 = Math.ceil((offset + width + 30) / spacing);
    const saddleY = (slot) => 205 + noise(slot + 49) * 22 + (slot * spacing - offset) * 0.055;
    for (let i = first; i < last2; i++) {
      const left = i * spacing - offset, right = left + spacing;
      const x = left + 95 + 90 * noise(i + 22);
      const y = 99 + noise(i + 17) * 69 + x * 0.055;
      const l = x - left, r = right - x, y0 = saddleY(i), y1 = saddleY(i + 1);
      p.beginPath();
      p.moveTo(left, y0);
      p.quadraticCurveTo(left + l * 0.28, y0 - 3, x - l * 0.45, y + (y0 - y) * 0.48);
      p.quadraticCurveTo(x - l * 0.26, y + 20, x - 8, y + 3);
      p.quadraticCurveTo(x, y - 4, x + 12, y + 5);
      p.quadraticCurveTo(x + r * 0.45, y + (y1 - y) * 0.62, x + r * 0.65, y + (y1 - y) * 0.66);
      p.quadraticCurveTo(right - 18, y1 - 4, right, y1);
      p.lineTo(right, 650);
      p.lineTo(left, 650);
      p.closePath();
      p.setFill(base);
      p.fill();
      p.beginPath();
      p.moveTo(x + 5, y + 2);
      p.quadraticCurveTo(x + r * 0.45, y + (y1 - y) * 0.62, x + r * 0.65, y + (y1 - y) * 0.66);
      p.quadraticCurveTo(x + r * 0.55, y + (y1 - y) * 0.66, x + r * 0.35, y + (y1 - y) * 0.5);
      p.lineTo(x + r * 0.15, y + (y1 - y) * 0.41);
      p.quadraticCurveTo(x + r * 0.21, y + 23, x + 5, y + 2);
      p.closePath();
      p.setFill(shadow);
      p.fill();
    }
  }

  // assets/scripts/rig.ts
  function hasAll(p, names) {
    for (const n of names) if (!p.has(n)) return false;
    return true;
  }
  function solveJoint(x0, y0, x2, y2, l1, l2, bend) {
    const dx = x2 - x0, dy = y2 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const d = Math.min(len, l1 + l2 - 0.01);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const ux = dx / len, uy = dy / len;
    return [x0 + ux * a - uy * h * bend, y0 + uy * a + ux * h * bend];
  }
  function wheelExposure(sweep = 0) {
    const k = Math.max(0, Math.min(1, (Math.abs(sweep) - 0.11) / 0.13));
    return k * k * (3 - 2 * k);
  }
  function link(p, part, x, y, endX, endY, rest, axis) {
    const dx = endX - x, dy = endY - y, length = Math.hypot(dx, dy);
    p.save();
    p.translate(x, y);
    p.rotate(Math.atan2(dy, dx) - (axis === "down" ? Math.PI / 2 : Math.PI));
    const stretch = length / rest;
    p.scale(axis === "left" ? stretch : 1, axis === "down" ? stretch : 1);
    p.part(part);
    p.restore();
  }
  function rigBike(p, b) {
    var _a3, _b;
    const body = "bike-" + b.id;
    if (!hasAll(p, [body, "wheel", "wheel-spokes", "bike-fork", "bike-shock", "bike-swingarm"])) return false;
    const own = (part) => p.has(part + "-" + b.id) ? part + "-" + b.id : part;
    const g = bikeGeometry(b.id), tyre = g.tyre / TYRE_RADIUS;
    const drop = b.bob + b.compress * 4.5;
    const squash = Math.min(0.8, Math.max(0, b.compress)) * 0.5;
    const axleY = -g.tyre + squash;
    const exposure = b.exposure && p.has("wheel-rolling") ? b.exposure : 0;
    for (const x of [g.rear, g.front]) {
      p.save();
      p.translate(x, axleY);
      p.scale(tyre * (1 + squash * 0.012), tyre * (1 - squash / g.tyre));
      p.part(own("wheel"));
      p.save();
      p.rotate(b.wheelA);
      if (exposure > 0 && exposure < 1) {
        p.save();
        (_a3 = p.fade) == null ? void 0 : _a3.call(p, 1 - exposure);
        p.part(own("wheel-spokes"));
        p.restore();
        (_b = p.fade) == null ? void 0 : _b.call(p, exposure);
      }
      p.part(exposure > 0 ? own("wheel-rolling") : own("wheel-spokes"));
      p.restore();
      p.restore();
    }
    const shockX = g.rear + 5, shockY = axleY - 3;
    link(p, own("bike-swingarm"), g.swing[0], g.swing[1] + drop, g.rear, axleY, 23, "left");
    link(p, own("bike-shock"), g.shock[0], g.shock[1] + drop, shockX, shockY, 16, "down");
    link(p, own("bike-fork"), g.fork[0], g.fork[1] + drop, g.front, axleY, 28, "down");
    p.save();
    p.translate(0, drop);
    p.part(body);
    p.restore();
    return true;
  }
  var OUTFIT_SUFFIX = {
    "rider-floral": "floral",
    "rider-explorer": "explorer",
    "rider-apron": "apron",
    "rider-songkran": "songkran"
  };
  function riderLimb(p, upper, lower, x, y, endX, endY, length, bend) {
    const span = Math.hypot(endX - x, endY - y);
    const reach = Math.max(length, span / 2 + 0.01);
    const [jx, jy] = solveJoint(x, y, endX, endY, reach, reach, bend);
    const scale = reach / length;
    p.save();
    p.translate(x, y);
    p.rotate(Math.atan2(jy - y, jx - x));
    p.scale(scale, 1);
    p.part(upper);
    p.restore();
    p.save();
    p.translate(jx, jy);
    p.rotate(Math.atan2(endY - jy, endX - jx));
    p.scale(scale, 1);
    p.part(lower);
    p.restore();
  }
  function riderBody(hipX, hipY, r) {
    var _a3, _b, _c, _d, _e, _f, _g, _h, _i;
    const saddle = Math.max(0, Math.min(1, (_a3 = r.saddle) != null ? _a3 : r.mode === "elephant" ? 1 : 0));
    const air = ((_b = r.air) != null ? _b : 0) * (1 - r.tuck);
    const downhill = (_c = r.downhill) != null ? _c : 0;
    const glance = Math.max(0, Math.min(1, (_d = r.look) != null ? _d : 0));
    const breath = Math.sin(r.t * (3.9 - 0.7 * saddle));
    const balance = (_e = r.balance) != null ? _e : 0;
    const pitch = ((_f = r.supportPitch) != null ? _f : 0) * (1 - r.flail) * (1 - r.tuck);
    const rise = (_g = r.saddleRise) != null ? _g : 0;
    const lean = 0.5 - 0.37 * saddle + ((_i = (_h = r.reach) == null ? void 0 : _h.lean) != null ? _i : 0) * (1 - saddle) + r.lean * 0.21 + r.tuck * 0.49 + r.absorb * 0.3 + air * 0.12 - downhill * 0.27 - glance * 0.11 + breath * 0.018 + balance * 0.079 - pitch * saddle * 0.24 + rise * 0.045 + Math.sin(r.t * 17) * r.flail * 0.27;
    const hx = hipX - 1.6 - balance * 0.92 - downhill * 3.2 + air * 2.1 - r.tuck * 2.2 - r.absorb * 1.5;
    const hy = hipY + 0.35 + balance * 0.76 + r.absorb * 0.7 - (6.4 - 5 * saddle) * air + r.tuck + rise * 0.7;
    const sx = hx + Math.sin(lean) * 19.7, sy = hy - Math.cos(lean) * 19.7;
    const nx = sx + Math.cos(lean) * 1.95 + Math.sin(lean), ny = sy - Math.cos(lean) * 1.9;
    return { saddle, air, glance, pitch, rise, lean, hx, hy, sx, sy, nx, ny };
  }
  function riderShoulder(hipX, hipY, pose) {
    const { hx, hy, lean } = riderBody(hipX, hipY, pose);
    const c = Math.cos(lean), sn = Math.sin(lean);
    return { x: hx - 6.7 * c + 19 * sn, y: hy - 6.7 * sn - 19 * c };
  }
  function rigRider(p, hipX, hipY, r) {
    var _a3, _b, _c, _d, _e;
    const suf = r.outfit && OUTFIT_SUFFIX[r.outfit] || "default";
    const legs = suf === "explorer" ? "khaki" : "jeans";
    const torso = "rider-torso-" + suf, sleeve = "rider-upperarm-" + suf;
    const thigh = "rider-thigh-" + legs, shin = "rider-shin-" + legs;
    if (!hasAll(p, ["rider-head", torso, sleeve, "rider-forearm", thigh, shin])) return false;
    const { saddle, air, glance, pitch, rise, lean, hx, hy, sx, sy, nx, ny } = riderBody(hipX, hipY, r);
    const [fx, fy] = (_b = (_a3 = r.reach) == null ? void 0 : _a3.foot) != null ? _b : [6.8, 17.4], [ax, ay] = (_d = (_c = r.reach) == null ? void 0 : _c.hand) != null ? _d : [23, -10];
    let footX = hipX + fx + (0.5 - fx) * saddle + rise * 1.3, footY = hipY + fy + (20 - fy) * saddle - rise * 0.9;
    let handX = hipX + ax + (14 - ax) * saddle, handY = hipY + ay + (-7 - ay) * saddle;
    footX += Math.sin(r.t * 18) * 6 * r.flail;
    footY -= Math.abs(Math.cos(r.t * 16)) * 6 * r.flail;
    handX += Math.sin(r.t * 21) * 7 * r.flail;
    handY -= (6 + Math.sin(r.t * 14) * 3) * r.flail;
    if (saddle > 0 && p.has("elephant-handhold")) {
      p.save();
      (_e = p.fade) == null ? void 0 : _e.call(p, saddle);
      p.translate(hipX, hipY);
      p.part("elephant-handhold");
      p.restore();
    }
    p.dim(true);
    riderLimb(p, thigh, shin, hx + 1.6, hy, footX + 4.2, footY - 2.3, 12, -1);
    riderLimb(p, sleeve, "rider-forearm", sx + 1.5, sy + 0.7, handX + 3.2, handY - 0.8, 10.5, 1);
    p.dim(false);
    scarf(p.vec, nx - 2, ny + 1.3, r.t, r.lean, air);
    p.save();
    p.translate(hx, hy);
    p.rotate(lean);
    p.part(torso);
    if (p.has("rider-acc-" + suf)) p.part("rider-acc-" + suf);
    p.restore();
    riderLimb(p, thigh, shin, hx - 0.5, hy, footX, footY, 12, -1);
    p.save();
    p.translate(nx - glance * 1.25, ny);
    p.rotate(lean * 0.13 - 0.045 - glance * 0.11 - pitch * (0.34 + 0.13 * saddle) + r.flail * Math.sin(r.t * 17 - 0.8) * 0.1);
    const facing = Math.cos(glance * Math.PI);
    const rearVisible = glance > 0 && p.has("rider-head-turn");
    if (rearVisible) {
      p.save();
      p.scale(0.65 + 0.34 * Math.sin(glance * Math.PI), 1);
      p.part("rider-head-turn");
      p.restore();
    }
    if (!rearVisible || Math.abs(facing) > 0.17) {
      p.scale(facing, 1);
      p.part("rider-head");
    }
    p.restore();
    riderLimb(p, sleeve, "rider-forearm", sx, sy, handX, handY, 10.5, 1);
    return true;
  }
  function scarf(a, x, y, t2, lean, air) {
    const fold = Math.sin(t2 * 8.2);
    const tip = Math.sin(t2 * 8.2 - 1.55) * 2.2 - 2 - 2 * lean - air * 1.5;
    a.save();
    a.translate(x, y);
    a.beginPath();
    a.moveTo(1, -1.4);
    a.quadraticCurveTo(-4, -3, -10, -2.1 + fold * 1.6);
    a.quadraticCurveTo(-17, 0.6 + fold, -26, tip - 2);
    a.quadraticCurveTo(-24, tip + 0.8, -20, tip + 1.7);
    a.quadraticCurveTo(-15, 2.2 + fold * 1.9, -9.3, 0.65 + fold * 1.5);
    a.quadraticCurveTo(-4, -0.1, 1.2, 2.2);
    a.closePath();
    a.setFill("#edbc51");
    a.fill();
    a.setStroke("#835f35", 0.75);
    a.stroke();
    a.beginPath();
    a.moveTo(-25.4, tip - 1.6);
    a.quadraticCurveTo(-18, tip + 0.4, -11, -0.9 + fold * 1.4);
    a.quadraticCurveTo(-18, 1.8 + fold, -21, tip + 1.15);
    a.closePath();
    a.setFill("#c98d3c");
    a.fill();
    a.restore();
  }
  function footfall(cycle, stride, stance, lift) {
    const t2 = cycle - Math.floor(cycle), reach = stride * stance * 0.5;
    if (t2 <= stance) return [reach - t2 * stride, 0, 0];
    const u = (t2 - stance) / (1 - stance), swing = Math.sin(u * Math.PI);
    const x = -reach + 2 * reach * u * u * (3 - 2 * u) - stride * (1 - stance) * u * (1 - u) * (1 - 2 * u);
    return [x, -lift * swing * swing, swing * (2 * u - 1)];
  }
  var CAT_STRIDE = 42;
  var DOG_STRIDE = 54;
  var ELEPHANT_STRIDE = 118;
  function runningPaws(p, species, phase, far, bob, spring) {
    const cat = species === "cat", length = cat ? 13.5 : 16.5;
    for (const hind of [true, false]) {
      const cycle = phase / (2 * Math.PI) + (far ? 0.14 : 0) + (hind ? 0 : 0.46);
      let [step, lift] = footfall(cycle, cat ? CAT_STRIDE : DOG_STRIDE, 0.38, cat ? 6.5 : 6);
      if (spring !== void 0) {
        const gather = Math.sin(Math.PI * spring);
        const lag = far ? 2 : 0;
        step = hind ? -11 + 16 * spring + lag : 6 + 8 * spring - lag;
        lift = hind ? -8 * gather : -4.5 * gather - 2 * (1 - spring);
      }
      const x = hind ? cat ? -8 : -10 : cat ? 7 : 9;
      const angle = -Math.atan2(step, length + bob + lift);
      p.save();
      p.translate(x + (far ? 1 : 0), -length);
      p.rotate(angle);
      p.scale(1, Math.hypot(step, length + bob + lift) / length);
      p.part(species + (hind ? "-hindleg" : "-foreleg"));
      p.restore();
    }
  }
  var resting = { pitch: 0, load: 0 };
  function rigCat(p, t2, pose, wear, wind = 0, gait, spring, brace = resting) {
    const run = pose === "run";
    const body = run ? "cat-body-run" : "cat-body";
    if (!hasAll(p, [body, "cat-head", "cat-tail"]) || run && !hasAll(p, ["cat-foreleg", "cat-hindleg"])) return false;
    const neck = run ? [10, -13] : [4, -17];
    const tail = run ? [-11, -10] : [-8, -6];
    const stride = gait != null ? gait : t2 * 12.4;
    const breath = Math.sin(t2 * 2.9);
    const bob = spring !== void 0 ? 2 * Math.sin(spring * Math.PI) : run ? (1 - Math.cos(stride * 2)) * 0.95 : 0;
    p.save();
    p.translate(0, -bob);
    const height = run ? 1 : 1 + breath * 0.013;
    const crouch = run ? height : height - brace.load * 0.083;
    p.scale(1, crouch);
    if (run) {
      p.dim(true);
      runningPaws(p, "cat", stride, true, bob, spring);
      p.dim(false);
      runningPaws(p, "cat", stride, false, bob, spring);
    }
    p.save();
    p.translate(tail[0], tail[1]);
    p.rotate(spring !== void 0 ? -1.17 + 0.54 * spring : run ? -0.86 + Math.sin(stride - 0.6) * 0.19 : -0.08 + Math.sin(t2 * 1.8) * 0.19 + Math.sin(t2 * 3.3) * 0.06 - brace.pitch * 0.24 - brace.load * 0.13);
    p.part("cat-tail");
    p.restore();
    p.part(body);
    const vest = run ? "cat-vest-run" : "cat-vest";
    if (wear === "cat-vest" && p.has(vest)) p.part(vest);
    const glance = Math.max(0, Math.cos(t2 * 1.11)) ** 8;
    p.save();
    p.translate(neck[0] - brace.load * 0.85, neck[1] + brace.load * 0.68);
    if (brace.load) p.scale(1, height / crouch);
    p.rotate(run ? 0.16 + Math.sin(stride - 0.45) * 0.06 : -0.16 * glance - wind * 0.12 + breath * 0.025 + brace.pitch * 0.6 - brace.load * 0.075);
    p.part("cat-head");
    if (!run && Math.cos(t2 * 1.82) < -0.983 && p.has("cat-blink")) p.part("cat-blink");
    if ((wear === "cat-bandana" || wear === "cat-glasses") && p.has(wear)) p.part(wear);
    p.restore();
    p.restore();
    return true;
  }
  function rigDog(p, t2, pose, wear, wind = 0, gait, spring, brace = resting) {
    const run = pose === "run";
    const body = run ? "dog-body-run" : "dog-body";
    if (!hasAll(p, [body, "dog-head", "dog-jaw", "dog-tail"]) || run && !hasAll(p, ["dog-foreleg", "dog-hindleg"])) return false;
    const neck = run ? [13, -18] : [8, -22];
    const tail = run ? [-12, -14] : [-10, -16];
    const stride = gait != null ? gait : t2 * 10.6;
    const pant = 0.5 + 0.5 * Math.sin(t2 * 7.3);
    const bob = spring !== void 0 ? 1.5 * Math.sin(spring * Math.PI) : run ? (1 - Math.cos(stride * 2)) * 0.72 : 0;
    p.save();
    p.translate(0, -bob);
    const height = run ? 1 : 1 + pant * 0.012;
    const crouch = run ? height : height - brace.load * 0.103;
    p.scale(1, crouch);
    if (run) {
      p.dim(true);
      runningPaws(p, "dog", stride, true, bob, spring);
      p.dim(false);
      runningPaws(p, "dog", stride, false, bob, spring);
    }
    p.save();
    p.translate(tail[0], tail[1]);
    p.rotate(spring !== void 0 ? -0.39 + 0.65 * spring : Math.sin(t2 * 9.4) * (0.18 + 0.11 * Math.sin(t2 * 1.7)) - brace.pitch * 0.23 + brace.load * 0.19);
    p.part("dog-tail");
    p.restore();
    p.part(body);
    if (wear === "dog-cape" && p.has("dog-cape")) {
      p.save();
      p.rotate(Math.sin(t2 * 15) * 0.03);
      p.part("dog-cape");
      p.restore();
    }
    p.save();
    p.translate(neck[0] - brace.load, neck[1] + brace.load * 0.95);
    if (brace.load) p.scale(1, height / crouch);
    p.rotate(run ? 0.08 + 0.075 * Math.sin(stride - 0.75) : Math.sin(t2 * 2) * 0.07 - wind * 0.1 + brace.pitch * 0.66 - brace.load * 0.11);
    p.save();
    p.translate(2, -5);
    p.rotate(0.18 * pant - 0.06);
    p.translate(-2, 5);
    p.part("dog-jaw");
    p.restore();
    p.part("dog-head");
    if ((wear === "dog-bandana" || wear === "dog-collar") && p.has(wear)) p.part(wear);
    p.restore();
    p.restore();
    return true;
  }
  function eagleWingPhase(time) {
    return time * 14;
  }
  function rigEagle(p, flap, wear, fold = 0) {
    const wing = wear === "eagle-gold" && p.has("eagle-wing-gold") ? "eagle-wing-gold" : "eagle-wing";
    if (!hasAll(p, ["eagle-body", wing])) return false;
    const mantle = wing === "eagle-wing-gold" ? "eagle-inner-wing-gold" : "eagle-inner-wing";
    const hasMantle = p.has(mantle);
    p.save();
    p.rotate(-0.51 * fold);
    function stroke2(phase, far) {
      const beat = Math.sin(phase), recovery = 0.5 + 0.5 * Math.cos(phase - 0.32);
      p.save();
      p.translate(far ? -0.4 : -2, -15);
      p.rotate((0.17 + beat * (far ? 0.76 : 0.99) + (far ? 0.3 : 0)) * (1 - fold) - 0.33 * fold);
      p.scale(1 - fold * 0.41, 1 - fold * 0.23);
      if (far) p.scale(0.76, 0.84);
      if (hasMantle) {
        p.save();
        p.translate(-13.4, -4.5);
        p.rotate(-0.12 + 0.54 * recovery - 0.15 * Math.sin(phase - 0.75) - 0.3 * fold);
        p.scale(0.83 - 0.2 * recovery, 0.8 + 0.12 * beat);
        p.part(wing);
        p.restore();
        p.part(mantle);
      } else {
        p.scale(0.99 + 0.09 * Math.cos(phase - 0.45), 0.88 + 0.14 * beat);
        p.part(wing);
      }
      p.restore();
    }
    p.dim(true);
    stroke2(flap - 0.09, true);
    p.dim(false);
    p.part("eagle-body");
    if (wear === "eagle-band" && p.has("eagle-band")) p.part("eagle-band");
    stroke2(flap, false);
    p.restore();
    return true;
  }
  function rigEaglePerched(p, t2, wear = null, brace = resting) {
    if (!hasAll(p, ["eagle-perched", "eagle-perched-head"])) return false;
    const breath = Math.sin(t2 * 2.1);
    const survey = Math.max(0, Math.sin(t2 * 1.15 - 0.5)) ** 5;
    p.save();
    const height = 1 + breath * 9e-3, crouch = height - brace.load * 0.09;
    p.scale(1, crouch);
    p.part("eagle-perched");
    if (wear === "eagle-gold" && p.has("eagle-folded-gold")) p.part("eagle-folded-gold");
    p.translate(3.45 + survey * 0.9 + brace.pitch * 0.85, -21.1 + survey * 0.6 + brace.load * 0.68);
    if (brace.load) p.scale(1, height / crouch);
    p.rotate(survey * 0.21 - 0.045 - brace.pitch * 0.88 + brace.load * 0.07);
    p.translate(-6, 14);
    p.part("eagle-perched-head");
    if (wear === "eagle-band" && p.has("eagle-band")) p.part("eagle-band");
    p.restore();
    return true;
  }
  function elephantSaddle(walk2, air) {
    return -62 - (1 - Math.cos(walk2 * 2)) * (1 - air) * 1.05 + air * 0.8;
  }
  function elephantToe(walk2, air, hipX, offset, hind) {
    const [step, lift, roll] = footfall(walk2 / (2 * Math.PI) + offset, ELEPHANT_STRIDE, 0.37, 8.7);
    return {
      x: hipX + step * (1 - air * 0.78) + air * (hind ? -9 : 13),
      y: lift - air * (hind ? 7.5 : 5.5),
      angle: roll * 0.19 + air * 0.13
    };
  }
  function rigElephant(p, t2, walk2, wear, trunkUp = 0, air = 0) {
    if (!hasAll(p, [
      "elephant-body",
      "elephant-head",
      "elephant-ear",
      "elephant-trunk",
      "elephant-trunk-mid",
      "elephant-trunk-tip",
      "elephant-leg",
      "elephant-hindleg",
      "elephant-calf",
      "elephant-foot"
    ])) return false;
    const bob = -62 - elephantSaddle(walk2, air);
    function leg(hipX, offset, hind) {
      const { x: toeX, y: toeY, angle } = elephantToe(walk2, air, hipX, offset, hind);
      const hipY = -30 - bob, ankleY = toeY - 4;
      const length = Math.max(17.4, Math.hypot(toeX - hipX, ankleY - hipY) / 2 + 0.02);
      const [kx, ky] = solveJoint(hipX, hipY, toeX, ankleY, length, length, hind ? -1 : 1);
      link(p, hind ? "elephant-hindleg" : "elephant-leg", hipX, hipY, kx, ky, 17, "down");
      link(p, "elephant-calf", kx, ky, toeX, ankleY, 15, "down");
      p.save();
      p.translate(toeX, toeY);
      p.rotate(angle);
      p.part("elephant-foot");
      p.restore();
    }
    p.dim(true);
    leg(-18, 0.5, true);
    leg(23, 0.69, false);
    p.dim(false);
    leg(-24, 0, true);
    leg(17, 0.19, false);
    p.save();
    p.translate(0, -bob);
    p.part("elephant-body");
    if (wear === "elephant-blanket" && p.has("elephant-blanket")) p.part("elephant-blanket");
    p.restore();
    p.save();
    p.translate(30, -50 - bob);
    p.rotate(Math.sin(walk2 - 0.8) * 0.051 * (1 - air) - trunkUp * 0.075);
    p.save();
    p.translate(12, 6);
    p.rotate(Math.sin(walk2 - 0.85) * 0.095 * (1 - air) - trunkUp * 0.67);
    p.part("elephant-trunk");
    p.translate(0, 13);
    p.rotate(Math.sin(walk2 - 1.45) * 0.115 - trunkUp * 0.84);
    p.part("elephant-trunk-mid");
    p.translate(-0.65, 13.45);
    p.rotate(Math.sin(walk2 - 2.05) * 0.16 - trunkUp * 1.13);
    p.part("elephant-trunk-tip");
    p.restore();
    p.part("elephant-head");
    if (wear === "elephant-headdress" && p.has("elephant-headdress")) p.part("elephant-headdress");
    const earFlick = Math.max(0, Math.sin(t2 * 1.85)) ** 6;
    p.save();
    p.translate(-4, -2);
    p.scale(1 - earFlick * 0.27, 1);
    p.rotate(-0.16 * earFlick + 0.035 * Math.sin(walk2 - 0.5));
    p.part("elephant-ear");
    p.restore();
    p.restore();
    return true;
  }
  function rigBoar(p, t2, charging, cycle = t2 * 14 / (2 * Math.PI), tilt = 0) {
    if (!hasAll(p, ["boar-body", "boar-leg"])) return false;
    const stride = cycle * 2 * Math.PI;
    const beat = Math.sin(stride);
    const bob = charging ? (1 - Math.cos(stride * 2)) * 0.86 : 0.45 * Math.sin(t2 * 2.9);
    const leg = (i) => {
      const x = BOAR_LEGS[i][0];
      const hoof = charging ? boarHoof(i, cycle, tilt) : { x: x + 0.55, y: 0 };
      const dx = hoof.x - x, dy = hoof.y + 14 + bob;
      p.save();
      p.translate(x, -14 - bob);
      p.rotate(-Math.atan2(dx, dy));
      p.scale(i > 1 ? 1.14 : 1, Math.hypot(dx, dy) / 14.5);
      p.part("boar-leg");
      p.restore();
    };
    p.dim(true);
    leg(1);
    leg(3);
    p.dim(false);
    leg(0);
    leg(2);
    p.save();
    p.translate(0, -bob);
    p.rotate(charging ? -0.035 + beat * 0.058 : -0.018 + 0.025 * Math.sin(t2 * 2.2));
    p.part("boar-body");
    p.restore();
    return true;
  }
  function eagleSeatPose(elapsed, seatBob, flap) {
    const t2 = Math.max(0, Math.min(1, elapsed / 0.58));
    const glide = t2 * t2 * (3 - 2 * t2);
    const arc = Math.sin(Math.PI * glide);
    const lift = -83 + Math.sin(flap) * 1.5;
    const fold = Math.max(0, Math.min(1, (t2 - 0.62) / 0.32));
    return {
      x: -16 - 16 * glide - 11 * arc,
      y: lift + (-38 + seatBob - lift) * glide - 9 * arc,
      scale: 1.15 - 0.15 * glide,
      fold: fold * fold * (3 - 2 * fold)
    };
  }

  // assets/scripts/actorStage.ts
  var TAU = Math.PI * 2;
  var ELEPHANT_SIZE = 0.95;
  var critterSize = (id) => id === "elephant" ? PLAYER_ART_SCALE * ELEPHANT_SIZE : 1.1;
  var limit = (value) => Math.max(0, Math.min(1, value));
  var smooth = (value) => {
    const k = limit(value);
    return k * k * (3 - 2 * k);
  };
  var turn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
  function crewMotion(s, motion) {
    var _a3;
    if (((_a3 = motion.crew) == null ? void 0 : _a3.sim) !== s) {
      motion.crew = { sim: s, samples: {}, boardings: {}, origins: {}, places: {}, eagleJoinedElephant: false };
    }
    return motion.crew;
  }
  function startActorBoarding(s, motion, id) {
    const crew = crewMotion(s, motion);
    delete crew.samples[id];
    if (id !== "elephant") delete crew.places[id];
    if (id === "cat" || id === "dog") {
      crew.boardings[id] = startBoarding(s, id);
    } else {
      crew.origins[id] = pickupOrigin(s, id);
      if (id === "elephant") motion.elephantPilot = void 0;
      else {
        motion.eagleLanding = void 0;
        crew.eagleJoinedElephant = s.ridingElephant;
      }
    }
  }
  function attach(parent, local) {
    const c = Math.cos(parent.angle) * parent.scale, sn = Math.sin(parent.angle) * parent.scale;
    return {
      x: parent.x + c * local.x - sn * local.y,
      y: parent.y + sn * local.x + c * local.y,
      angle: parent.angle + local.angle,
      scale: parent.scale * local.scale
    };
  }
  function changeSeat(s, frame2, motion, id, place, target) {
    const crew = crewMotion(s, motion), time = ridePresentationTime(s);
    let transfer = crew.places[id];
    if (!transfer || transfer.place !== place) {
      const last2 = transfer && crew.samples[id];
      transfer = crew.places[id] = { place, start: time };
      if (last2 && time >= last2.time && time - last2.time < 0.15) {
        const dt = time - last2.time;
        const source = bikeSpace(s, frame2, last2.x + last2.vx * dt, last2.y + last2.vy * dt);
        transfer.from = {
          ...source,
          angle: turn(last2.angle + last2.spin * dt - frame2.angle),
          scale: last2.size / frame2.size,
          facing: last2.facing
        };
      }
    }
    if (!transfer.from) return { ...target, arc: 0 };
    const k = limit((time - transfer.start) / 0.34), e = smooth(k), from = transfer.from;
    if (k >= 1) {
      transfer.from = void 0;
      return { ...target, arc: 0 };
    }
    const arc = 16 * k * k * (1 - k) * (1 - k);
    return {
      x: from.x + (target.x - from.x) * e,
      y: from.y + (target.y - from.y) * e - (id === "eagle" ? 15 : 9) * arc,
      angle: from.angle + turn(target.angle - from.angle) * e,
      scale: from.scale + (target.scale - from.scale) * e,
      facing: from.facing + (target.facing - from.facing) * e,
      arc
    };
  }
  function supportPose(s, frame2, motion, pose) {
    var _a3, _b, _c, _d;
    const time = ridePresentationTime(s);
    const ground = s.grounded && !s.falling;
    const pitch = ground ? Math.max(-0.78, Math.min(0.78, turn(frame2.angle))) : 0;
    const downhill = ground ? (_a3 = pose.downhill) != null ? _a3 : 0 : 0;
    const balance = !ground ? 0 : s.ridingElephant ? 0.48 * Math.sin(motion.elephantWalk - 0.42) : 0.72 * Math.sin(motion.wheelA * 0.34 - 0.52) + 0.28 * Math.sin(motion.wheelA * 0.69 - 0.36);
    let support = motion.support;
    if (!support || support.sim !== s || time < support.time || time - support.time > 0.24) {
      support = motion.support = { sim: s, time, pitch, downhill, balance, load: pose.absorb };
    } else if (time > support.time) {
      const dt = time - support.time;
      support.time = time;
      support.pitch += (pitch - support.pitch) * -Math.expm1(-32 * dt);
      const settle = -Math.expm1(-15 * dt);
      support.downhill += (downhill - support.downhill) * settle;
      support.balance += (balance - support.balance) * settle;
      support.load = pose.absorb;
    }
    let duck = 0;
    if (ground && !s.bridgeDeck && !s.flying && ((_b = s.map.bridges) == null ? void 0 : _b.length)) {
      const x = s.x + s.speedNow * ((_c = s.renderAheadSec) != null ? _c : 0);
      const vine = s.map.obstacles.find((o) => o.vineTopY !== void 0 && !o.hit && Math.abs(x - o.x) < 150);
      if (vine) duck = smooth(limit((150 - Math.abs(x - vine.x)) / 105));
    }
    return {
      ...pose,
      tuck: Math.max(pose.tuck, 0.76 * duck),
      look: ((_d = pose.look) != null ? _d : 0) * (1 - duck),
      downhill: support.downhill,
      balance: support.balance,
      supportPitch: support.pitch
    };
  }
  function weightedBrace(brace, amount) {
    if (!brace || amount <= 0) return;
    return amount >= 1 ? brace : { pitch: brace.pitch * amount, load: brace.load * amount };
  }
  function drawMotor(p, s, motion, chassisY, load, night) {
    var _a3;
    const wheelA = motion.wheelA, exposure = wheelExposure(motion.wheelSweep);
    if (night > 0.01 && p.has("fx-headlamp")) {
      const lamp = bikeGeometry(s.bike.id).lamp;
      p.save();
      p.translate(lamp[0], chassisY + lamp[1]);
      p.scale(3, 3);
      (_a3 = p.fade) == null ? void 0 : _a3.call(p, night);
      p.part("fx-headlamp");
      p.restore();
    }
    if (!rigBike(p, { id: s.bike.id, wheelA, exposure, bob: chassisY - load * 4.5, compress: load })) {
      drawBike(p.vec, { color: s.bike.color, id: s.bike.id, wheelA, exposure, bob: chassisY });
    }
  }
  function drawPilot(p, x, y, pose) {
    if (!rigRider(p, x, y, pose)) drawRider(p.vec, x, y, pose);
  }
  function rememberSeat(s, frame2, motion, animal, x, y, angle, size, fold = 0, spring = 0, brace, facing = 1) {
    var _a3, _b, _c, _d;
    const at = ridePoint(frame2, x, y);
    x = s.x + s.speedNow * ((_a3 = s.renderAheadSec) != null ? _a3 : 0) + at.x;
    y = s.y + at.y;
    angle += frame2.angle;
    size *= frame2.size;
    const samples = crewMotion(s, motion).samples;
    const previous = samples[animal];
    const time = s.time + ((_b = s.renderAheadSec) != null ? _b : 0);
    const pitch = (_c = brace == null ? void 0 : brace.pitch) != null ? _c : 0, load = (_d = brace == null ? void 0 : brace.load) != null ? _d : 0;
    if (!previous || previous.animal !== animal || time < previous.time) {
      motion.seatSample = samples[animal] = { animal, x, y, angle, size, time, vx: s.speedNow, vy: s.vy, spin: 0, fold, spring, pitch, load, facing };
      return;
    }
    const dt = time - previous.time;
    if (dt > 1e-5 && dt < 0.15) {
      previous.vx = (x - previous.x) / dt;
      previous.vy = (y - previous.y) / dt;
      previous.spin = turn(angle - previous.angle) / dt;
    }
    previous.x = x;
    previous.y = y;
    previous.angle = angle;
    previous.size = size;
    previous.time = time;
    previous.fold = fold;
    previous.spring = spring;
    previous.pitch = pitch;
    previous.load = load;
    previous.facing = facing;
    motion.seatSample = previous;
  }
  function petPose(p, animal, time, wear, wind, spring, gait, jump, brace) {
    var _a3, _b;
    if (spring < 1) {
      p.save();
      (_a3 = p.fade) == null ? void 0 : _a3.call(p, 1 - spring);
      if (animal === "cat") {
        if (!rigCat(p, time, "sit", wear, wind, void 0, void 0, brace)) drawCat(p.vec, time, "basket", wear, wind);
      } else if (!rigDog(p, time, "sit", wear, wind, void 0, void 0, brace)) drawDog(p.vec, time, "seat", wear, wind);
      p.restore();
    }
    if (spring > 0) {
      p.save();
      (_b = p.fade) == null ? void 0 : _b.call(p, spring);
      if (animal === "cat") {
        if (!rigCat(p, time, "run", wear, wind, gait, jump)) drawCat(p.vec, time, "leap", wear, wind);
      } else if (!rigDog(p, time, "run", wear, wind, gait, jump)) drawDog(p.vec, time, "run", wear, wind);
      p.restore();
    }
  }
  function passenger(p, s, frame2, motion, animal, wear, chassisY, target = passengerSeat(animal, chassisY, ((_a3) => (_a3 = s.bike) == null ? void 0 : _a3.id)())) {
    var _a4, _b, _c;
    const hop = (_b = crewMotion(s, motion).boardings[animal]) != null ? _b : ((_a4 = motion.hopIn) == null ? void 0 : _a4.animal) === animal ? motion.hopIn : null;
    const k = hop ? limit((ridePresentationTime(s) - hop.startedAt) / HOP_SECONDS) : 1;
    const regular = passengerSeat(animal, chassisY, (_c = s.bike) == null ? void 0 : _c.id);
    let landing = target;
    if (hop && k < 1) {
      const leap = boardingPose(s, frame2, hop, chassisY), e = smooth(k);
      landing = {
        x: leap.x + (target.x - regular.x) * e,
        y: leap.y + (target.y - regular.y) * e,
        angle: leap.angle + target.angle * e,
        scale: leap.scale + (target.scale - regular.scale) * e
      };
    }
    const seat = changeSeat(s, frame2, motion, animal, s.ridingElephant ? "elephant" : "bike", { ...landing, facing: 1 });
    const spring = smooth((k - 0.07) / 0.13) * smooth((0.85 - k) / 0.15);
    const gather = smooth(1 - k / 0.2);
    const brace = weightedBrace(motion.support, smooth((k - 0.7) / 0.3));
    rememberSeat(s, frame2, motion, animal, seat.x, seat.y, seat.angle, seat.scale, 0, spring, brace);
    p.save();
    p.translate(seat.x, seat.y);
    p.rotate(seat.angle);
    p.scale(-seat.scale * (1 + 0.075 * gather), seat.scale * (1 - 0.19 * gather));
    petPose(p, animal, motion.time, wear, Math.min(1, s.speedNow / 700) * smooth(k), spring, void 0, k, brace);
    p.restore();
  }
  function eagle(p, time, phase, wear, perched, fold = 0, brace) {
    if (!(perched ? rigEaglePerched(p, time, wear, brace) : rigEagle(p, phase, wear, fold))) drawEagle(p.vec, time, phase, wear, perched);
  }
  function foldingEagle(p, time, phase, wear, fold, brace) {
    var _a3, _b;
    const perched = smooth((fold - 0.62) / 0.28);
    if (perched < 1) {
      p.save();
      (_a3 = p.fade) == null ? void 0 : _a3.call(p, 1 - perched);
      eagle(p, time, phase, wear, false, fold);
      p.restore();
    }
    if (perched > 0) {
      p.save();
      (_b = p.fade) == null ? void 0 : _b.call(p, perched);
      eagle(p, time, phase, wear, true, fold, brace);
      p.restore();
    }
  }
  function drawEagleStump(p, x, groundY, grade) {
    p.save();
    p.translate(x, groundY - 18);
    p.rotate(grade * 0.42);
    p.translate(0, 22);
    p.scale(-1, 1);
    if (p.has("prop-stump")) p.part("prop-stump");
    else {
      const a = p.vec;
      a.beginPath();
      a.moveTo(-9, 0);
      a.lineTo(-8, -22);
      a.lineTo(8, -22);
      a.lineTo(10, 0);
      a.closePath();
      a.setFill("#6b4934");
      a.fill();
      a.beginPath();
      a.ellipse(0, -22, 8, 3, 0);
      a.setFill("#ad875b");
      a.fill();
    }
    p.restore();
  }
  function basket(p, chassisY, bikeId) {
    const at = bikeGeometry(bikeId).basket;
    p.save();
    p.translate(at[0], chassisY + at[1]);
    if (p.has("bike-basket")) p.part("bike-basket");
    else {
      const a = p.vec;
      a.beginPath();
      a.moveTo(16, -43);
      a.quadraticCurveTo(27, -41, 40, -45);
      a.lineTo(37, -33);
      a.quadraticCurveTo(28, -30, 19, -32);
      a.closePath();
      a.setFill("#c0925a");
      a.fill();
      a.setStroke("#76593f", 1.4);
      a.stroke();
    }
    p.restore();
  }
  function startEaglePerch(s, frame2, motion) {
    var _a3, _b, _c, _d, _e;
    const now = s.time + ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
    const last2 = crewMotion(s, motion).samples.eagle;
    const dt = last2 ? Math.min(0.1, Math.max(0, now - last2.time)) : 0;
    const airborne = eagleSeatPose(0, 0, eagleWingPhase(motion.time)), at = ridePoint(frame2, airborne.x, airborne.y);
    const x = last2 ? last2.x + last2.vx * dt : s.x + at.x, y = last2 ? last2.y + last2.vy * dt : s.y + at.y;
    motion.eagleLanding = {
      start: now,
      last: now,
      x,
      y,
      vx: (_b = last2 == null ? void 0 : last2.vx) != null ? _b : s.speedNow,
      vy: (_c = last2 == null ? void 0 : last2.vy) != null ? _c : s.vy,
      angle: (_d = last2 == null ? void 0 : last2.angle) != null ? _d : frame2.angle,
      size: (_e = last2 == null ? void 0 : last2.size) != null ? _e : frame2.size * airborne.scale,
      rackAngle: turn(frame2.angle),
      progress: 0
    };
  }
  function perchPose(s, frame2, motion, target, phase) {
    var _a3, _b;
    const glide = motion.eagleLanding;
    if (!glide || glide.progress >= 1) return { ...target, fold: 1 };
    const now = s.time + ((_a3 = s.renderAheadSec) != null ? _a3 : 0), age = Math.max(0, now - glide.start);
    const dt = Math.max(0, Math.min(0.1, now - glide.last));
    glide.last = now;
    const steady = s.grounded || !s.holding && Math.abs(turn(s.flipAngle * Math.PI / 180)) < 0.1;
    if (age > 0.2) glide.progress = limit(glide.progress + dt * (steady ? 1 / 0.36 : -1 / 0.23));
    const dock = smooth(glide.progress), gather = smooth(age / 0.38);
    glide.rackAngle = dock > 0 ? glide.rackAngle + turn(frame2.angle - glide.rackAngle) : turn(frame2.angle);
    const coastX = glide.x + glide.vx * age, coastY = glide.y + glide.vy * age;
    const riderX = s.x + s.speedNow * ((_b = s.renderAheadSec) != null ? _b : 0);
    const chaseX = riderX - 49, chaseY = rideRenderY(s) - 83 + Math.sin(phase) * 1.9;
    const hover = bikeSpace(s, frame2, coastX + (chaseX - coastX) * gather, coastY + (chaseY - coastY) * gather);
    const level = glide.angle * (1 - gather);
    return {
      x: hover.x + (target.x - hover.x) * dock,
      y: hover.y + (target.y - hover.y) * dock,
      angle: level + (glide.rackAngle + target.angle - level) * dock - frame2.angle,
      scale: glide.size / frame2.size + (target.scale - glide.size / frame2.size) * dock,
      facing: 1 + (target.facing - 1) * dock,
      fold: smooth((dock - 0.28) / 0.65)
    };
  }
  function facingWidth(facing) {
    return (facing < 0 ? -1 : 1) * Math.max(0.12, Math.abs(facing));
  }
  function seatedEagle(p, s, frame2, motion, pilot, pose, chassisY, wear) {
    if (!s.hasAnimal("eagle") || s.flying) return;
    const shoulder = s.eagleOnShoulder;
    const destination = shoulder ? attach(pilot, { ...riderShoulder(0, 0, pose), angle: 0, scale: 0.92 }) : (() => {
      const back = bikeGeometry(s.bike.id).pillion;
      return { x: -32 + back[0], y: chassisY - 38 + back[1], angle: 0, scale: 1 };
    })();
    const target = changeSeat(
      s,
      frame2,
      motion,
      "eagle",
      shoulder ? "shoulder" : "rack",
      { ...destination, facing: shoulder ? -1 : 1 }
    );
    const phase = eagleWingPhase(motion.time);
    let landing = perchPose(s, frame2, motion, target, phase);
    const crew = crewMotion(s, motion), origin = crew.origins.eagle;
    const k = limit((ridePresentationTime(s) - motion.eagleBoardAt) / 0.45);
    if (crew.eagleJoinedElephant && origin && k < 1) {
      const launch = bikeSpace(s, frame2, origin.x, origin.y - 20), e = smooth(k);
      const arc = 16 * k * k * (1 - k) * (1 - k);
      landing = {
        x: launch.x + (target.x - launch.x) * e,
        y: launch.y + (target.y - launch.y) * e - 26 * arc,
        angle: -turn(frame2.angle) * (1 - e) + target.angle * e,
        scale: 1.25 / frame2.size * (1 - e) + target.scale * e,
        facing: -1 + (target.facing + 1) * e,
        fold: 1 - 0.98 * arc
      };
    }
    const fold = Math.min(landing.fold, 1 - 0.4 * target.arc);
    const support = weightedBrace(motion.support, smooth(fold));
    const brace = support && landing.facing < 0 ? { pitch: -support.pitch, load: support.load } : support;
    rememberSeat(s, frame2, motion, "eagle", landing.x, landing.y, landing.angle, landing.scale, fold, 0, brace, landing.facing);
    p.save();
    p.translate(landing.x, landing.y);
    p.rotate(landing.angle);
    p.scale(landing.scale * facingWidth(landing.facing), landing.scale);
    foldingEagle(p, motion.time, phase, wear, fold, brace);
    p.restore();
  }
  function motorAndRider(p, s, frame2, motion, pose, wear, chassisY, night) {
    var _a3, _b, _c;
    const g = bikeGeometry(s.bike.id), [seatX, seatY] = g.hip;
    pose = { ...pose, reach: g };
    let pilot = { x: seatX, y: chassisY + seatY, angle: 0, scale: 1 };
    let leadX = 0, leadY = 0, motorAlpha = 1;
    const transfer = motion.elephantPilot, age = transfer ? ridePresentationTime(s) - transfer.time : 1;
    if (transfer && age >= 0 && age < 0.36) {
      const e = smooth(age / 0.36), arc = Math.sin(Math.PI * e);
      const from = bikeSpace(s, frame2, transfer.x + transfer.vx * age, transfer.y + transfer.vy * age);
      const c = Math.cos(frame2.angle) / frame2.size, sn = Math.sin(frame2.angle) / frame2.size;
      const lead = 45 * (1 - e), jump = 25 * arc, lift = -18 * arc;
      leadX = lead * c;
      leadY = -lead * sn;
      motorAlpha = smooth(age / 0.18);
      pilot = {
        x: from.x + (seatX + leadX - from.x) * e + c * jump + sn * lift,
        y: from.y + (seatY + chassisY + leadY - from.y) * e - sn * jump + c * lift,
        angle: turn(transfer.angle - frame2.angle) * (1 - e),
        scale: transfer.size / frame2.size + (1 - transfer.size / frame2.size) * e
      };
      pose = { ...pose, saddle: transfer.saddle * (1 - e), saddleRise: transfer.rise * (1 - e) };
    }
    const movingSeat = (animal) => {
      var _a4;
      const seat = passengerSeat(animal, chassisY, (_a4 = s.bike) == null ? void 0 : _a4.id);
      seat.x += leadX;
      seat.y += leadY;
      return seat;
    };
    if (s.hasAnimal("dog")) {
      if (p.has("bike-pillion")) {
        const back = bikeGeometry(s.bike.id).pillion;
        p.save();
        p.translate(leadX + back[0], chassisY + leadY + back[1]);
        (_a3 = p.fade) == null ? void 0 : _a3.call(p, motorAlpha);
        p.part("bike-pillion");
        p.restore();
      }
      passenger(p, s, frame2, motion, "dog", wear.dog, chassisY, movingSeat("dog"));
    }
    seatedEagle(p, s, frame2, motion, pilot, pose, chassisY, wear.eagle);
    p.save();
    (_b = p.fade) == null ? void 0 : _b.call(p, motorAlpha);
    p.translate(leadX, leadY);
    drawMotor(p, s, motion, chassisY, pose.absorb, night);
    p.restore();
    p.save();
    p.translate(pilot.x, pilot.y);
    p.rotate(pilot.angle);
    p.scale(pilot.scale, pilot.scale);
    drawPilot(p, 0, 0, pose);
    p.restore();
    if (s.hasAnimal("cat")) {
      passenger(p, s, frame2, motion, "cat", wear.cat, chassisY, movingSeat("cat"));
      p.save();
      p.translate(leadX, leadY);
      (_c = p.fade) == null ? void 0 : _c.call(p, motorAlpha);
      basket(p, chassisY, s.bike.id);
      p.restore();
    }
  }
  function elephantPlacement(s, frame2, motion, k, e) {
    var _a3, _b;
    let x = 0, y = 0, angle = 0;
    const origin = (_a3 = crewMotion(s, motion).origins.elephant) != null ? _a3 : motion.pickup;
    if (k < 1 && origin) {
      const renderX = s.x + s.speedNow * ((_b = s.renderAheadSec) != null ? _b : 0);
      const wx = origin.x + (renderX - origin.x) * e;
      const ground = bikeSpace(s, frame2, wx, s.groundY(wx) + 2 * (1 - e));
      const settle = smooth((k - 0.65) / 0.35);
      x = ground.x * (1 - settle);
      y = ground.y * (1 - settle);
      angle = turn(Math.atan(s.groundSlope(wx)) - frame2.angle) * (1 - settle);
    }
    const scale = 0.85 / PLAYER_ART_SCALE + (ELEPHANT_SIZE - 0.85 / PLAYER_ART_SCALE) * e;
    const gait = Math.sin(motion.time * 1.5) * 0.4 * (1 - e) + motion.elephantWalk * e;
    return { x, y, angle, scale, gait };
  }
  function elephantAndRider(p, s, frame2, motion, pose, wear, chassisY, night) {
    var _a3, _b, _c, _d, _e;
    const k = Math.max(0, Math.min(1, (ridePresentationTime(s) - motion.elephantBoardAt) / 0.32));
    const e = k * k * (3 - 2 * k), arc = Math.sin(k * Math.PI), air = (_a3 = pose.air) != null ? _a3 : 0;
    if (k < 1) {
      p.save();
      p.translate(-73 * e, 0);
      (_b = p.fade) == null ? void 0 : _b.call(p, Math.min(1, (1 - k) / 0.63));
      drawMotor(p, s, motion, chassisY, 0, night);
      p.restore();
    }
    const { x, y, angle, scale, gait } = elephantPlacement(s, frame2, motion, k, e);
    rememberSeat(s, frame2, motion, "elephant", x, y, angle, scale);
    p.save();
    p.translate(x, y);
    p.rotate(angle);
    p.scale(scale, scale);
    const up = Math.sin(Math.min(1, motion.trumpetT / 0.9) * Math.PI);
    if (!rigElephant(p, motion.time, gait, wear.elephant, up, air)) drawElephant(p.vec, motion.time, gait, wear.elephant);
    p.restore();
    const pilotSize = 1 + (scale - 1) * e, pilotAngle = angle * e;
    const saddle = elephantSaddle(gait, air), c = Math.cos(angle) * scale, sn = Math.sin(angle) * scale;
    const saddleX = x - 6 * c - saddle * sn, saddleY = y - 6 * sn + saddle * c;
    const [seatX, seatY] = bikeGeometry(s.bike.id).hip;
    const hipX = seatX + (saddleX - seatX) * e - Math.sin(frame2.angle) * 10 * arc;
    const hipY = (seatY + chassisY) * (1 - e) + saddleY * e - Math.cos(frame2.angle) * 10 * arc;
    const hip = ridePoint(frame2, hipX, hipY);
    const time = s.time + ((_c = s.renderAheadSec) != null ? _c : 0), wx = s.x + s.speedNow * ((_d = s.renderAheadSec) != null ? _d : 0) + hip.x, wy = s.y + hip.y;
    const pilot = motion.elephantPilot;
    if (pilot && time > pilot.time && time - pilot.time < 0.15) {
      const dt = time - pilot.time;
      pilot.vx = (wx - pilot.x) / dt;
      pilot.vy = (wy - pilot.y) / dt;
    }
    const rise = Math.sin(gait * 2) * (1 - air) * e;
    const next = (_e = motion.elephantPilot) != null ? _e : { time, x: wx, y: wy, vx: s.speedNow, vy: s.vy, angle: frame2.angle, size: 1, saddle: e, rise };
    next.x = wx;
    next.y = wy;
    next.time = time;
    next.angle = frame2.angle + pilotAngle;
    next.size = frame2.size * pilotSize;
    next.saddle = e;
    next.rise = rise;
    motion.elephantPilot = next;
    const rider = { ...pose, mode: "elephant", saddle: e, saddleRise: rise, lean: pose.lean + arc * 0.35, reach: bikeGeometry(s.bike.id) };
    const pilotSeat = { x: hipX, y: hipY, angle: pilotAngle, scale: pilotSize };
    const back = { x, y, angle, scale };
    if (s.hasAnimal("dog")) {
      const haunch = attach(back, { x: -25, y: saddle + 0.8, angle: 0, scale: 0.9 });
      passenger(p, s, frame2, motion, "dog", wear.dog, chassisY, haunch);
    }
    seatedEagle(p, s, frame2, motion, pilotSeat, rider, chassisY, wear.eagle);
    p.save();
    p.translate(hipX, hipY);
    p.rotate(pilotAngle);
    p.scale(pilotSize, pilotSize);
    drawPilot(p, 0, 0, rider);
    p.restore();
    if (s.hasAnimal("cat")) {
      const neck = attach(back, { x: 23, y: saddle - 4, angle: 0, scale: 0.84 });
      passenger(p, s, frame2, motion, "cat", wear.cat, chassisY, neck);
    }
  }
  function drawRideGroundShadow(p, s, frame2, motion, screenX, cameraY, air) {
    var _a3, _b;
    if (s.falling) return;
    const center = s.x + s.speedNow * ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
    function footprint(localX, localY, radiusY, width, height, opacity, reach, lead = 0) {
      if (opacity < 0.01) return;
      const at = ridePoint(frame2, localX, localY), wx = center + at.x + lead;
      const footY = s.y + at.y + radiusY;
      const deck = mapBridgeDeckAt(s.map, wx);
      let support = bankFootprint(s.map.gaps, wx, width);
      let y = trackSurface(s, support.x), grade = s.groundSlope(support.x);
      if (deck && (s.bridgeDeck === deck || footY <= bridgeDeckY(deck, wx) + 2)) {
        const left = Math.max(deck.x, wx - width), right = Math.min(deck.endX, wx + width);
        support = { x: (left + right) / 2, half: (right - left) / 2 };
        y = bridgeDeckY(deck, support.x);
        grade = bridgeDeckSlope(deck);
      }
      if (support.half < 1) return;
      const x = support.x, clearance = Math.max(0, y - footY);
      const closeness = 1 - smooth(clearance / reach);
      drawContactShade(
        p,
        screenX + x - center,
        y - cameraY + 1.3,
        Math.atan(grade),
        support.half,
        height + (1 - closeness) * 1.5,
        opacity * closeness * support.half / width
      );
    }
    if (s.ridingElephant) {
      let foot2 = function(hipX, offset, hind, strength) {
        const toe = elephantToe(body.gait, air, hipX, offset, hind);
        footprint(body.x + toe.x * c - toe.y * sn, body.y + toe.x * sn + toe.y * c, 0, 11, 2.8, strength, 38);
      };
      var foot = foot2;
      const k = limit((ridePresentationTime(s) - motion.elephantBoardAt) / 0.32), e = smooth(k);
      const body = elephantPlacement(s, frame2, motion, k, e), c = Math.cos(body.angle) * body.scale, sn = Math.sin(body.angle) * body.scale;
      footprint(body.x, body.y, 0, 46, 4.4, 0.29, 185);
      foot2(-18, 0.5, true, 0.26);
      foot2(23, 0.69, false, 0.26);
      foot2(-24, 0, true, 0.5);
      foot2(17, 0.19, false, 0.5);
    } else {
      const transfer = motion.elephantPilot;
      const age = transfer ? s.time + ((_b = s.renderAheadSec) != null ? _b : 0) - transfer.time : 1;
      const lead = age >= 0 && age < 0.36 ? 45 * (1 - smooth(age / 0.36)) : 0;
      const show = lead ? smooth(age / 0.18) : 1;
      footprint(0, 0, 0, 44, 4.2, 0.27 * show, 230, lead);
      const g = bikeGeometry(s.bike.id);
      for (const axle of [g.rear, g.front]) {
        footprint(axle, -g.tyre, g.tyre * frame2.size, 11.5, 2.7, 0.52 * show, 48, lead);
      }
    }
  }
  function drawSling(p, x, y, chassisY, tension, bikeId) {
    const a = p.vec, slack = (1 - tension) * 8, g = bikeGeometry(bikeId);
    for (const [rackX, rackY] of [[-32 + g.pillion[0], -36 + g.pillion[1]], [8 + g.hip[0] + 10, -33 + g.hip[1] + 40]]) {
      a.beginPath();
      a.moveTo(x, y);
      a.quadraticCurveTo((x + rackX) / 2 - 1, (y + rackY + chassisY) / 2 + slack, rackX, rackY + chassisY);
      a.setStroke("#513b2b", 1.65);
      a.stroke();
    }
  }
  function drawRideActors(p, s, frame2, motion, pose, wear, night = 0) {
    var _a3, _b, _c, _d;
    const chassisY = chassisPosition(motion.wheelA, s.grounded, pose.absorb);
    pose = supportPose(s, frame2, motion, pose);
    if (s.ridingElephant) {
      elephantAndRider(p, s, frame2, motion, pose, wear, chassisY, night);
      return;
    }
    if (s.flying) {
      const phase = eagleWingPhase(motion.time), lift = eagleSeatPose(0, 0, phase);
      const k = limit((ridePresentationTime(s) - motion.eagleBoardAt) / 0.43), e = smooth(k);
      const origin = (_a3 = crewMotion(s, motion).origins.eagle) != null ? _a3 : motion.pickup;
      const from = k < 1 && origin ? bikeSpace(s, frame2, origin.x, origin.y - 20) : lift;
      const x = from.x * (1 - e) + lift.x * e, y = from.y * (1 - e) + lift.y * e - 10 * Math.sin(Math.PI * e);
      const angle = -turn(frame2.angle) * (1 - e);
      const size = 1.25 / frame2.size * (1 - e) + lift.scale * e, fold = 1 - smooth(k / 0.39);
      rememberSeat(s, frame2, motion, "eagle", x, y, angle, size, fold);
      if (e > 0.5) {
        p.save();
        (_b = p.fade) == null ? void 0 : _b.call(p, smooth((e - 0.5) / 0.5));
        drawSling(p, x, y + 1.2, chassisY, e, s.bike.id);
        p.restore();
      }
      const facing = smooth((k - 0.09) / 0.48), width = 0.52 + 0.48 * Math.abs(Math.cos(Math.PI * facing));
      p.save();
      p.translate(x, y);
      p.rotate(angle);
      p.scale(size * width, size);
      if (facing < 1) {
        p.save();
        (_c = p.fade) == null ? void 0 : _c.call(p, 1 - facing);
        p.scale(-1, 1);
        foldingEagle(p, motion.time, phase, wear.eagle, fold);
        p.restore();
      }
      if (facing > 0) {
        p.save();
        (_d = p.fade) == null ? void 0 : _d.call(p, facing);
        foldingEagle(p, motion.time, phase, wear.eagle, fold);
        p.restore();
      }
      p.restore();
    }
    motorAndRider(p, s, frame2, motion, pose, wear, chassisY, night);
  }
  function leavingAnimal(s, frame2, motion, id, load) {
    var _a3, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n;
    const time = s.time + ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
    const prior = crewMotion(s, motion).samples[id];
    const last2 = prior && prior.animal === id && time >= prior.time && time - prior.time < 0.15 ? prior : void 0;
    const bodyY = chassisPosition(motion.wheelA, s.grounded, load);
    const activeHop = id === "cat" || id === "dog" ? crewMotion(s, motion).boardings[id] : void 0;
    const hop = !last2 ? activeHop != null ? activeHop : ((_b = motion.hopIn) == null ? void 0 : _b.animal) === id ? motion.hopIn : null : null;
    const launch = hop ? boardingPose(s, frame2, hop, bodyY) : void 0;
    const local = id === "eagle" ? eagleSeatPose(time - motion.eaglePerchedAt, bodyY, eagleWingPhase(motion.time)) : id === "elephant" ? { x: 0, y: 0, scale: ELEPHANT_SIZE } : launch != null ? launch : passengerSeat(id, bodyY, (_c = s.bike) == null ? void 0 : _c.id);
    const point = ridePoint(frame2, local.x, local.y);
    const gathered = hop ? smooth((time - hop.startedAt) / HOP_SECONDS) : 1;
    const vx = (_d = last2 == null ? void 0 : last2.vx) != null ? _d : s.speedNow * gathered, vy = (_e = last2 == null ? void 0 : last2.vy) != null ? _e : s.vy * gathered;
    const dt = last2 ? time - last2.time : 0, spin = (_f = last2 == null ? void 0 : last2.spin) != null ? _f : 0;
    const x = last2 ? last2.x + vx * dt : s.x + point.x;
    const y = last2 ? last2.y + vy * dt : s.y + point.y;
    return {
      animal: id,
      x,
      y,
      vx,
      vy,
      g: id === "eagle" ? 0 : id === "elephant" ? 1400 : 1200,
      grade: ((_h = last2 == null ? void 0 : last2.angle) != null ? _h : frame2.angle + ((_g = launch == null ? void 0 : launch.angle) != null ? _g : 0)) + spin * dt,
      life: 1.65,
      gait: id === "elephant" ? motion.elephantWalk : 0,
      grounded: id === "elephant" && s.grounded,
      release: {
        time,
        age: 0,
        startVx: vx,
        startVy: vy,
        wind: Math.min(1, s.speedNow / 700),
        size: (_i = last2 == null ? void 0 : last2.size) != null ? _i : frame2.size * local.scale,
        fold: (_j = last2 == null ? void 0 : last2.fold) != null ? _j : 0,
        spring: (_k = last2 == null ? void 0 : last2.spring) != null ? _k : 0,
        pitch: (_l = last2 == null ? void 0 : last2.pitch) != null ? _l : 0,
        load: (_m = last2 == null ? void 0 : last2.load) != null ? _m : 0,
        facing: (_n = last2 == null ? void 0 : last2.facing) != null ? _n : 1,
        angularSpeed: spin,
        flightSpeed: s.speedNow * 1.28,
        touchedGround: false
      }
    };
  }
  function strideAdvance(speed, dt, grade, size, stride) {
    return Math.abs(speed) * dt * TAU / (size * stride * Math.max(0.55, Math.cos(grade)));
  }
  function stepLeavingAnimal(s, r, dt) {
    var _a3, _b, _c, _d;
    const release = r.release;
    if (release) {
      const now = s.time + ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
      dt = Math.max(0, Math.min(0.1, now - release.time));
      release.time = now;
      if (dt === 0) return;
      release.age += dt;
      const k = smooth(release.age / (r.animal === "eagle" ? 0.29 : 0.24));
      if (r.animal === "eagle") {
        r.vx = release.startVx + (release.flightSpeed - release.startVx) * k;
        r.vy = release.startVy + (-260 - release.startVy) * k;
      } else if (r.animal === "elephant") {
        r.vx = release.startVx + (138 - release.startVx) * k;
      } else if (release.touchedGround) {
        const backwards = r.animal === "cat" ? -82 : -106;
        r.vx += (backwards - r.vx) * (1 - Math.exp(-dt * 12));
      } else {
        r.vx = release.startVx - 175 * k;
        r.vy -= 118 * (k - smooth((release.age - dt) / 0.24));
      }
    }
    r.x += r.vx * dt;
    r.life -= dt;
    r.y += r.vy * dt + (release ? 0.5 * r.g * dt * dt : 0);
    r.vy += r.g * dt;
    if (r.spin !== void 0 && !r.grounded) r.spin += dt * 11;
    const solid = !s.isGapAt(r.x);
    if (r.g && solid && (r.grounded || r.y >= s.groundY(r.x))) {
      r.y = s.groundY(r.x);
      r.vy = 0;
      r.grounded = true;
      if (release) release.touchedGround = true;
      if (r.spin !== void 0) {
        r.spin = 0;
        r.vx = 230;
      }
    } else {
      r.grounded = false;
    }
    const desiredAngle = r.grounded ? Math.atan(s.groundSlope(r.x)) : 0;
    if (release) {
      const angle = (_b = r.grade) != null ? _b : 0;
      const change = turn(desiredAngle - angle) * (1 - Math.exp(-dt * (r.grounded ? 15 : 8)));
      r.grade = angle + release.angularSpeed * dt + change * smooth(release.age / 0.14);
      release.angularSpeed *= Math.exp(-dt * 9);
    } else r.grade = desiredAngle;
    if (r.animal === "eagle" || r.animal === "boar") return;
    const stride = r.animal === "elephant" ? ELEPHANT_STRIDE : r.animal === "cat" ? CAT_STRIDE : DOG_STRIDE;
    const direction = Math.sign(r.vx) * (r.animal === "elephant" ? 1 : -1);
    const step = r.grounded ? direction * strideAdvance(r.vx, dt, (_c = r.grade) != null ? _c : 0, critterSize(r.animal), stride) : dt * 5;
    r.gait = ((_d = r.gait) != null ? _d : 0) + step;
  }
  function drawLeavingCompanion(p, r, time, wear) {
    var _a3, _b, _c, _d, _e, _f, _g;
    if (r.animal === "boar") return;
    const release = r.release;
    const k = release ? smooth(release.age / 0.19) : 1;
    const normalSize = r.animal === "eagle" ? 1.2 : critterSize(r.animal);
    const size = release ? release.size + (normalSize - release.size) * k : normalSize;
    p.save();
    p.rotate((_a3 = r.grade) != null ? _a3 : 0);
    p.scale(size, size);
    if (r.animal === "eagle") {
      const facing = (_b = release == null ? void 0 : release.facing) != null ? _b : 1;
      p.scale(facingWidth(facing + (1 - facing) * k), 1);
      foldingEagle(p, time, eagleWingPhase(time), wear, ((_c = release == null ? void 0 : release.fold) != null ? _c : 0) * (1 - k), weightedBrace(release, 1 - k));
    } else if (r.animal === "elephant") {
      if (!rigElephant(p, time, (_d = r.gait) != null ? _d : 0, wear)) drawElephant(p.vec, time, (_e = r.gait) != null ? _e : 0, wear);
    } else {
      p.scale(-1, 1);
      const stretched = ((_f = release == null ? void 0 : release.spring) != null ? _f : 0) * (1 - k) + k;
      petPose(
        p,
        r.animal,
        time,
        wear,
        ((_g = release == null ? void 0 : release.wind) != null ? _g : 0) * (1 - k),
        stretched,
        r.gait,
        !r.grounded && release ? Math.min(1, release.age / 0.33) : void 0,
        weightedBrace(release, 1 - k)
      );
    }
    p.restore();
  }
  function drawRideShield(p, time, dog) {
    var _a3, _b;
    const a = p.vec, pulse = 0.5 + 0.5 * Math.sin(time * 4.4), rx = dog ? 53 : 50;
    const color = dog ? "#f4c960" : "#98e6e1", light = dog ? "#fff0a9" : "#dcfffa";
    function edge(start, end, inset) {
      const mid = (start + end) * 0.5, ratio = 1 / Math.cos((end - start) * 0.5);
      const cx = -3, cy = -37, x = rx - inset, y = 52 - inset;
      a.moveTo(cx + x * Math.cos(start), cy + y * Math.sin(start));
      a.quadraticCurveTo(
        cx + x * Math.cos(mid) * ratio,
        cy + y * Math.sin(mid) * ratio,
        cx + x * Math.cos(end),
        cy + y * Math.sin(end)
      );
    }
    p.save();
    (_a3 = p.fade) == null ? void 0 : _a3.call(p, 0.22 + pulse * 0.1);
    a.beginPath();
    a.ellipse(-3, -37, rx, 52, 0);
    a.setStroke(color, 1.3);
    a.stroke();
    p.restore();
    p.save();
    (_b = p.fade) == null ? void 0 : _b.call(p, 0.78);
    a.beginPath();
    edge(-1.23, -0.42, 0);
    edge(-0.39, 0.19, 0);
    edge(1.95, 2.47, 0);
    a.setStroke(color, 2.1);
    a.stroke();
    a.beginPath();
    edge(-1.09, -0.72, 1.5);
    a.setStroke(light, 0.95);
    a.stroke();
    p.restore();
  }
  function drawPickupMarker(p, animal, x, tipY, opacity, zoom) {
    var _a3;
    if (opacity <= 0.01) return;
    const a = p.vec, ink = "#24453e", ivory = "#fff1c9";
    const size = 0.9 / Math.max(0.6, zoom);
    p.save();
    p.translate(x, tipY);
    p.scale(size, size);
    p.translate(0, -17);
    (_a3 = p.fade) == null ? void 0 : _a3.call(p, opacity);
    a.beginPath();
    a.moveTo(-4, 10);
    a.quadraticCurveTo(-14, 9, -14, -1);
    a.quadraticCurveTo(-14, -13, -2, -13);
    a.quadraticCurveTo(12, -15, 14, -4);
    a.quadraticCurveTo(17, 8, 5, 11);
    a.lineTo(0, 17);
    a.closePath();
    a.setFill(ink);
    a.fill();
    a.setStroke(ivory, 2);
    a.stroke();
    a.setFill(ivory);
    a.setStroke(ivory, 2.5);
    a.beginPath();
    if (animal === "cat") {
      for (const row of [-5, 2]) {
        a.moveTo(-6, row + 3);
        a.lineTo(0, row - 2);
        a.lineTo(6, row + 3);
      }
      a.stroke();
    } else if (animal === "dog") {
      a.moveTo(-7, -7);
      a.quadraticCurveTo(-3, -6, 0, -8);
      a.quadraticCurveTo(3, -6, 7, -7);
      a.lineTo(6, 0);
      a.quadraticCurveTo(5, 4, 0, 7);
      a.quadraticCurveTo(-6, 4, -7, -1);
      a.closePath();
      a.fill();
      a.beginPath();
      a.moveTo(0, -5);
      a.quadraticCurveTo(2, -4, 4, -5);
      a.lineTo(3, 0);
      a.lineTo(0, 4);
      a.closePath();
      a.setFill(ink);
      a.fill();
    } else if (animal === "eagle") {
      a.moveTo(-8, 5);
      a.quadraticCurveTo(-5, -7, 9, -8);
      a.quadraticCurveTo(8, -4, 3, -2);
      a.lineTo(7, -3);
      a.quadraticCurveTo(5, 1, 0, 2);
      a.lineTo(3, 2);
      a.quadraticCurveTo(-1, 5, -8, 5);
      a.closePath();
      a.fill();
    } else {
      a.moveTo(-8, 5);
      a.lineTo(-6, -1);
      a.lineTo(-1, -4);
      a.lineTo(1, -1);
      a.lineTo(-2, 1);
      a.lineTo(-2, 5);
      a.closePath();
      a.moveTo(1, 5);
      a.lineTo(2, 1);
      a.lineTo(5, -1);
      a.lineTo(8, 3);
      a.lineTo(7, 5);
      a.closePath();
      a.fill();
      a.beginPath();
      a.moveTo(-5, -6);
      a.lineTo(-7, -9);
      a.moveTo(3, -5);
      a.lineTo(6, -9);
      a.setStroke(ivory, 1.8);
      a.stroke();
    }
    p.restore();
  }
  var WAITING_ANIMAL = {
    cat: { shadow: 15, marker: 66 },
    dog: { shadow: 18, marker: 69 },
    eagle: { shadow: 14, marker: 83 },
    elephant: { shadow: 35, marker: 86 }
  };
  function drawRoadsideAnimal(p, s, a, scroll, cameraY, time, wear, zoom) {
    if (a.taken && a.k !== "eagle") return;
    const x = a.x - scroll, y = s.groundY(a.x) - cameraY, grade = Math.atan(s.groundSlope(a.x));
    const ahead = a.x - s.x, available = s.canPickAnimal(a.k);
    const style = WAITING_ANIMAL[a.k];
    drawWaysideShade(p, s, a.x, scroll, cameraY, style.shadow, a.k === "elephant" ? 4.4 : 2.8, 0.62);
    if (a.k === "eagle") {
      drawEagleStump(p, x, y, grade);
      if (a.taken) return;
    }
    p.save();
    p.translate(x, y + 2);
    if (a.k === "eagle") {
      p.translate(0, -20);
      p.scale(-1.25, 1.25);
      eagle(p, time, 0, wear, true);
    } else {
      p.rotate(grade);
      if (a.k === "elephant") {
        p.scale(0.85, 0.85);
        const stand = Math.sin(time * 1.5) * 0.4;
        if (!rigElephant(p, time, stand, wear)) drawElephant(p.vec, time, stand, wear);
      } else {
        const gather = available ? limit((122 - ahead) / 82) * smooth((ahead + 105) / 65) : 0;
        const size = a.k === "cat" ? 1.25 : 1.2;
        p.scale(-size * (1 + 0.075 * gather), size * (1 - 0.19 * gather));
        if (a.k === "cat") {
          if (!rigCat(p, time, "sit", wear)) drawCat(p.vec, time, "sit", wear);
        } else if (!rigDog(p, time, "sit", wear)) drawDog(p.vec, time, "sit", wear);
      }
    }
    p.restore();
    if (available && ahead > 40) {
      drawPickupMarker(p, a.k, x, y - style.marker + 17, limit((ahead - 40) / 84), zoom);
    }
  }

  // assets/scripts/trailStrata.ts
  var TILE = 384;
  var tiles = /* @__PURE__ */ new Map();
  function hash(index) {
    let h = Math.imul(index ^ index >>> 16, 73244475);
    h = Math.imul(h ^ h >>> 16, 73244475);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  }
  function noise2(x, step, salt) {
    const cell = Math.floor(x / step);
    const t2 = x / step - cell, smooth2 = t2 * t2 * (3 - 2 * t2);
    const a = hash(cell + salt);
    return a + (hash(cell + salt + 1) - a) * smooth2;
  }
  function makeTile(slot, zone) {
    const layers = Array.from({ length: 11 /* Count */ }, () => []);
    let sequence = Math.imul(slot, 1973) + 7381;
    const rnd = () => hash(++sequence);
    const wet = zone === "river" || zone === "terraces";
    function brush(ink, x2, z2, dx, dz, radius, bend, steps = 8) {
      const len = Math.hypot(dx, dz);
      if (len === 0) return;
      const nx = -dz / len, nz = dx / len;
      const phase = rnd() * Math.PI * 2;
      const top = [], bottom = [];
      for (let i = 0; i <= steps; i++) {
        const t2 = i / steps, swell = Math.sin(Math.PI * t2);
        const axis = swell * (bend + Math.sin(t2 * 8 + phase) * radius * 0.28);
        const half = swell ** 0.67 * radius;
        const l = axis - half * (0.63 + 0.65 * rnd()), r = axis + half * (0.63 + 0.65 * rnd());
        top.push([x2 + t2 * dx + l * nx, z2 + t2 * dz + l * nz]);
        bottom.push([x2 + t2 * dx + r * nx, z2 + t2 * dz + r * nz]);
      }
      layers[ink].push([...top, ...bottom.slice(1, -1).reverse()]);
    }
    function shale(x2, z2, size, thick, dip) {
      brush(2 /* Cool */, x2 - size * 0.13, z2 - thick / 4, size * 1.22, dip + thick * 0.38, thick * 0.7, 3);
      brush(0 /* Shade */, x2 + size * 0.08, z2 + thick * 0.17, size, dip, thick * 0.58, thick * 0.18);
      brush(4 /* Rock */, x2, z2, size, dip, thick * 0.42, -thick * 0.07);
      for (let j = 0; j < 7; j++) {
        const t2 = rnd() * 0.72, v = (rnd() - 0.5) * thick * 0.5;
        const extent = (0.08 + rnd() * 0.35) * size * (1 - t2);
        brush(
          j % 3 === 0 ? 5 /* Undercut */ : 3 /* Silt */,
          x2 + t2 * size,
          z2 + t2 * dip + v,
          extent,
          dip * extent / size + (rnd() - 0.55) * 3,
          1 + rnd() * 2.1,
          (rnd() - 0.5) * 3,
          4
        );
      }
      for (let j = 0; j < 3; j++) {
        const pos2 = 0.07 + j * 0.25 + rnd() * 0.1;
        brush(
          6 /* Light */,
          x2 + size * pos2,
          z2 + pos2 * dip - thick * (0.16 + rnd() * 0.22),
          (0.13 + rnd() * 0.13) * size,
          (0.1 + rnd() * 0.14) * dip,
          0.6 + rnd() * 0.9,
          -1.2,
          4
        );
      }
    }
    function cobble(x2, z2, size) {
      const h = size * (0.32 + 0.4 * rnd()), tilt = (rnd() - 0.6) * h * 0.6;
      const left = [x2 - size * 0.58, z2 + tilt];
      const top = [x2 - size * (0.04 + rnd() * 0.16), z2 - h * 0.55];
      const end = [x2 + size * 0.55, z2 - tilt];
      const foot = [x2 + size * 0.24, z2 + h * 0.42];
      layers[4 /* Rock */].push([
        left,
        [x2 - size * 0.4, z2 - h * 0.36],
        top,
        [x2 + size * 0.32, z2 - h * 0.4 - tilt],
        end,
        foot,
        [x2 - size * 0.22, z2 + h * 0.38]
      ]);
      layers[5 /* Undercut */].push([
        left,
        [x2 - size * 0.22, z2 + h * 0.18],
        [x2 + size * 0.27, z2 + h * 0.1 - tilt],
        end,
        foot,
        [x2 - size * 0.22, z2 + h * 0.38]
      ]);
      if (rnd() > 0.56) layers[6 /* Light */].push([
        [x2 - size * 0.4, z2 - h * 0.27],
        top,
        [x2 + size * 0.13, z2 - h * 0.46],
        [x2 - size * 0.14, z2 - h * 0.31]
      ]);
    }
    function gritPocket(x2, z2, size, dip, count) {
      for (let n = 0; n < count; n++) {
        const t2 = (rnd() + rnd()) * 0.5 - 0.5;
        const cx = x2 + t2 * size;
        const cy = z2 + t2 * dip + (rnd() - 0.5) * (6 + size * 0.16);
        const w = 0.7 + rnd() ** 2 * 4.3, h = w * (0.33 + 0.49 * rnd());
        layers[rnd() < 0.49 ? 8 /* Pore */ : 7 /* Grit */].push([
          [cx - w, cy + h * 0.31],
          [cx - w * 0.32, cy - h],
          [cx + w * 0.69, cy - h * 0.72],
          [cx + w, cy + h * 0.2],
          [cx + w * 0.13, cy + h * 0.72]
        ]);
      }
    }
    for (let band = 0; band < 6; band++) {
      const x2 = rnd() * TILE - 42, z2 = 38 + band * 55 + rnd() * 19;
      const size = 67 + rnd() * (wet ? 170 : 114);
      const dip = (rnd() - 0.82) * size * (wet ? 0.32 : 0.48);
      const thickness = 9 + rnd() * 23;
      brush(band % 3 === 0 ? 2 /* Cool */ : 1 /* Ochre */, x2, z2, size, dip, thickness, (rnd() - 0.5) * 15);
      brush(
        0 /* Shade */,
        x2 + rnd() * size * 0.3,
        z2 + thickness * 0.44,
        size * (0.48 + rnd() * 0.52),
        dip * 0.81,
        thickness * 0.53,
        (rnd() - 0.5) * 11
      );
      for (let j = 0; j < 4; j++) {
        const t2 = rnd() * 0.85;
        const len = 8 + rnd() * size * 0.34;
        brush(
          j % 2 === 0 ? 3 /* Silt */ : 1 /* Ochre */,
          x2 + t2 * size,
          z2 + t2 * dip + (rnd() - 0.5) * thickness * 1.7,
          len,
          len * dip / size,
          1.2 + rnd() * 3.5,
          rnd() * 2,
          4
        );
      }
    }
    const x = 14 + rnd() * (TILE - 100), z = 76 + rnd() * 79;
    if (zone === "river") {
      const bar = 95 + rnd() * 68, dip = -bar * 0.17;
      brush(3 /* Silt */, x - 26, z + 3, bar + 38, dip, 13, 2);
      for (let i = 0; i < 25; i++) {
        const t2 = (rnd() + rnd()) * 0.5, size = 3 + rnd() ** 2 * 17;
        cobble(x + t2 * bar, z + t2 * dip + (rnd() - 0.5) * 22, size);
      }
      gritPocket(x + bar / 2, z + dip / 2, bar * 1.4, dip, 34);
      shale(x - 32, z + 104, 112 + rnd() * 52, 10, -24);
    } else if (zone === "terraces") {
      for (let j = 0; j < 3; j++) {
        const offset = rnd() * 30;
        shale(x + offset, z + j * 8, 106 + rnd() * 87 - offset, 4 + rnd() * 3, -20 - rnd() * 12);
      }
      gritPocket(x + 61, z + 16, 125, -18, 20);
    } else if (zone === "temple") {
      const size = 93 + rnd() * 57;
      brush(1 /* Ochre */, x - 21, z, size + 44, -12, 33, -3);
      brush(4 /* Rock */, x, z, size, -16, 18, -4);
      gritPocket(x + size / 2, z - 8, size * 0.94, -14, 47);
      shale(x + rnd() * 65, z + 97, size * 0.84, 16, -12);
    } else {
      if (rnd() > (zone === "bamboo" ? 0.38 : 0.57)) {
        shale(x, z + 42, 93 + rnd() * 80, 12 + rnd() * 14, -24);
        gritPocket(x + 95, z + 30, 99, -20, 17);
      }
      const streaks = zone === "bamboo" ? 6 : 4;
      for (let j = 0; j < streaks; j++) {
        const sx = x + 18 + rnd() * 94, sz = 14 + rnd() * 19;
        const rise = 23 + rnd() * 52, drift = 8 + rnd() * 20;
        brush(j % 3 ? 1 /* Ochre */ : 2 /* Cool */, sx, sz, drift, rise, 2 + rnd() * 5, 3, 6);
      }
    }
    const roots = wet ? rnd() < 0.32 ? 1 : 0 : rnd() < 0.58 ? 1 : 0;
    for (let j = 0; j < roots; j++) {
      const sx = rnd() * TILE, side = rnd() < 0.5 ? 1 : -1, length = (wet ? 13 : 31) + rnd() * 30;
      const d = side * (11 + rnd() * 22), q = 0.4 + rnd() * 0.15;
      const nodes = [
        [sx, 5],
        [sx + d * 0.06, 12],
        [sx + d * 0.34, 9 + length * 0.36],
        [sx + d * 0.4, 10 + length * q],
        [sx + d * 0.7, 9 + length * 0.79],
        [sx + d, 9 + length]
      ];
      const width = 1.55 + rnd() * 1.1;
      const a = [], b = [];
      nodes.forEach(([rx, rz], i) => {
        const w = width * (1 - i / (nodes.length - 1));
        a.push([rx - w, rz]);
        b.push([rx + w, rz + w * 0.28]);
      });
      layers[9 /* Root */].push([...a, ...b.reverse()]);
      brush(10 /* RootLight */, sx - width * 0.48, 5, d * 0.34, 4 + length * 0.36, 0.65, -0.7, 5);
      const [fx, fz] = nodes[2];
      layers[9 /* Root */].push([
        [fx, fz - 2],
        [fx - side * 1.3, fz + 7],
        [fx - side * 6, fz + 14],
        [fx - side * 7.7, fz + 22],
        [fx - side * 4.7, fz + 14],
        [fx, fz + 8],
        [fx + side * 1.1, fz + 1]
      ]);
    }
    for (let i = 0; i < 4; i++) gritPocket(
      rnd() * TILE,
      23 + rnd() * 285,
      36 + rnd() * 79,
      -11 - rnd() * 11,
      7 + Math.floor(rnd() * 7)
    );
    for (let i = 0; i < 41; i++) {
      const cx = rnd() * TILE, cz = 14 + rnd() ** 1.25 * 360;
      const w = 1.3 + rnd() ** 1.6 * 9, v = (rnd() - 0.8) * w * 0.4;
      layers[i % 2 ? 0 /* Shade */ : 3 /* Silt */].push([
        [cx - w, cz - v],
        [cx - w * 0.31, cz - 0.8 - v * 0.2],
        [cx + w * 0.64, cz - 0.85 + v * 0.6],
        [cx + w, cz + v],
        [cx - w * 0.17, cz + 0.7]
      ]);
    }
    return { zone, pigments: layers.map((batch) => batch.map((poly2) => {
      let left = Infinity, right = -Infinity, shallowest = Infinity;
      const contour = [];
      let a = poly2[poly2.length - 1];
      for (const b of poly2) {
        left = Math.min(left, b[0]);
        right = Math.max(right, b[0]);
        shallowest = Math.min(shallowest, b[1]);
        const pieces = Math.ceil(Math.abs(b[0] - a[0]) / 22);
        for (let k = 1; k < pieces; k++) {
          const t2 = k / pieces;
          contour.push([a[0] + t2 * (b[0] - a[0]), a[1] + t2 * (b[1] - a[1])]);
        }
        contour.push(b);
        a = b;
      }
      for (const point of contour) point[1] = Math.max(4, point[1]);
      return { contour, left, right, shallowest: Math.max(4, shallowest) };
    })) };
  }
  function cut(polygon2, at, keepRight) {
    const out = [];
    let a = polygon2[polygon2.length - 1];
    for (const b of polygon2) {
      const inA = keepRight ? a[0] >= at : a[0] <= at;
      const inB = keepRight ? b[0] >= at : b[0] <= at;
      if (inA !== inB) out.push([at, a[1] + (b[1] - a[1]) * (at - a[0]) / (b[0] - a[0])]);
      if (inB) out.push(b);
      a = b;
    }
    return out;
  }
  function compound(p, marks, origin, start, end, ground, belowView) {
    const lo = start - origin, hi = end - origin;
    for (const mark of marks) {
      if (mark.right <= lo || mark.left >= hi) continue;
      if (belowView(origin + Math.max(lo, mark.left), origin + Math.min(hi, mark.right), mark.shallowest)) continue;
      let poly2 = mark.contour;
      if (mark.left < lo) poly2 = cut(poly2, lo, true);
      if (mark.right > hi && poly2.length) poly2 = cut(poly2, hi, false);
      if (poly2.length < 3) continue;
      const firstX = origin + poly2[0][0];
      p.moveTo(firstX, ground(firstX) + poly2[0][1]);
      for (let i = 1; i < poly2.length; i++) {
        const x = origin + poly2[i][0];
        p.lineTo(x, ground(x) + poly2[i][1]);
      }
      p.closePath();
    }
  }
  function drawCutbank(p, start, end, ground, zoneFor, light, deep, bottomY = Infinity) {
    if (end <= start) return;
    const climate = zoneFor((start + end) / 2);
    const wet = climate === "river" || climate === "terraces";
    const profile = [];
    function sample(x) {
      const pocket = noise2(x, 103, 11), coarse = noise2(x, 362, 70), grit = noise2(x, 19, 189);
      const humus = 3.5 + pocket ** 2 * (wet ? 13 : 21) + 3 * grit;
      const clay = humus + 14 + coarse ** 2 * 41 + noise2(x, 63, 31) * 17;
      profile.push({ x, y: ground(x), humus, clay, fringe: clay + 3 + 8 * grit });
    }
    sample(start);
    for (let x = (Math.floor(start / 9) + 1) * 9; x < end; x += 9) sample(x);
    sample(end);
    function strip(lower, color, scale = 1) {
      p.setFill(color);
      p.beginPath();
      p.moveTo(start, profile[0].y + 2);
      for (const v of profile) p.lineTo(v.x, v.y + 2);
      for (let i = profile.length - 1; i >= 0; i--) {
        const v = profile[i];
        p.lineTo(v.x, v.y + v[lower] * scale);
      }
      p.closePath();
      p.fill();
    }
    strip("fringe", `rgba(183,134,91,${wet ? 0.11 : 0.14})`);
    strip("clay", pigment(light, 0.12));
    strip("clay", pigment(light, 0.12), 0.76);
    strip("clay", pigment(light, 0.14), 0.48);
    strip("humus", pigment(deep, wet ? 0.38 : 0.31));
    const gridStart = Math.floor(start / 12) * 12;
    const surface = new Float64Array(Math.ceil((end - gridStart) / 12) + 2);
    for (let i = 0; i < surface.length; i++) surface[i] = ground(gridStart + i * 12);
    const heightAt = (x) => {
      const pos2 = (x - gridStart) / 12, i = Math.floor(pos2);
      return surface[i] + (surface[i + 1] - surface[i]) * (pos2 - i);
    };
    const belowView = (left, right, depth) => {
      if (bottomY === Infinity) return false;
      const last2 = Math.ceil((right - gridStart) / 12);
      for (let i = Math.floor((left - gridStart) / 12); i <= last2; i++) {
        if (surface[i] + depth <= bottomY) return false;
      }
      return true;
    };
    const active = [];
    for (let slot = Math.floor((start - TILE / 2) / TILE); slot * TILE < end + TILE / 2; slot++) {
      const origin = slot * TILE, zone = zoneFor(origin + TILE / 2);
      let tile = tiles.get(slot);
      if (!tile || tile.zone !== zone) {
        tile = makeTile(slot, zone);
        if (tiles.size >= 36) tiles.delete(tiles.keys().next().value);
        tiles.set(slot, tile);
      }
      active.push({ tile, origin });
    }
    const groups = /* @__PURE__ */ new Map();
    for (const entry of active) {
      const list = groups.get(entry.tile.zone);
      if (list) list.push(entry);
      else groups.set(entry.tile.zone, [entry]);
    }
    for (const [zone, group] of groups) {
      const colors = bankInks(zone, light, deep);
      for (let ink = 0; ink < 11 /* Count */; ink++) {
        p.beginPath();
        for (const { tile, origin } of group) {
          compound(p, tile.pigments[ink], origin, start, end, heightAt, belowView);
        }
        p.setFill(colors[ink]);
        p.fill();
      }
    }
  }
  function pigment(hex, opacity) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${opacity})`;
  }
  var mineral = {
    jungle: [[22, -3, -12], [-35, -9, -2], [-10, -4, 3]],
    bamboo: [[9, -9, -13], [-31, -15, 0], [-20, -9, 2]],
    terraces: [[19, 3, -8], [-39, -20, -13], [-10, -6, -2]],
    temple: [[18, -17, -16], [-31, -17, -2], [2, -17, -12]],
    river: [[4, -10, -12], [-39, -11, 3], [-16, -4, 7]]
  };
  function bankInks(zone, light, deep) {
    const n = parseInt(light.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
    const rgba = (delta, a) => `rgba(${Math.max(0, Math.min(255, r + delta[0]))},${Math.max(0, Math.min(255, g + delta[1]))},${Math.max(0, Math.min(255, b + delta[2]))},${a})`;
    const [oxide, silt, stone2] = mineral[zone];
    return [
      pigment(deep, 0.18),
      rgba(oxide, 0.16),
      rgba(silt, 0.21),
      rgba([18, 14, 9], 0.12),
      rgba(stone2, 0.35),
      pigment(deep, 0.32),
      rgba([36, 35, 25], 0.31),
      rgba([27, 27, 21], 0.38),
      pigment(deep, 0.58),
      pigment(deep, 0.83),
      rgba([17, 12, 4], 0.39)
    ];
  }

  // assets/scripts/bambooBridge.ts
  function stroke(p, color, width, x, y, endX, endY) {
    p.setStroke(color, width);
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(endX, endY);
    p.stroke();
  }
  function bridgeColors(tint) {
    return {
      shadow: tint("#454634"),
      bamboo: tint("#89784b"),
      light: tint("#c6aa6b"),
      joint: tint("#675739"),
      split: tint("#f2d399"),
      cord: tint("#a68c61"),
      far: tint("#797957"),
      top: tint("#bea775"),
      honey: tint("#ceb47f")
    };
  }
  function pole(p, colors, x, y, endX, endY, width) {
    const dx = endX - x, dy = endY - y;
    const length = Math.hypot(dx, dy);
    if (length < 1) return;
    p.save();
    p.translate(x, y);
    p.rotate(Math.atan2(dy, dx));
    const r = width / 2;
    p.setFill(colors.bamboo);
    p.beginPath();
    p.moveTo(0, -r);
    p.lineTo(length, -r * 0.78);
    p.lineTo(length, r * 0.78);
    p.lineTo(0, r);
    p.closePath();
    p.fill();
    stroke(p, colors.shadow, 1.1, 0, r - 0.7, length, r * 0.78 - 0.6);
    stroke(p, colors.light, 0.85, 1, -r + 0.8, length - 1, -r * 0.78 + 0.7);
    p.setStroke(colors.joint, 1.5);
    p.beginPath();
    for (let at = 14; at < length - 2; at += 26) {
      const radius = r * (1 - 0.22 * at / length);
      p.moveTo(at - 0.6, -radius);
      p.quadraticCurveTo(at + 1, 0, at, radius);
    }
    p.stroke();
    p.restore();
  }
  function lashing(p, colors, x, y, width) {
    p.setStroke(colors.joint, 4.7);
    p.beginPath();
    p.moveTo(x - width, y + 1);
    p.lineTo(x + width, y - 1);
    p.stroke();
    p.setStroke(colors.cord, 1.1);
    p.beginPath();
    for (const offset of [-1.65, 0.35, 2.25]) {
      p.moveTo(x - width, y + offset + 1);
      p.quadraticCurveTo(x - 1.4, y + offset + 0.3, x + width, y + offset - 1.25);
    }
    p.stroke();
  }
  function trestle(p, colors, sim, deck, x) {
    const surface = bridgeDeckY(deck, x), foot = sim.groundY(x - 6);
    stroke(p, colors.far, 4.5, x + 8, surface + 5, x + 17, sim.groundY(x + 17) - 5);
    pole(p, colors, x - 6, foot + 1, x, surface + 4, 6.3);
    pole(p, colors, x - 1.2, surface + 37, x - 25, bridgeDeckY(deck, x - 25) + 7, 4.5);
    pole(p, colors, x - 1.2, surface + 37, x + 27, bridgeDeckY(deck, x + 27) + 7, 4.5);
    lashing(p, colors, x - 1.2, surface + 35, 3.6);
  }
  function deckArt(p, sim, deck, colors, brokenLeft) {
    const length = deck.endX - deck.x, slope = (deck.endY - deck.y) / length;
    const pierInset = Math.min(44, length * 0.22);
    const span = length - 2 * pierInset, bays = Math.max(1, Math.ceil(span / 174));
    const pierAt = (i) => pierInset + span * i / bays + Math.sin(Math.PI * i / bays) * Math.min(38, span * 0.11);
    for (let i = 0; i <= bays; i++) trestle(p, colors, sim, deck, deck.x + pierAt(i));
    p.save();
    p.translate(deck.x, deck.y);
    p.rotate(Math.atan(slope));
    const end = Math.hypot(length, deck.endY - deck.y);
    const left = brokenLeft ? 24 : 12, right = end - (brokenLeft ? 12 : 24);
    const railBays = Math.max(1, Math.ceil((right - left) / 122));
    p.setStroke(colors.far, 2.7);
    p.beginPath();
    for (let i = 0; i <= railBays; i++) {
      const x = left + (right - left) * i / railBays;
      p.moveTo(x, -3.4);
      p.lineTo(x - 1, -20);
    }
    p.stroke();
    p.setStroke(colors.cord, 1.55);
    p.beginPath();
    p.moveTo(left - 1, -18.2);
    for (let i = 0; i < railBays; i++) {
      const x = left + (right - left) * i / railBays, next = left + (right - left) * (i + 1) / railBays;
      p.quadraticCurveTo((x + next) / 2, -10.6, next - 1, -18.2);
    }
    p.stroke();
    const bite = brokenLeft ? 5 : 0, cut2 = brokenLeft ? end : end - 5;
    pole(p, colors, bite, 6.8, cut2, 6.8, 7);
    p.setFill(colors.top);
    p.beginPath();
    p.moveTo(0, 0);
    p.lineTo(6, -4.5);
    p.lineTo(end - 1, -4.5);
    p.lineTo(end, 0);
    p.lineTo(end - 0.5, 3.9);
    p.lineTo(0, 3.9);
    p.closePath();
    p.fill();
    p.setStroke(colors.joint, 0.9);
    p.beginPath();
    for (let x = 9; x < end - 2; x += 11) {
      p.moveTo(x + 3.5, -3.7);
      p.lineTo(x, 0.3);
      p.lineTo(x, 3.3);
    }
    p.stroke();
    stroke(p, colors.honey, 0.85, 6, -3.8, end - 2, -3.8);
    stroke(p, colors.split, 1.25, 1, 0.35, end - 0.9, 0.35);
    for (let i = 0; i <= bays; i++) lashing(p, colors, pierAt(i) * end / length, 6.4, 4);
    p.save();
    p.translate(brokenLeft ? 0 : end, 0);
    p.scale(brokenLeft ? -1 : 1, 1);
    p.setFill(colors.bamboo);
    p.beginPath();
    p.moveTo(-17, 6);
    p.lineTo(-10, 7.2);
    p.lineTo(-1, 18);
    p.lineTo(-6, 16);
    p.lineTo(-9, 13);
    p.lineTo(-7, 22);
    p.lineTo(-13, 15);
    p.closePath();
    p.fill();
    p.setFill(colors.split);
    p.beginPath();
    p.moveTo(-12.6, 7);
    p.lineTo(-9.7, 8.5);
    p.lineTo(-2.4, 17.1);
    p.lineTo(-7.3, 14);
    p.closePath();
    p.moveTo(-12.8, 10.1);
    p.lineTo(-10.1, 12);
    p.lineTo(-7.7, 19.8);
    p.closePath();
    p.fill();
    p.setFill(colors.light);
    p.beginPath();
    p.moveTo(-11.5, 3.4);
    p.lineTo(2.7, 4.6);
    p.lineTo(-2.2, 5.8);
    p.lineTo(1.4, 9.2);
    p.lineTo(-9.4, 7.4);
    p.closePath();
    p.fill();
    p.setFill(colors.split);
    p.beginPath();
    p.ellipse(-2.7, 6.9, 2.2, 3.4, 0);
    p.fill();
    p.setFill(colors.joint);
    p.beginPath();
    p.ellipse(-2.7, 7.1, 1.2, 2.1, 0);
    p.fill();
    for (const [color, width] of [[colors.shadow, 2.8], [colors.cord, 1.55]]) {
      p.setStroke(color, width);
      p.beginPath();
      p.moveTo(-23, -18);
      p.quadraticCurveTo(-18, -12, -17, -3);
      p.quadraticCurveTo(-19, 5, -16.5, 9);
      p.quadraticCurveTo(-10, 14, -14.3, 21);
      p.quadraticCurveTo(-16.8, 26, -12, 28.4);
      p.stroke();
    }
    stroke(p, colors.light, 0.9, -12.3, 27.4, -10.7, 31.1);
    stroke(p, colors.light, 0.8, -12.3, 27.4, -14, 30.7);
    p.restore();
    p.restore();
  }
  function approachMat(p, sim, lip, colors) {
    const start = lip - 59;
    p.setFill(colors.joint);
    p.beginPath();
    p.moveTo(start, sim.groundY(start));
    for (let x = start + 3; x <= lip; x += 3) p.lineTo(x, sim.groundY(x));
    p.lineTo(lip, sim.groundY(lip));
    p.lineTo(lip - 2, sim.groundY(lip - 2) + 5);
    for (let x = lip - 5; x > start; x -= 3) p.lineTo(x, sim.groundY(x) + 4);
    p.closePath();
    p.fill();
    p.setStroke(colors.honey, 2.2);
    p.beginPath();
    for (let x = start + 3; x < lip - 1; x += 6.4) {
      const y = sim.groundY(x);
      p.moveTo(x, y + 2.9);
      p.lineTo(x + 2.7, sim.groundY(x + 2.7) + 0.6);
    }
    p.stroke();
    stroke(p, colors.light, 1.1, lip - 5, sim.groundY(lip - 5), lip, sim.groundY(lip));
  }
  function drawBambooBridges(p, sim, left, right, tint) {
    var _a3;
    for (const bridge of (_a3 = sim.map.bridges) != null ? _a3 : []) {
      if (bridge.decks[1].endX + 16 < left || bridge.approachX - 59 > right) continue;
      const colors = bridgeColors(tint);
      if (bridge.approachX >= left && bridge.approachX - 59 <= right) approachMat(p, sim, bridge.approachX, colors);
      for (let i = 0; i < bridge.decks.length; i++) {
        const deck = bridge.decks[i];
        if (deck.endX + 16 >= left && deck.x - 16 <= right) deckArt(p, sim, deck, colors, i === 1);
      }
    }
  }
  function drawBridgeVines(p, x, top, bottom, time, tint) {
    const length = bottom - top;
    if (length <= 0) return;
    const shadow = tint("#374c31"), green = tint("#749245"), sunlight = tint("#bcbd6c");
    function leaf(baseX, baseY, reach, drop) {
      p.setFill(green);
      p.setStroke(shadow, 0.9);
      p.beginPath();
      p.moveTo(baseX, baseY);
      p.quadraticCurveTo(baseX + reach * 0.63, baseY - 2, baseX + reach, baseY + drop);
      p.quadraticCurveTo(baseX + reach * 0.29, baseY + drop + 2, baseX, baseY);
      p.closePath();
      p.fill();
      p.stroke();
      stroke(p, sunlight, 0.8, baseX + 0.5, baseY + 0.6, baseX + reach * 0.73, baseY + drop * 0.65);
    }
    for (let i = -2; i <= 2; i++) {
      const root2 = x + i * 8, end = top + length * (1 - 0.14 * Math.abs(i));
      const sway = Math.sin(time * 1.65 + i * 0.7) * Math.min(3.2, length * 0.075);
      const bend = i % 2 === 0 ? -5 : 5, mid = (top + end) * 0.5;
      p.setStroke(shadow, 2.1);
      p.beginPath();
      p.moveTo(root2, top);
      p.quadraticCurveTo(root2 + bend, mid - 5, root2 + 1, mid + 2);
      p.quadraticCurveTo(root2 - bend * 0.5 + sway, end - 5, root2 + sway, end);
      p.stroke();
      leaf(root2 + bend * 0.37, top + (end - top) * 0.27, bend * 1.9, -2 + i * 0.5);
      leaf(root2 + 1, mid + 1, -bend * 2, 5.6);
      if (i % 2 === 0) leaf(root2 - bend * 0.21 + sway * 0.6, end - 9, bend * 1.25, 4.6);
    }
  }

  // assets/scripts/trailRamp.ts
  function drawTrailRamp(p, sim, ramp2, tint) {
    const start = ramp2.x + 18, lip = ramp2.x + ramp2.len - MAP_STEP;
    const surface = (x) => trackSurface(sim, x);
    const lipY = surface(lip), postX = lip - 4, footY = sim.groundY(lip + MAP_STEP) + 3;
    const dark = tint("#594737"), middle = tint("#886340"), sun = tint("#b89463");
    function timber(x, y, ex, ey, thickness2) {
      p.setStroke(dark, thickness2);
      p.beginPath();
      p.moveTo(x, y);
      p.lineTo(ex, ey);
      p.stroke();
      p.setStroke(middle, thickness2 * 0.62);
      p.beginPath();
      p.moveTo(x - 0.3, y);
      p.lineTo(ex - 0.3, ey);
      p.stroke();
      p.setStroke(sun, 0.8);
      p.beginPath();
      p.moveTo(x - 1, y + 2);
      p.lineTo(ex - 1, ey - 1);
      p.stroke();
    }
    timber(lip - 38, surface(lip - 38) + 5, postX, footY - 9, 5.2);
    timber(postX, lipY + 3, postX + 0.6, footY, 6.4);
    p.setStroke(tint("#c2ae81"), 1.15);
    p.beginPath();
    for (const y of [lipY + 6, lipY + 8.6, footY - 10, footY - 7.9]) {
      p.moveTo(postX - 3, y);
      p.lineTo(postX + 2.7, y - 1.2);
    }
    p.stroke();
    const thickness = 6.6;
    p.setFill(dark);
    p.beginPath();
    p.moveTo(start, surface(start));
    for (let x = start + 6; x < lip; x += 6) p.lineTo(x, surface(x));
    p.lineTo(lip, lipY);
    p.lineTo(lip, lipY + thickness + 1);
    for (let x = lip - 6; x > start; x -= 6) p.lineTo(x, surface(x) + thickness);
    p.lineTo(start, surface(start) + 2);
    p.closePath();
    p.fill();
    const wood = ["#a78256", "#b79463", "#a98557", "#bc9764"].map(tint);
    for (let x = start, i = 0; x < lip; x += 13, i++) {
      const end = Math.min(x + 12.4, lip), ya = surface(x), yb = surface(end);
      const d0 = Math.min(thickness, 1.5 + (x - start) * 0.29);
      p.setFill(wood[(i + Math.floor(ramp2.x / 13)) % wood.length]);
      p.beginPath();
      p.moveTo(x, ya);
      p.lineTo(end, yb);
      p.lineTo(end, yb + thickness - 1.1);
      p.lineTo(x, ya + d0 - 1.1);
      p.closePath();
      p.fill();
    }
    p.setStroke(tint("#d4bb88"), 0.9);
    p.beginPath();
    for (let x = start + 1.3; x < lip - 3; x += 13) {
      const end = Math.min(lip - 0.5, x + 9.3);
      p.moveTo(x, surface(x) + 0.65);
      p.lineTo(end, surface(end) + 0.65);
    }
    p.stroke();
    p.setStroke(tint("#856646"), 0.85);
    p.beginPath();
    for (let x = start + 5, i = 0; x < lip - 7; x += 13, i++) {
      const y = surface(x), depth = i % 3 === 0 ? 3.25 : 2.5;
      p.moveTo(x - 1, y + depth);
      p.quadraticCurveTo(x + 1.6, y + depth + 0.45, x + 5, surface(x + 5) + depth - 0.25);
    }
    p.stroke();
    const angle = Math.atan2(lipY - surface(lip - 10), 10);
    p.save();
    p.translate(lip, lipY);
    p.rotate(angle);
    p.setFill(tint("#cca456"));
    p.beginPath();
    p.moveTo(-12, 0);
    p.lineTo(0.3, 0);
    p.lineTo(0.3, 6.2);
    p.lineTo(-12, 6.2);
    p.closePath();
    p.fill();
    p.setFill(dark);
    p.beginPath();
    for (let i = 0; i < 2; i++) {
      const x = -11 + i * 5.4;
      p.moveTo(x, 5.9);
      p.lineTo(x + 3.1, 0.45);
      p.lineTo(x + 5, 0.45);
      p.lineTo(x + 2, 5.9);
      p.closePath();
    }
    p.fill();
    p.restore();
    const marker = ramp2.x + 29;
    p.save();
    p.translate(marker, sim.groundY(marker) + 0.7);
    timber(0, 0, -1.1, -19, 2.9);
    p.setFill(dark);
    p.beginPath();
    p.moveTo(-10, -16.5);
    p.lineTo(2, -23);
    p.lineTo(1.2, -26);
    p.lineTo(11, -24.9);
    p.lineTo(7.2, -16.4);
    p.lineTo(5.2, -18.3);
    p.lineTo(-7.2, -12.3);
    p.closePath();
    p.fill();
    p.setFill(tint("#d3ad63"));
    p.beginPath();
    p.moveTo(-9, -16.4);
    p.lineTo(3.8, -22.7);
    p.lineTo(2.9, -24.9);
    p.lineTo(9.8, -24.1);
    p.lineTo(7.1, -18.1);
    p.lineTo(5.4, -19.6);
    p.lineTo(-7.2, -13.5);
    p.closePath();
    p.fill();
    p.setStroke(tint("#f1db9b"), 0.8);
    p.beginPath();
    p.moveTo(-7.5, -16.1);
    p.lineTo(4.8, -22.1);
    p.stroke();
    p.restore();
  }

  // assets/scripts/lang/zh.ts
  var zh = {
    // ---- 游戏名 ----
    "game.title": "\u4E1B\u6797\u6469\u6258",
    "game.titleThai": "\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C\u0E1B\u0E48\u0E32",
    "game.titleEn": "JUNGLE MOTO",
    // ---- 摩托 ----
    "bike.starter": "\u7834\u65E7\u6469\u6258",
    "bike.jungle": "\u4E1B\u6797\u7EFF\u8857\u8F66",
    "bike.thai": "\u6CF0\u5F0F\u5DE1\u822A\u673A\u8F66",
    "bike.gold": "\u91D1\u8272\u62C9\u529B\u673A\u8F66",
    "bike.blackgold": "\u9ED1\u91D1\u4EFF\u8D5B\u673A\u8F66",
    "bikeDesc.starter": "\u65B0\u624B\u8F66\uFF0C\u65E0\u5C5E\u6027",
    "bikeDesc.jungle": "\u8DF3\u5F97\u9AD8\u4E00\u70B9",
    "bikeDesc.thai": "\u5F00\u5C40\u4E00\u6B21\u62A4\u76FE",
    "bikeDesc.gold": "\u91D1\u5E01\u78C1\u94C1\u8303\u56F4\u5927",
    "bikeDesc.blackgold": "\u8DF3\u9AD8 + \u62A4\u76FE + \u78C1\u94C1\uFF08\u5404\u5F31\u4E00\u70B9\uFF09",
    // ---- 衣服 / 动物装扮(短名) ----
    "cos.default": "\u6A59\u8272 T \u6064",
    "cos.rider-floral": "\u6CF0\u5F0F\u82B1\u886C\u886B",
    "cos.rider-explorer": "\u4E1B\u6797\u63A2\u9669\u670D",
    "cos.rider-apron": "\u591C\u5E02\u644A\u4E3B\u56F4\u88D9",
    "cos.rider-songkran": "\u5B8B\u5E72\u8282\u82B1\u886C\u886B",
    "cos.cat-bandana": "\u5C0F\u5934\u5DFE",
    "cos.cat-vest": "\u5C0F\u80CC\u5FC3",
    "cos.cat-glasses": "\u58A8\u955C",
    "cos.dog-bandana": "\u6CF0\u5F0F\u5934\u5DFE",
    "cos.dog-cape": "\u5C0F\u62AB\u98CE",
    "cos.dog-collar": "\u9879\u5708",
    "cos.eagle-gold": "\u91D1\u8272\u7FBD\u6BDB",
    "cos.eagle-band": "\u7EA2\u8272\u5934\u5E26",
    "cos.elephant-blanket": "\u5F69\u8272\u62AB\u6BEF",
    "cos.elephant-headdress": "\u5934\u9970",
    "cos.petFull": "{animal}\xB7{item}",
    // ---- 动物 ----
    "animal.cat": "\u732B",
    "animal.dog": "\u72D7",
    "animal.eagle": "\u8001\u9E70",
    "animal.elephant": "\u5927\u8C61",
    // ---- 区域 / 速度段 ----
    "zone.jungle": "\u6E05\u8FC8\u4E1B\u6797",
    "zone.bamboo": "\u7AF9\u6797",
    "zone.terraces": "\u68AF\u7530",
    "zone.temple": "\u5BFA\u5E99\u9057\u8FF9",
    "zone.river": "\u6CB3\u8C37",
    "tier.0": "\u65B0\u624B\u671F",
    "tier.1": "\u52A0\u901F\u671F",
    "tier.2": "\u96BE\u671F",
    "tier.3": "\u5730\u72F1\u671F",
    // ---- 新手提示(障碍头上的小气泡) ----
    "hint.vine": "\u8D34\u5730\u7A7F\u8FC7",
    "hint.gap": "\u8DF3\u8FC7\u65AD\u5D16",
    // ---- 游戏中的提示 ----
    "crash.warning": "\u518D\u6454\u5C31\u4F1A\u88AB\u8FFD\u4E0A",
    "blocked.dog": "\u72D7\u6321\u4E86\u4E00\u6B21",
    "blocked.shield": "\u62A4\u76FE\u5DF2\u7528",
    "dismount.gap": "\u4E0B\u8C61\uFF0C\u51C6\u5907\u8D77\u8DF3",
    "flip.perfect": "\u5B8C\u7F8E\u843D\u5730\uFF01",
    "flip.one": "\u7FFB\u8F6C +{coins}",
    "flip.many": "\u7FFB\u8F6C \xD7{n} +{coins}",
    "banner.newBest": "\u65B0\u7EAA\u5F55\uFF01",
    // ---- 顶部状态栏 ----
    "hud.dist": "{m} m \xB7 {tier}",
    "hud.best": "\u6700\u4F73 {m} m",
    "hud.chaser": "\u5DE8\u77F3",
    "hud.bestFlag": "\u6700\u4F73",
    "hud.signM": "{m}m",
    "daily": "\u4ECA\u5929\u767B\u5F55 +{n} \u91D1\u5E01",
    "dailyShort": "\uFF08\u4ECA\u5929\u767B\u5F55 +{n} \u91D1\u5E01\uFF09",
    // ---- 菜单 / 车库 ----
    "menu.start": "\u25B6 \u5F00\u59CB\u8DD1",
    "tut.keyCat": "\u518D\u6309\u7A7A\u683C\uFF0C\u4E8C\u6BB5\u8DF3",
    "tut.touchCat": "\u518D\u70B9\u4E00\u4E0B\uFF0C\u4E8C\u6BB5\u8DF3",
    "hud.rideElephant": "\u9A91\u8C61",
    "hud.catJump": "\u732B\u4E8C\u6BB5\u8DF3",
    "hud.dogGuard": "\u72D7\u6321\u649E",
    "hud.eagleAloft": "\u8001\u9E70\u5E26\u98DE",
    "hud.unit": "\u7C73",
    "hud.pursuit": "\u5DE8\u77F3\u903C\u8FD1",
    "hud.safety": "\u5DE8\u77F3\u8DDD\u79BB",
    "hud.areaTier": "{zone} \xB7 {tier}",
    "over.sameTrail": "\u91CD\u8DD1\u8FD9\u6761\u8DEF\u7EBF \xB7 #{seed}",
    "menu.preparing": "\u51C6\u5907\u51FA\u53D1\u2026",
    "menu.ride": "\u51FA\u53D1",
    "menu.garage": "\u8F66\u5E93",
    "menu.trailhead": "\u56DE\u5230\u8D77\u70B9",
    "menu.location": "\u6CF0\u56FD \xB7 \u6E05\u8FC8",
    "menu.controls": "\u8F7B\u70B9\u8D77\u8DF3\uFF0C\u7A7A\u4E2D\u6309\u4F4F\u7FFB\u8EAB",
    "menu.keys": "\u7A7A\u683C\u8D77\u8DF3\uFF0C\u7A7A\u4E2D\u6309\u4F4F\u7FFB\u8EAB",
    "menu.record": "\u6700\u8FDC {n} \u7C73",
    "menu.myCoins": "\u6211\u7684\u91D1\u5E01\uFF1A{n}",
    "tab.bike": "\u6469\u6258",
    "tab.rider": "\u9A91\u624B\u8863\u670D",
    "tab.pet": "\u52A8\u7269\u88C5\u626E",
    "tabNote.bike": "\u6469\u6258\u53EA\u52A0\u4FDD\u547D / \u6361\u94B1\uFF0C\u4E0D\u52A0\u901F\u5EA6",
    "tabNote.rider": "\u8863\u670D\u7EAF\u5916\u89C2\uFF0C\u4E0D\u52A0\u5C5E\u6027",
    "tabNote.pet": "\u52A8\u7269\u88C5\u626E\u7EAF\u5916\u89C2\uFF1B\u8F7D\u7740 / \u9A91\u7740\u52A8\u7269\u65F6\u80FD\u770B\u5230\uFF08\u518D\u70B9\u4E00\u4E0B\u8131\u6389\uFF09",
    "shop.owned": "\u5DF2\u62E5\u6709",
    "shop.inUse": "\u2714 \u4F7F\u7528\u4E2D",
    "shop.equipped": "\u2705 \u5DF2\u88C5\u5907",
    "shop.wearing": "\u2705 \u7A7F\u7740",
    "shop.wearingPet": "\u2705 \u6234\u7740",
    "shop.price": "{n} \u91D1\u5E01",
    "shop.notEnough": "\u91D1\u5E01\u4E0D\u591F\uFF0C\u8FD8\u5DEE {n}",
    "shop.notEnoughTry": "\u91D1\u5E01\u4E0D\u591F\uFF0C\u8FD8\u5DEE {n}\uFF08\u5148\u8BD5\u7A7F\u7ED9\u4F60\u770B\uFF09",
    "shop.bought": "\u4E70\u5230\u4E86 {name}\uFF01",
    "shop.tryOn": "\u{1F512} \u8BD5\u7A7F\u4E2D \xB7 ",
    "shop.wearingNow": "\u7A7F\u7740\uFF1A{name}",
    "shop.tryHint": "\u70B9\u4E0B\u9762\u7684\u88C5\u626E\u8BD5\u7A7F",
    "shop.goalNext": "\u4E0B\u4E00\u8F86\uFF1A<b>{name}</b> \u8FD8\u5DEE {n}",
    "shop.goalReady": "\u91D1\u5E01\u591F\u4E70 <b>{name}</b> \u4E86\uFF01",
    // 购买确认框
    "buy.title": "\u786E\u8BA4\u8D2D\u4E70",
    "buy.question": "\u82B1 {price} \u91D1\u5E01\u4E70 {name}\uFF1F",
    "buy.after": "\u4E70\u5B8C\u5269 {left} \u91D1\u5E01",
    "buy.ok": "\u8D2D\u4E70",
    "buy.cancel": "\u53D6\u6D88",
    // ---- 暂停 ----
    "pause.title": "\u6682\u505C",
    "pause.resume": "\u25B6 \u7EE7\u7EED",
    "pause.quit": "\u7ED3\u675F\u8FD9\u4E00\u5C40",
    "pause.stats": "{m} \u7C73 \xB7 {coins} \u91D1\u5E01 \xB7 {zone}",
    // ---- 结算 ----
    "over.title": "\u{1F3C1} \u8DD1\u5B8C\u4E86",
    "over.newBest": "\u{1F3C6} \u65B0\u7EAA\u5F55\uFF01",
    "over.why.gap": "\u6389\u4E0B\u65AD\u5D16",
    "over.why.obstacle": "\u649E\u4E0A\u5927\u77F3\u5934\uFF0C\u88AB\u5DE8\u77F3\u78BE\u8FC7",
    "over.why.chaser": "\u88AB\u5DE8\u77F3\u8FFD\u4E0A",
    "over.why.quit": "\u4E3B\u52A8\u7ED3\u675F",
    "over.meters": "\u7C73",
    "over.runCoins": "\u672C\u5C40\u91D1\u5E01",
    "over.wallet": "\u94B1\u5305",
    "over.bestM": "\u6700\u4F73\uFF08\u7C73\uFF09",
    "over.summary": "\u672C\u5C40\u91D1\u5E01 {coins} \xB7 \u94B1\u5305 {wallet} \xB7 \u6700\u4F73 {best} m",
    "over.allBikes": "\u5168\u90E8\u6469\u6258\u90FD\u4E70\u9F50\u4E86\uFF01",
    "over.goalReady": "\u{1F4A1} \u91D1\u5E01\u591F\u4E70 <b>{name}</b> \u4E86\uFF01\u56DE\u8F66\u5E93\u770B\u770B",
    "over.goalNeed": "\u79BB <b>{name}</b> \u8FD8\u5DEE {n}",
    "over.revive": "\u{1F4FA} \u770B\u5E7F\u544A\u590D\u6D3B",
    "over.revived": "\u5DF2\u590D\u6D3B\u8FC7\u4E00\u6B21",
    "over.quitNoRevive": "\u4E3B\u52A8\u7ED3\u675F\u4E0D\u80FD\u590D\u6D3B",
    "over.double": "\u{1F4FA} \u91D1\u5E01\u7FFB\u500D +{n}",
    "over.doubled": "\u2714 \u91D1\u5E01\u5DF2\u7FFB\u500D",
    "over.again": "\u21BB \u518D\u8DD1\u4E00\u6B21",
    "over.garage": "\u56DE\u8F66\u5E93",
    "dailyTasks.title": "\u6BCF\u65E5\u4EFB\u52A1",
    "dailyTasks.claim": "\u9886\u53D6",
    "dailyTasks.claimed": "\u5DF2\u9886\u53D6",
    "dailyTasks.complete": "\u4EFB\u52A1\u5B8C\u6210\uFF1A{name}",
    "dailyTasks.runTitle": "\u672C\u5C40\u4EFB\u52A1\u8FDB\u5EA6",
    "dailyTasks.flips": "\u4E00\u5C40\u7FFB {n} \u4E2A\u8DDF\u5934",
    "dailyTasks.distance": "\u4E00\u5C40\u8DD1 {n} \u7C73",
    "dailyTasks.coins": "\u6361 {n} \u679A\u91D1\u5E01",
    "dailyTasks.cat": "\u8F7D\u4E0A\u732B",
    "dailyTasks.dog": "\u8F7D\u4E0A\u72D7",
    "dailyTasks.eagle": "\u8F7D\u4E0A\u8001\u9E70",
    "dailyTasks.elephant": "\u9A91\u4E0A\u5927\u8C61",
    "dailyTasks.perfect": "\u5B8C\u7F8E\u843D\u5730 {n} \u6B21",
    "dailyTasks.gaps": "\u8DF3\u8FC7 {n} \u9053\u65AD\u5D16",
    "trial.watch": "\u770B\u5E7F\u544A\u8BD5\u9A91\u4E00\u5C40",
    "trial.used": "\u4ECA\u65E5\u5DF2\u8BD5\u9A91",
    "trial.adPlaying": "\u8BD5\u9A91\u5E7F\u544A\u64AD\u653E\u4E2D\uFF08\u6A21\u62DF\uFF09\u2026",
    "trial.adCancel": "\u63D0\u524D\u5173\u95ED",
    "trial.notFinished": "\u770B\u5B8C\u5E7F\u544A\u624D\u80FD\u8BD5\u9A91",
    "trial.start": "\u51FA\u53D1\uFF01",
    "trial.bike": "\u8BD5\u9A91\uFF1A{name}",
    "trial.goal": "\u559C\u6B22\u8FD9\u8F86{name}\u5417\uFF1F\u8FD8\u5DEE {n} \u91D1\u5E01",
    "trial.ready": "\u73B0\u5728\u53EF\u4EE5\u4E70{name}\u4E86\uFF01",
    "trial.garage": "\u53BB\u8F66\u5E93",
    "ad.playing": "\u{1F4FA} \u5E7F\u544A\u64AD\u653E\u4E2D\uFF08\u539F\u578B\u6A21\u62DF\u5E7F\u544A\uFF09\u2026",
    "ad.notFinishedRevive": "\u5E7F\u544A\u6CA1\u770B\u5B8C\uFF0C\u4E0D\u80FD\u590D\u6D3B",
    "ad.notFinishedDouble": "\u5E7F\u544A\u6CA1\u770B\u5B8C\uFF0C\u4E0D\u80FD\u7FFB\u500D",
    // ---- 浏览器原型才有的说明文字 ----
    "proto.pageTitle": "\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C\u0E1B\u0E48\u0E32 \xB7 \u4E1B\u6797\u6469\u6258 \xB7 Jungle Moto \u2014 \u539F\u578B",
    "proto.h1": "\u4E1B\u6797\u6469\u6258 \xB7 Jungle Moto \u2014 \u53EF\u73A9\u539F\u578B\uFF08\u8BD5\u624B\u611F\u7528\uFF0C\u4E0D\u662F TikTok \u4E0A\u7EBF\u5305\uFF09",
    "proto.note": "\u539F\u578B\uFF08\u8BD5\u624B\u611F\u7528\uFF09\u3002\u6B63\u5F0F\u7248\u7528 Cocos Creator \u5BFC\u51FA TikTok \u539F\u751F\u5305\u3002\u6E38\u620F\u89C4\u5219\u5728 sim.js\uFF08\u548C Cocos \u5DE5\u7A0B\u540C\u4E00\u4EFD\u903B\u8F91\uFF09\u3002",
    "proto.rotate": "\u{1F4F1}\u21BB \u6A2A\u8FC7\u6765\u73A9\uFF0C\u753B\u9762\u66F4\u5927",
    "proto.pauseBtn": "\u6682\u505C (P)",
    "proto.muteBtn": "\u6E38\u620F\u58F0\u97F3"
  };

  // assets/scripts/lang/th.ts
  var th = {
    "tut.keyCat": "\u0E01\u0E14\u0E2A\u0E40\u0E1B\u0E0B\u0E1A\u0E32\u0E23\u0E4C\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E42\u0E14\u0E14\u0E0B\u0E49\u0E33",
    "tut.touchCat": "\u0E41\u0E15\u0E30\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E42\u0E14\u0E14\u0E0B\u0E49\u0E33",
    "hud.rideElephant": "\u0E02\u0E35\u0E48\u0E0A\u0E49\u0E32\u0E07",
    "hud.catJump": "\u0E41\u0E21\u0E27\u0E0A\u0E48\u0E27\u0E22\u0E42\u0E14\u0E14\u0E0B\u0E49\u0E33",
    "hud.dogGuard": "\u0E2A\u0E38\u0E19\u0E31\u0E02\u0E23\u0E31\u0E1A\u0E41\u0E23\u0E07\u0E0A\u0E19",
    "hud.eagleAloft": "\u0E2D\u0E34\u0E19\u0E17\u0E23\u0E35\u0E1E\u0E32\u0E1A\u0E34\u0E19",
    "hud.unit": "\u0E21.",
    "hud.pursuit": "\u0E2B\u0E34\u0E19\u0E44\u0E25\u0E48\u0E15\u0E32\u0E21\u0E15\u0E34\u0E14",
    "hud.safety": "\u0E23\u0E30\u0E22\u0E30\u0E2B\u0E48\u0E32\u0E07\u0E08\u0E32\u0E01\u0E2B\u0E34\u0E19",
    "hud.areaTier": "{zone} \xB7 {tier}",
    "over.sameTrail": "\u0E27\u0E34\u0E48\u0E07\u0E40\u0E2A\u0E49\u0E19\u0E17\u0E32\u0E07\u0E40\u0E14\u0E34\u0E21\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07 \xB7 #{seed}",
    "menu.preparing": "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E40\u0E15\u0E23\u0E35\u0E22\u0E21\u0E23\u0E16\u2026",
    "menu.ride": "\u0E2D\u0E2D\u0E01\u0E40\u0E14\u0E34\u0E19\u0E17\u0E32\u0E07",
    "menu.garage": "\u0E42\u0E23\u0E07\u0E23\u0E16",
    "menu.trailhead": "\u0E01\u0E25\u0E31\u0E1A\u0E08\u0E38\u0E14\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19",
    "menu.location": "\u0E40\u0E0A\u0E35\u0E22\u0E07\u0E43\u0E2B\u0E21\u0E48 \xB7 \u0E1B\u0E23\u0E30\u0E40\u0E17\u0E28\u0E44\u0E17\u0E22",
    "menu.controls": "\u0E41\u0E15\u0E30\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14 \u0E01\u0E14\u0E04\u0E49\u0E32\u0E07\u0E01\u0E25\u0E32\u0E07\u0E2D\u0E32\u0E01\u0E32\u0E28\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E15\u0E35\u0E25\u0E31\u0E07\u0E01\u0E32",
    "menu.keys": "\u0E01\u0E14\u0E2A\u0E40\u0E1B\u0E0B\u0E1A\u0E32\u0E23\u0E4C\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14 \u0E01\u0E14\u0E04\u0E49\u0E32\u0E07\u0E01\u0E25\u0E32\u0E07\u0E2D\u0E32\u0E01\u0E32\u0E28\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E15\u0E35\u0E25\u0E31\u0E07\u0E01\u0E32",
    "menu.record": "\u0E44\u0E01\u0E25\u0E17\u0E35\u0E48\u0E2A\u0E38\u0E14 {n} \u0E40\u0E21\u0E15\u0E23",
    // ---- 游戏名 ----
    "game.title": "\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C\u0E1B\u0E48\u0E32",
    "game.titleThai": "\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C\u0E1B\u0E48\u0E32",
    "game.titleEn": "JUNGLE MOTO",
    // ---- 摩托 ----
    "bike.starter": "\u0E23\u0E16\u0E40\u0E01\u0E48\u0E32\u0E04\u0E39\u0E48\u0E43\u0E08",
    // 破旧摩托
    "bike.jungle": "\u0E2A\u0E15\u0E23\u0E35\u0E17\u0E44\u0E1A\u0E04\u0E4C\u0E2A\u0E35\u0E40\u0E02\u0E35\u0E22\u0E27\u0E1B\u0E48\u0E32",
    // 丛林绿街车
    "bike.thai": "\u0E04\u0E23\u0E38\u0E22\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E2A\u0E44\u0E15\u0E25\u0E4C\u0E44\u0E17\u0E22",
    // 泰式巡航机车
    "bike.gold": "\u0E41\u0E23\u0E25\u0E25\u0E35\u0E44\u0E1A\u0E04\u0E4C\u0E2A\u0E35\u0E17\u0E2D\u0E07",
    // 金色拉力机车
    "bike.blackgold": "\u0E2A\u0E1B\u0E2D\u0E23\u0E4C\u0E15\u0E44\u0E1A\u0E04\u0E4C\u0E14\u0E33\u0E17\u0E2D\u0E07",
    // 黑金仿赛机车
    "bikeDesc.starter": "\u0E23\u0E16\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19 \u0E44\u0E21\u0E48\u0E21\u0E35\u0E42\u0E1A\u0E19\u0E31\u0E2A",
    // 新手车，无属性
    "bikeDesc.jungle": "\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14\u0E44\u0E14\u0E49\u0E2A\u0E39\u0E07\u0E02\u0E36\u0E49\u0E19",
    // 跳得高一点
    "bikeDesc.thai": "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E42\u0E25\u0E48 1 \u0E0A\u0E31\u0E49\u0E19",
    // 开局一次护盾
    "bikeDesc.gold": "\u0E14\u0E39\u0E14\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E44\u0E14\u0E49\u0E44\u0E01\u0E25\u0E02\u0E36\u0E49\u0E19",
    // 金币磁铁范围大
    "bikeDesc.blackgold": "\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14\u0E2A\u0E39\u0E07 \u0E42\u0E25\u0E48 \u0E41\u0E25\u0E30\u0E41\u0E21\u0E48\u0E40\u0E2B\u0E25\u0E47\u0E01 \u0E42\u0E1A\u0E19\u0E31\u0E2A\u0E41\u0E15\u0E48\u0E25\u0E30\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E19\u0E49\u0E2D\u0E22\u0E25\u0E07",
    // 跳高 + 护盾 + 磁铁（各弱一点）
    // ---- 衣服 / 动物装扮(短名) ----
    "cos.default": "\u0E40\u0E2A\u0E37\u0E49\u0E2D\u0E22\u0E37\u0E14\u0E2A\u0E35\u0E2A\u0E49\u0E21",
    // 橙色 T 恤
    "cos.rider-floral": "\u0E40\u0E2A\u0E37\u0E49\u0E2D\u0E25\u0E32\u0E22\u0E14\u0E2D\u0E01",
    // 泰式花衬衫
    "cos.rider-explorer": "\u0E0A\u0E38\u0E14\u0E19\u0E31\u0E01\u0E2A\u0E33\u0E23\u0E27\u0E08",
    // 丛林探险服
    "cos.rider-apron": "\u0E1C\u0E49\u0E32\u0E01\u0E31\u0E19\u0E40\u0E1B\u0E37\u0E49\u0E2D\u0E19\u0E15\u0E25\u0E32\u0E14\u0E19\u0E31\u0E14",
    // 夜市摊主围裙
    "cos.rider-songkran": "\u0E40\u0E2A\u0E37\u0E49\u0E2D\u0E25\u0E32\u0E22\u0E2A\u0E07\u0E01\u0E23\u0E32\u0E19\u0E15\u0E4C",
    // 宋干节花衬衫
    "cos.cat-bandana": "\u0E1C\u0E49\u0E32\u0E1C\u0E39\u0E01\u0E04\u0E2D",
    // 小头巾
    "cos.cat-vest": "\u0E40\u0E2A\u0E37\u0E49\u0E2D\u0E01\u0E31\u0E4A\u0E01",
    // 小背心
    "cos.cat-glasses": "\u0E41\u0E27\u0E48\u0E19\u0E01\u0E31\u0E19\u0E41\u0E14\u0E14",
    // 墨镜
    "cos.dog-bandana": "\u0E1C\u0E49\u0E32\u0E1C\u0E39\u0E01\u0E04\u0E2D\u0E25\u0E32\u0E22\u0E44\u0E17\u0E22",
    // 泰式头巾
    "cos.dog-cape": "\u0E1C\u0E49\u0E32\u0E04\u0E25\u0E38\u0E21",
    // 小披风
    "cos.dog-collar": "\u0E1B\u0E25\u0E2D\u0E01\u0E04\u0E2D",
    // 项圈
    "cos.eagle-gold": "\u0E02\u0E19\u0E2A\u0E35\u0E17\u0E2D\u0E07",
    // 金色羽毛
    "cos.eagle-band": "\u0E1C\u0E49\u0E32\u0E04\u0E32\u0E14\u0E2B\u0E31\u0E27\u0E2A\u0E35\u0E41\u0E14\u0E07",
    // 红色头带
    "cos.elephant-blanket": "\u0E1C\u0E49\u0E32\u0E04\u0E25\u0E38\u0E21\u0E2B\u0E25\u0E31\u0E07",
    // 彩色披毯
    "cos.elephant-headdress": "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E2B\u0E31\u0E27",
    // 头饰
    "cos.petFull": "{item}\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A{animal}",
    // {animal}·{item}
    // ---- 动物 ----
    "animal.cat": "\u0E41\u0E21\u0E27",
    // 猫
    "animal.dog": "\u0E2A\u0E38\u0E19\u0E31\u0E02",
    // 狗
    "animal.eagle": "\u0E2D\u0E34\u0E19\u0E17\u0E23\u0E35",
    // 老鹰
    "animal.elephant": "\u0E0A\u0E49\u0E32\u0E07",
    // 大象
    // ---- 区域 / 速度段 ----
    "zone.jungle": "\u0E1B\u0E48\u0E32\u0E40\u0E0A\u0E35\u0E22\u0E07\u0E43\u0E2B\u0E21\u0E48",
    "zone.bamboo": "\u0E1B\u0E48\u0E32\u0E44\u0E1C\u0E48",
    "zone.terraces": "\u0E19\u0E32\u0E02\u0E31\u0E49\u0E19\u0E1A\u0E31\u0E19\u0E44\u0E14",
    "zone.temple": "\u0E27\u0E31\u0E14\u0E42\u0E1A\u0E23\u0E32\u0E13",
    "zone.river": "\u0E2B\u0E38\u0E1A\u0E40\u0E02\u0E32\u0E23\u0E34\u0E21\u0E19\u0E49\u0E33",
    "tier.0": "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19",
    "tier.1": "\u0E40\u0E23\u0E48\u0E07\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27",
    "tier.2": "\u0E17\u0E32\u0E07\u0E22\u0E32\u0E01",
    "tier.3": "\u0E17\u0E32\u0E07\u0E42\u0E2B\u0E14",
    // ---- 新手提示(障碍头上的小气泡) ----
    "hint.vine": "\u0E02\u0E35\u0E48\u0E25\u0E2D\u0E14\u0E44\u0E1B",
    "hint.gap": "\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14\u0E02\u0E49\u0E32\u0E21\u0E40\u0E2B\u0E27",
    // ---- 游戏中的提示 ----
    "crash.warning": "\u0E25\u0E49\u0E21\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07 \u0E2B\u0E34\u0E19\u0E08\u0E30\u0E15\u0E32\u0E21\u0E17\u0E31\u0E19",
    "blocked.dog": "\u0E2A\u0E38\u0E19\u0E31\u0E02\u0E0A\u0E48\u0E27\u0E22\u0E23\u0E31\u0E1A\u0E41\u0E23\u0E07\u0E0A\u0E19",
    "blocked.shield": "\u0E43\u0E0A\u0E49\u0E42\u0E25\u0E48\u0E41\u0E25\u0E49\u0E27",
    "dismount.gap": "\u0E25\u0E07\u0E08\u0E32\u0E01\u0E0A\u0E49\u0E32\u0E07 \u0E40\u0E15\u0E23\u0E35\u0E22\u0E21\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14",
    "flip.perfect": "\u0E25\u0E07\u0E1E\u0E37\u0E49\u0E19\u0E2A\u0E27\u0E22!",
    "flip.one": "\u0E15\u0E35\u0E25\u0E31\u0E07\u0E01\u0E32 +{coins}",
    "flip.many": "\u0E15\u0E35\u0E25\u0E31\u0E07\u0E01\u0E32 \xD7{n} +{coins}",
    "banner.newBest": "\u0E2A\u0E16\u0E34\u0E15\u0E34\u0E43\u0E2B\u0E21\u0E48!",
    // ---- 顶部状态栏 ----
    "hud.dist": "{m} \u0E21. \xB7 {tier}",
    "hud.best": "\u0E44\u0E01\u0E25\u0E2A\u0E38\u0E14 {m} \u0E21.",
    "hud.chaser": "\u0E2B\u0E34\u0E19\u0E22\u0E31\u0E01\u0E29\u0E4C",
    "hud.bestFlag": "\u0E2A\u0E16\u0E34\u0E15\u0E34",
    "hud.signM": "{m} \u0E21.",
    "daily": "\u0E23\u0E32\u0E07\u0E27\u0E31\u0E25\u0E40\u0E02\u0E49\u0E32\u0E40\u0E01\u0E21\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49 +{n} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D",
    // 今天登录 +{n} 金币
    "dailyShort": "(\u0E23\u0E32\u0E07\u0E27\u0E31\u0E25\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49 +{n} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D)",
    // （今天登录 +{n} 金币）
    // ---- 菜单 / 车库 ----
    "menu.start": "\u0E2D\u0E2D\u0E01\u0E40\u0E14\u0E34\u0E19\u0E17\u0E32\u0E07",
    // ▶ 开始跑
    "menu.myCoins": "\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E02\u0E2D\u0E07\u0E09\u0E31\u0E19 {n}",
    // 我的金币：{n}
    "tab.bike": "\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C",
    // 摩托
    "tab.rider": "\u0E0A\u0E38\u0E14\u0E19\u0E31\u0E01\u0E02\u0E35\u0E48",
    // 骑手衣服
    "tab.pet": "\u0E0A\u0E38\u0E14\u0E2A\u0E31\u0E15\u0E27\u0E4C",
    // 动物装扮
    "tabNote.bike": "\u0E23\u0E16\u0E41\u0E15\u0E48\u0E25\u0E30\u0E04\u0E31\u0E19\u0E0A\u0E48\u0E27\u0E22\u0E40\u0E2D\u0E32\u0E15\u0E31\u0E27\u0E23\u0E2D\u0E14\u0E2B\u0E23\u0E37\u0E2D\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D \u0E17\u0E38\u0E01\u0E04\u0E31\u0E19\u0E27\u0E34\u0E48\u0E07\u0E40\u0E23\u0E47\u0E27\u0E40\u0E17\u0E48\u0E32\u0E01\u0E31\u0E19",
    // 摩托只加保命 / 捡钱，不加速度
    "tabNote.rider": "\u0E0A\u0E38\u0E14\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E23\u0E39\u0E1B\u0E25\u0E31\u0E01\u0E29\u0E13\u0E4C\u0E02\u0E2D\u0E07\u0E19\u0E31\u0E01\u0E02\u0E35\u0E48",
    // 衣服纯外观，不加属性
    "tabNote.pet": "\u0E0A\u0E38\u0E14\u0E08\u0E30\u0E1B\u0E23\u0E32\u0E01\u0E0F\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E23\u0E48\u0E27\u0E21\u0E17\u0E32\u0E07 \u0E41\u0E15\u0E30\u0E0A\u0E38\u0E14\u0E40\u0E14\u0E34\u0E21\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E16\u0E2D\u0E14",
    // 动物装扮纯外观；载着 / 骑着动物时能看到（再点一下脱掉）
    "shop.owned": "\u0E21\u0E35\u0E41\u0E25\u0E49\u0E27",
    // 已拥有
    "shop.inUse": "\u2713 \u0E43\u0E0A\u0E49\u0E2D\u0E22\u0E39\u0E48",
    // ✔ 使用中
    "shop.equipped": "\u2713 \u0E43\u0E0A\u0E49\u0E2D\u0E22\u0E39\u0E48",
    // ✅ 已装备
    "shop.wearing": "\u2713 \u0E2A\u0E27\u0E21\u0E2D\u0E22\u0E39\u0E48",
    // ✅ 穿着
    "shop.wearingPet": "\u2713 \u0E2A\u0E27\u0E21\u0E2D\u0E22\u0E39\u0E48",
    // ✅ 戴着
    "shop.price": "{n} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D",
    // {n} 金币
    "shop.notEnough": "\u0E02\u0E32\u0E14\u0E2D\u0E35\u0E01 {n} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D",
    // 金币不够，还差 {n}
    "shop.notEnoughTry": "\u0E02\u0E32\u0E14\u0E2D\u0E35\u0E01 {n} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D \u0E25\u0E2D\u0E07\u0E14\u0E39\u0E01\u0E48\u0E2D\u0E19\u0E44\u0E14\u0E49",
    // 金币不够，还差 {n}（先试穿给你看）
    "shop.bought": "\u0E0B\u0E37\u0E49\u0E2D{name}\u0E41\u0E25\u0E49\u0E27!",
    // 买到了 {name}！
    "shop.tryOn": "\u{1F512} \u0E01\u0E33\u0E25\u0E31\u0E07\u0E25\u0E2D\u0E07 \xB7 ",
    // 🔒 试穿中 · 
    "shop.wearingNow": "\u0E2A\u0E27\u0E21{name}",
    // 穿着：{name}
    "shop.tryHint": "\u0E41\u0E15\u0E30\u0E0A\u0E38\u0E14\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E25\u0E2D\u0E07\u0E2A\u0E27\u0E21",
    // 点下面的装扮试穿
    "shop.goalNext": "\u0E04\u0E31\u0E19\u0E16\u0E31\u0E14\u0E44\u0E1B <b>{name}</b> \xB7 \u0E02\u0E32\u0E14\u0E2D\u0E35\u0E01 {n} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D",
    // 下一辆：<b>{name}</b> 还差 {n}
    "shop.goalReady": "\u0E21\u0E35\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E1E\u0E2D\u0E0B\u0E37\u0E49\u0E2D<b>{name}</b>\u0E41\u0E25\u0E49\u0E27",
    // 金币够买 <b>{name}</b> 了！
    // 购买确认框
    "buy.title": "\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E01\u0E32\u0E23\u0E0B\u0E37\u0E49\u0E2D",
    // 确认购买
    "buy.question": "\u0E0B\u0E37\u0E49\u0E2D{name} \u0E23\u0E32\u0E04\u0E32 {price} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E44\u0E2B\u0E21?",
    // 花 {price} 金币买 {name}？
    "buy.after": "\u0E2B\u0E25\u0E31\u0E07\u0E0B\u0E37\u0E49\u0E2D\u0E08\u0E30\u0E40\u0E2B\u0E25\u0E37\u0E2D {left} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D",
    // 买完剩 {left} 金币
    "buy.ok": "\u0E0B\u0E37\u0E49\u0E2D",
    // 购买
    "buy.cancel": "\u0E22\u0E01\u0E40\u0E25\u0E34\u0E01",
    // 取消
    // ---- 暂停 ----
    "pause.title": "\u0E1E\u0E31\u0E01\u0E40\u0E01\u0E21",
    "pause.resume": "\u25B6 \u0E40\u0E25\u0E48\u0E19\u0E15\u0E48\u0E2D",
    "pause.quit": "\u0E08\u0E1A\u0E23\u0E2D\u0E1A\u0E19\u0E35\u0E49",
    "pause.stats": "{m} \u0E40\u0E21\u0E15\u0E23 \xB7 {coins} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D \xB7 {zone}",
    // ---- 结算 ----
    "over.title": "\u{1F3C1} \u0E08\u0E1A\u0E23\u0E2D\u0E1A",
    "over.newBest": "\u{1F3C6} \u0E2A\u0E16\u0E34\u0E15\u0E34\u0E43\u0E2B\u0E21\u0E48!",
    "over.why.gap": "\u0E15\u0E01\u0E2B\u0E19\u0E49\u0E32\u0E1C\u0E32",
    "over.why.obstacle": "\u0E0A\u0E19\u0E2B\u0E34\u0E19\u0E43\u0E2B\u0E0D\u0E48",
    "over.why.chaser": "\u0E2B\u0E34\u0E19\u0E22\u0E31\u0E01\u0E29\u0E4C\u0E15\u0E32\u0E21\u0E17\u0E31\u0E19",
    "over.why.quit": "\u0E08\u0E1A\u0E23\u0E2D\u0E1A\u0E40\u0E2D\u0E07",
    "over.meters": "\u0E40\u0E21\u0E15\u0E23",
    "over.runCoins": "\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E23\u0E2D\u0E1A\u0E19\u0E35\u0E49",
    "over.wallet": "\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E17\u0E35\u0E48\u0E21\u0E35",
    "over.bestM": "\u0E44\u0E01\u0E25\u0E2A\u0E38\u0E14 (\u0E21.)",
    "over.summary": "\u0E23\u0E2D\u0E1A\u0E19\u0E35\u0E49 {coins} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D \xB7 \u0E21\u0E35 {wallet} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D \xB7 \u0E44\u0E01\u0E25\u0E2A\u0E38\u0E14 {best} \u0E21.",
    "over.allBikes": "\u0E21\u0E35\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C\u0E04\u0E23\u0E1A\u0E41\u0E25\u0E49\u0E27!",
    "over.goalReady": "\u0E0B\u0E37\u0E49\u0E2D<b>{name}</b>\u0E44\u0E14\u0E49\u0E41\u0E25\u0E49\u0E27\u0E17\u0E35\u0E48\u0E42\u0E23\u0E07\u0E23\u0E16",
    "over.goalNeed": "\u0E2D\u0E35\u0E01 {n} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E08\u0E30\u0E0B\u0E37\u0E49\u0E2D<b>{name}</b>\u0E44\u0E14\u0E49",
    "over.revive": "\u0E14\u0E39\u0E42\u0E06\u0E29\u0E13\u0E32\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E02\u0E35\u0E48\u0E15\u0E48\u0E2D",
    "over.revived": "\u0E43\u0E0A\u0E49\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E02\u0E35\u0E48\u0E15\u0E48\u0E2D\u0E41\u0E25\u0E49\u0E27",
    "over.quitNoRevive": "\u0E08\u0E1A\u0E23\u0E2D\u0E1A\u0E40\u0E2D\u0E07\u0E41\u0E25\u0E49\u0E27",
    "over.double": "\u0E23\u0E31\u0E1A\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E2A\u0E2D\u0E07\u0E40\u0E17\u0E48\u0E32 +{n}",
    "over.doubled": "\u0E23\u0E31\u0E1A\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E2A\u0E2D\u0E07\u0E40\u0E17\u0E48\u0E32\u0E41\u0E25\u0E49\u0E27",
    "over.again": "\u21BB \u0E40\u0E25\u0E48\u0E19\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07",
    "over.garage": "\u0E01\u0E25\u0E31\u0E1A\u0E42\u0E23\u0E07\u0E23\u0E16",
    "dailyTasks.title": "\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49",
    "dailyTasks.claim": "\u0E23\u0E31\u0E1A\u0E23\u0E32\u0E07\u0E27\u0E31\u0E25",
    "dailyTasks.claimed": "\u0E23\u0E31\u0E1A\u0E41\u0E25\u0E49\u0E27",
    "dailyTasks.complete": "\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \xB7 {name}",
    "dailyTasks.runTitle": "\u0E1C\u0E25\u0E07\u0E32\u0E19\u0E23\u0E2D\u0E1A\u0E19\u0E35\u0E49",
    "dailyTasks.flips": "\u0E15\u0E35\u0E25\u0E31\u0E07\u0E01\u0E32 {n} \u0E04\u0E23\u0E31\u0E49\u0E07\u0E43\u0E19\u0E23\u0E2D\u0E1A\u0E40\u0E14\u0E35\u0E22\u0E27",
    "dailyTasks.distance": "\u0E02\u0E35\u0E48 {n} \u0E21. \u0E43\u0E19\u0E23\u0E2D\u0E1A\u0E40\u0E14\u0E35\u0E22\u0E27",
    "dailyTasks.coins": "\u0E40\u0E01\u0E47\u0E1A {n} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D",
    "dailyTasks.cat": "\u0E23\u0E31\u0E1A\u0E41\u0E21\u0E27\u0E02\u0E36\u0E49\u0E19\u0E23\u0E16",
    "dailyTasks.dog": "\u0E23\u0E31\u0E1A\u0E2A\u0E38\u0E19\u0E31\u0E02\u0E02\u0E36\u0E49\u0E19\u0E23\u0E16",
    "dailyTasks.eagle": "\u0E23\u0E31\u0E1A\u0E2D\u0E34\u0E19\u0E17\u0E23\u0E35\u0E23\u0E48\u0E27\u0E21\u0E17\u0E32\u0E07",
    "dailyTasks.elephant": "\u0E02\u0E36\u0E49\u0E19\u0E02\u0E35\u0E48\u0E0A\u0E49\u0E32\u0E07",
    "dailyTasks.perfect": "\u0E25\u0E07\u0E1E\u0E37\u0E49\u0E19\u0E2A\u0E27\u0E22 \u0E46 {n} \u0E04\u0E23\u0E31\u0E49\u0E07",
    "dailyTasks.gaps": "\u0E42\u0E14\u0E14\u0E02\u0E49\u0E32\u0E21\u0E40\u0E2B\u0E27 {n} \u0E41\u0E2B\u0E48\u0E07",
    "trial.watch": "\u0E14\u0E39\u0E42\u0E06\u0E29\u0E13\u0E32 \u0E25\u0E2D\u0E07\u0E02\u0E35\u0E48 1 \u0E23\u0E2D\u0E1A",
    "trial.used": "\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49\u0E25\u0E2D\u0E07\u0E41\u0E25\u0E49\u0E27",
    "trial.adPlaying": "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E40\u0E25\u0E48\u0E19\u0E42\u0E06\u0E29\u0E13\u0E32\u0E08\u0E33\u0E25\u0E2D\u0E07\u2026",
    "trial.adCancel": "\u0E1B\u0E34\u0E14\u0E01\u0E48\u0E2D\u0E19\u0E08\u0E1A",
    "trial.notFinished": "\u0E14\u0E39\u0E42\u0E06\u0E29\u0E13\u0E32\u0E08\u0E19\u0E08\u0E1A\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E25\u0E2D\u0E07\u0E02\u0E35\u0E48",
    "trial.start": "\u0E25\u0E38\u0E22\u0E40\u0E25\u0E22!",
    "trial.bike": "\u0E25\u0E2D\u0E07\u0E02\u0E35\u0E48 {name}",
    "trial.goal": "\u0E0A\u0E2D\u0E1A{name}\u0E44\u0E2B\u0E21? \u0E02\u0E32\u0E14\u0E2D\u0E35\u0E01 {n} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D",
    "trial.ready": "\u0E0B\u0E37\u0E49\u0E2D{name}\u0E44\u0E14\u0E49\u0E41\u0E25\u0E49\u0E27!",
    "trial.garage": "\u0E44\u0E1B\u0E42\u0E23\u0E07\u0E23\u0E16",
    "ad.playing": "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E40\u0E25\u0E48\u0E19\u0E42\u0E06\u0E29\u0E13\u0E32\u0E08\u0E33\u0E25\u0E2D\u0E07\u2026",
    "ad.notFinishedRevive": "\u0E14\u0E39\u0E42\u0E06\u0E29\u0E13\u0E32\u0E08\u0E19\u0E08\u0E1A\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E01\u0E25\u0E31\u0E1A\u0E21\u0E32\u0E02\u0E35\u0E48\u0E15\u0E48\u0E2D",
    "ad.notFinishedDouble": "\u0E14\u0E39\u0E42\u0E06\u0E29\u0E13\u0E32\u0E08\u0E19\u0E08\u0E1A\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E23\u0E31\u0E1A\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D\u0E2A\u0E2D\u0E07\u0E40\u0E17\u0E48\u0E32",
    // ---- 浏览器原型才有的说明文字 ----
    "proto.pageTitle": "\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C\u0E1B\u0E48\u0E32 \xB7 Jungle Moto",
    "proto.h1": "Jungle Moto \xB7 \u0E40\u0E01\u0E21\u0E15\u0E49\u0E19\u0E41\u0E1A\u0E1A",
    "proto.note": "\u0E40\u0E01\u0E21\u0E15\u0E49\u0E19\u0E41\u0E1A\u0E1A\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E25\u0E2D\u0E07\u0E40\u0E25\u0E48\u0E19 \u0E43\u0E0A\u0E49\u0E01\u0E15\u0E34\u0E01\u0E32\u0E40\u0E14\u0E35\u0E22\u0E27\u0E01\u0E31\u0E1A\u0E40\u0E01\u0E21\u0E43\u0E19 Cocos Creator",
    "proto.rotate": "\u0E2B\u0E21\u0E38\u0E19\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E41\u0E19\u0E27\u0E19\u0E2D\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E25\u0E48\u0E19\u0E40\u0E15\u0E47\u0E21\u0E08\u0E2D",
    "proto.pauseBtn": "\u0E1E\u0E31\u0E01\u0E40\u0E01\u0E21 (P)",
    "proto.muteBtn": "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E43\u0E19\u0E40\u0E01\u0E21"
  };

  // assets/scripts/lang/en.ts
  var en = {
    "game.title": "Jungle Moto",
    "game.titleThai": "\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C\u0E1B\u0E48\u0E32",
    "game.titleEn": "JUNGLE MOTO",
    "bike.starter": "Old Motorbike",
    "bike.jungle": "Jungle Green Street Bike",
    "bike.thai": "Thai Cruiser",
    "bike.gold": "Gold Rally Bike",
    "bike.blackgold": "Black & Gold Sportbike",
    "bikeDesc.starter": "Your first bike. No perks.",
    "bikeDesc.jungle": "Jump a little higher",
    "bikeDesc.thai": "Start with a shield",
    "bikeDesc.gold": "Pick up coins from farther away",
    "bikeDesc.blackgold": "Higher jumps, a shield and a small coin magnet",
    "cos.default": "Orange Tee",
    "cos.rider-floral": "Thai Floral Shirt",
    "cos.rider-explorer": "Jungle Explorer",
    "cos.rider-apron": "Night Market Apron",
    "cos.rider-songkran": "Songkran Shirt",
    "cos.cat-bandana": "Bandana",
    "cos.cat-vest": "Vest",
    "cos.cat-glasses": "Sunglasses",
    "cos.dog-bandana": "Thai Bandana",
    "cos.dog-cape": "Cape",
    "cos.dog-collar": "Collar",
    "cos.eagle-gold": "Gold Feathers",
    "cos.eagle-band": "Red Headband",
    "cos.elephant-blanket": "Woven Blanket",
    "cos.elephant-headdress": "Headdress",
    "cos.petFull": "{animal} \xB7 {item}",
    "animal.cat": "Cat",
    "animal.dog": "Dog",
    "animal.eagle": "Eagle",
    "animal.elephant": "Elephant",
    "zone.jungle": "Chiang Mai Jungle",
    "zone.bamboo": "Bamboo Grove",
    "zone.terraces": "Rice Terraces",
    "zone.temple": "Temple Ruins",
    "zone.river": "River Valley",
    "tier.0": "Warm-up",
    "tier.1": "Picking up speed",
    "tier.2": "Hard",
    "tier.3": "Extreme",
    "hint.vine": "Ride under it",
    "hint.gap": "Jump the gap",
    "crash.warning": "One more fall and the boulder catches you!",
    "blocked.dog": "Your dog took the hit",
    "blocked.shield": "Shield used",
    "dismount.gap": "Off the elephant! Get ready to jump",
    "flip.perfect": "Perfect landing!",
    "flip.one": "Flip +{coins}",
    "flip.many": "{n} flips +{coins}",
    "banner.newBest": "New record!",
    "hud.dist": "{m} m \xB7 {tier}",
    "hud.best": "Best {m} m",
    "hud.chaser": "Boulder",
    "hud.bestFlag": "Best",
    "hud.signM": "{m} m",
    "daily": "Daily bonus +{n} coins",
    "dailyShort": "(Daily bonus +{n})",
    "menu.start": "\u25B6 Start ride",
    "tut.keyCat": "Press Space again to double jump",
    "tut.touchCat": "Tap again to double jump",
    "hud.rideElephant": "Elephant ride",
    "hud.catJump": "Double jump",
    "hud.dogGuard": "Dog guard",
    "hud.eagleAloft": "Eagle flight",
    "hud.unit": "m",
    "hud.pursuit": "Boulder closing in",
    "hud.safety": "Boulder distance",
    "hud.areaTier": "{zone} \xB7 {tier}",
    "over.sameTrail": "Replay trail \xB7 #{seed}",
    "menu.preparing": "Getting ready\u2026",
    "menu.ride": "Ride",
    "menu.garage": "Garage",
    "menu.trailhead": "Back to trailhead",
    "menu.location": "Chiang Mai, Thailand",
    "menu.controls": "Tap to jump. Hold in the air to flip.",
    "menu.keys": "Press Space to jump. Hold in the air to flip.",
    "menu.record": "Best ride {n} m",
    "menu.myCoins": "Wallet \xB7 {n} coins",
    "tab.bike": "Bikes",
    "tab.rider": "Outfits",
    "tab.pet": "Pet gear",
    "tabNote.bike": "Same speed. Different perks for jumps, shields and coins.",
    "tabNote.rider": "Change your look. All outfits ride the same.",
    "tabNote.pet": "Gear shows up when your pet joins you. Tap again to remove it.",
    "shop.owned": "Owned",
    "shop.inUse": "\u2713 In use",
    "shop.equipped": "\u2713 Equipped",
    "shop.wearing": "\u2713 Wearing",
    "shop.wearingPet": "\u2713 Wearing",
    "shop.price": "{n} coins",
    "shop.notEnough": "You need {n} more coins",
    "shop.notEnoughTry": "Preview only \xB7 {n} more coins to buy",
    "shop.bought": "Bought {name}!",
    "shop.tryOn": "\u{1F512} Preview \xB7 ",
    "shop.wearingNow": "Wearing {name}",
    "shop.tryHint": "Tap gear to try it on",
    "shop.goalNext": "Next bike <b>{name}</b> \xB7 {n} coins to go",
    "shop.goalReady": "You can afford <b>{name}</b>!",
    "buy.title": "Confirm purchase",
    "buy.question": "Buy {name} for {price} coins?",
    "buy.after": "You\u2019ll have {left} coins left",
    "buy.ok": "Buy",
    "buy.cancel": "Cancel",
    "pause.title": "Paused",
    "pause.resume": "\u25B6 Resume",
    "pause.quit": "End ride",
    "pause.stats": "{m} m \xB7 {coins} coins \xB7 {zone}",
    "over.title": "\u{1F3C1} Ride complete",
    "over.newBest": "\u{1F3C6} New record!",
    "over.why.gap": "Fell into a ravine",
    "over.why.obstacle": "Hit a rock and got caught by the boulder",
    "over.why.chaser": "The boulder caught you",
    "over.why.quit": "You ended the ride",
    "over.meters": "Meters",
    "over.runCoins": "Ride coins",
    "over.wallet": "Wallet",
    "over.bestM": "Best (m)",
    "over.summary": "{coins} coins this ride \xB7 Wallet {wallet} \xB7 Best {best} m",
    "over.allBikes": "You own every bike!",
    "over.goalReady": "Get <b>{name}</b> at the garage!",
    "over.goalNeed": "{n} more coins for <b>{name}</b>",
    "over.revive": "Watch ad to revive",
    "over.revived": "Revive used",
    "over.quitNoRevive": "Ride ended",
    "over.double": "Double coins +{n}",
    "over.doubled": "\u2713 Coins doubled",
    "over.again": "\u21BB Ride again",
    "over.garage": "Garage",
    "dailyTasks.title": "Daily challenges",
    "dailyTasks.claim": "Claim",
    "dailyTasks.claimed": "Claimed",
    "dailyTasks.complete": "Challenge complete \xB7 {name}",
    "dailyTasks.runTitle": "This ride\u2019s progress",
    "dailyTasks.flips": "Land {n} flips in one ride",
    "dailyTasks.distance": "Ride {n} m in one go",
    "dailyTasks.coins": "Collect {n} coins",
    "dailyTasks.cat": "Pick up a cat",
    "dailyTasks.dog": "Pick up a dog",
    "dailyTasks.eagle": "Pick up an eagle",
    "dailyTasks.elephant": "Ride an elephant",
    "dailyTasks.perfect": "Make {n} perfect landings",
    "dailyTasks.gaps": "Jump {n} gaps",
    "trial.watch": "Watch ad \xB7 1 ride",
    "trial.used": "Tried today",
    "trial.adPlaying": "Playing a test ad\u2026",
    "trial.adCancel": "Close early",
    "trial.notFinished": "Finish the ad to try this bike",
    "trial.start": "Let\u2019s ride!",
    "trial.bike": "Test ride \xB7 {name}",
    "trial.goal": "Like the {name}? Just {n} more coins.",
    "trial.ready": "You can buy the {name}!",
    "trial.garage": "Go to garage",
    "ad.playing": "Playing a test ad\u2026",
    "ad.notFinishedRevive": "Finish the ad to revive",
    "ad.notFinishedDouble": "Finish the ad to double your coins",
    "proto.pageTitle": "Jungle Moto \xB7 Playable prototype",
    "proto.h1": "Jungle Moto \xB7 Playable prototype",
    "proto.note": "Try the ride here. The prototype and the Cocos game share the same rules.",
    "proto.rotate": "Rotate your device to play in landscape",
    "proto.pauseBtn": "Pause (P)",
    "proto.muteBtn": "Game sound"
  };

  // assets/scripts/i18n.ts
  var LANGS = { zh, th, en };
  var DEFAULT_LANG = null;
  function resolveLanguage(device, override) {
    if (override === "en" || override === "th" || override === "zh") return override;
    if (DEFAULT_LANG) return DEFAULT_LANG;
    const primary = device == null ? void 0 : device.trim().toLowerCase().split(/[-_]/)[0];
    return primary === "th" || primary === "zh" ? primary : "en";
  }
  var current = resolveLanguage();
  function setLang(l) {
    if (Object.prototype.hasOwnProperty.call(LANGS, l)) current = l;
  }
  function getLang() {
    return current;
  }
  function t(key2, params) {
    let s = LANGS[current][key2];
    if (!s) s = zh[key2];
    if (s === void 0) s = key2;
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => k in params ? String(params[k]) : m);
    return s;
  }
  function tPlain(key2, params) {
    return t(key2, params).replace(/<[^>]+>/g, "");
  }
  var bikeName = (id) => t("bike." + id);
  var cosmeticName = (id) => t("cos." + (id != null ? id : "default"));
  function cosmeticFullName(id, target) {
    return target === "rider" ? cosmeticName(id) : t("cos.petFull", { animal: animalName(target), item: cosmeticName(id) });
  }
  var animalName = (id) => t("animal." + id);
  var zoneName = (id) => t("zone." + id);
  var tierName = (index) => t("tier." + index);

  // assets/scripts/trailDebris.ts
  var pigments = {
    wood: [["#754931", "#bf8554", "#e6b57d"], ["#67483a", "#a87959", "#cc9c77"], ["#47404a", "#7f6e69", "#a08d7e"]],
    stone: [["#5c554e", "#aaa196", "#d0c4ac"], ["#61585a", "#a1968b", "#c3b7a5"], ["#424957", "#78848f", "#a1acaf"]],
    vine: [["#435339", "#7d985d", "#bec184"], ["#43533c", "#7e8c63", "#afad81"], ["#364a49", "#647d68", "#8e9c82"]],
    mud: [["#554035", "#815941", "#ab8565"], ["#514047", "#795744", "#9e7b65"], ["#353741", "#5b5151", "#786d68"]],
    water: [["#497270", "#90b3ab", "#d7e9d4"], ["#626f70", "#a6afa4", "#e0d9bf"], ["#354e5b", "#687e88", "#a3b6b7"]],
    "wet-print": [["#614736", "#795b47", "#947a60"], ["#5f4944", "#775a50", "#89756b"], ["#403d47", "#504a55", "#655f68"]],
    "water-ring": [["#587970", "#92afa3", "#c3d4c1"], ["#636f6b", "#98a298", "#bbc1ad"], ["#42515a", "#657a80", "#8a9a9a"]],
    soil: [["rgba(135,100,74,.49)", "#956f52", "#aa8469"], ["rgba(124,94,76,.45)", "#846d60", "#947668"], ["rgba(105,100,110,.41)", "#665e67", "#77717b"]],
    grit: [["#715644", "#ab8563", "#bf9b75"], ["#655044", "#997861", "#b68c71"], ["#45444d", "#756f70", "#918681"]]
  };
  function impactFragments(kind, x, road, zone, ground, random = Math.random) {
    if (kind === "boar") return [];
    const wet = kind === "mud", leaf = kind === "vine", wood = kind === "log";
    const ordinary = wet ? "mud" : leaf ? "vine" : wood ? "wood" : "stone";
    const count = wet ? 8 : leaf || kind === "rock-small" ? 7 : 9;
    const obstacle = OBSTACLES[kind], fragments = [];
    for (let i = 0; i < count; i++) {
      const material = wet && zone === "terraces" && i % 2 === 0 ? "water" : ordinary;
      const angle = random(), reach = random(), fan = i % 3;
      const size = i < 2 ? 6 + random() * 2.4 : 2.6 + random() * 2.8;
      const life = leaf ? 0.66 + random() * 0.23 : wet ? 0.39 + random() * 0.17 : 0.44 + random() * 0.23;
      const side = fan === 0 ? 0.3 : fan === 1 ? -0.3 : 0;
      const speed = fan === 0 ? 510 + reach * (wet ? 140 : 270) : fan === 1 ? -125 + reach * 126 : 105 + reach * 203;
      const originX = x + (side + (random() - 0.5) * 0.23) * obstacle.w;
      fragments.push({
        kind: "debris",
        material,
        variant: i % 4,
        x: originX,
        y: leaf ? road - VINE_CLEARANCE - random() * 48 : ground(originX) - (wet ? 2 + random() * 3 : obstacle.h * (0.2 + random() * 0.51)),
        vx: speed,
        vy: -(wet ? 140 + angle * 143 : leaf ? 84 + angle * 137 : 145 + angle * 201),
        grav: leaf ? 330 : wet ? 930 : wood ? 990 : 1370,
        life,
        max: life,
        r: material === "water" ? size * 0.86 : size,
        color: pigments[material][0][0],
        rot: (random() - 0.5) * 3.9,
        vr: (random() - 0.5) * (leaf ? 10 : 15)
      });
    }
    return fragments;
  }
  function tyreGrit(x, y, random = Math.random) {
    const life = 0.23 + random() * 0.17;
    return {
      kind: "debris",
      material: "grit",
      variant: random() < 0.5 ? 0 : 1,
      x,
      y: y - 1,
      vx: -65 - random() * 105,
      vy: -99 - random() * 102,
      grav: 940,
      life,
      max: life,
      r: 1.8 + random() * 1.8,
      color: pigments.grit[0][0],
      rot: random() * 4,
      vr: (random() - 0.5) * 13
    };
  }
  function supportPoint(elephant, walk2, front, air = 0, bikeId) {
    if (!elephant) {
      const g = bikeGeometry(bikeId);
      return { x: front ? g.front : g.rear, y: 0 };
    }
    const near = elephantToe(walk2, air, front ? 17 : -24, front ? 0.19 : 0, !front);
    const far = elephantToe(walk2, air, front ? 23 : -18, front ? 0.69 : 0.5, !front);
    const toe = near.y >= far.y ? near : far;
    return toe.y < -5 ? null : { x: toe.x * 0.95, y: toe.y * 0.95 };
  }
  function rutAt(s, x) {
    return s.map.obstacles.find((o) => o.k === "mud" && Math.abs(o.x - x) <= OBSTACLES.mud.hw);
  }
  function drySurface(s, x) {
    return !s.map.ramps.some((r) => x >= r.x + 18 && x <= r.x + r.len - MAP_STEP) && !rutAt(s, x);
  }
  function dustyContact(s, x, y) {
    return !s.isGapAt(x) && Math.abs(s.groundY(x) - y) <= 12 && drySurface(s, x);
  }
  function plantedContact(s, pose, frame2, center, front) {
    var _a3;
    const pad = supportPoint(s.ridingElephant, pose.elephantWalk, front, pose.airPose, (_a3 = s.bike) == null ? void 0 : _a3.id);
    if (!pad) return;
    const local = ridePoint(frame2, pad.x, pad.y), x = center + local.x;
    if (s.isGapAt(x)) return;
    const floor = s.groundY(x);
    if (Math.abs(floor - s.y - local.y) <= (s.ridingElephant ? 3.2 : 9)) return { x, floor };
  }
  function soilChip(kind, front, force, index, x, floor, slope, random) {
    const powder = index % 3 !== 2, reach = random();
    const life = (powder ? 0.21 : 0.17) + force * 0.09 + random() * 0.08;
    const spread = (front ? 1 : -1) * (12 + reach * (22 + force * 56));
    return {
      kind: "debris",
      material: powder ? "soil" : "grit",
      variant: index % 2,
      x,
      y: floor - 1.6,
      vx: spread,
      vy: spread * slope - 8 - random() * (12 + force * 47),
      grav: powder ? 105 : 360,
      life,
      max: life,
      r: (kind === "roll" ? 1.8 : 2.8) + force * (powder ? 3 : 1) + random() * 0.95,
      rot: Math.atan(slope) + (random() - 0.5) * 0.23,
      vr: (random() - 0.5) * (powder ? 0.6 : 8),
      color: ""
    };
  }
  function rideContactDust(s, x, y, kind, impact, walk2, random = Math.random) {
    var _a3;
    if (s.flying || s.falling) return [];
    const slope = s.groundSlope(x), scale = PLAYER_ART_SCALE / Math.hypot(1, slope);
    const force = kind === "roll" ? 0.12 : kind === "jump" ? 0.47 : Math.max(0.13, Math.min(1, impact / 1400));
    const out = [];
    const supports = kind === "land" ? 2 : 1;
    for (let i = 0; i < supports; i++) {
      const front = i === 1, at = supportPoint(s.ridingElephant, walk2, front, 0, (_a3 = s.bike) == null ? void 0 : _a3.id);
      if (!at) continue;
      const wx = x + at.x * scale;
      if (!dustyContact(s, wx, y + (wx - x) * slope)) continue;
      const floor = s.groundY(wx), count = kind === "roll" ? 1 : 1 + Math.round(force * 3);
      for (let j = 0; j < count; j++) out.push(soilChip(kind, front, force, j, wx, floor, slope, random));
    }
    return out;
  }
  function rollingDust(s, pose) {
    var _a3;
    if (!s.grounded || s.flying || s.falling) return;
    const center = s.x + s.speedNow * ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
    const at = plantedContact(s, pose, rideFrame(s, pose.visAngle, 0, pose.crashT), center, false);
    if (at && drySurface(s, at.x)) return soilChip("roll", false, 0.12, 0, at.x, at.floor, s.groundSlope(at.x), Math.random);
  }
  var wetCrossings = [[-0.94, -0.71, -0.16, 0.44], [-0.86, -0.21, 0.36, 0.82]];
  function wetStroke(s, zone, front, stroke2, x, ground, room, impact) {
    const slope = s.groundSlope(x), paddy = zone === "terraces";
    const lead = stroke2 === 0 && front, elephant = s.ridingElephant;
    let material = paddy && stroke2 % 2 === 0 ? "water" : "mud";
    let variant = lead ? 4 : stroke2, r, vx = 0, vy = 0, grav = 0, vr = 0, life;
    if (impact > 0) {
      material = paddy ? "water" : "mud";
      variant = (elephant ? 6 : 4) + (front ? 0 : 1);
      r = (paddy ? 5.6 : 4.9) + 4.5 * impact + (elephant ? 0.85 : 0);
      vx = s.speedNow * (front ? elephant ? 0.4 : 0.86 : -0.16);
      const lift = elephant ? 94 + impact * 94 : 125 + impact * 123;
      vy = vx * slope - lift;
      grav = 1110;
      life = 0.26 + 0.13 * impact;
    } else if (stroke2 === 2) {
      material = paddy ? "water-ring" : "wet-print";
      variant = elephant ? 1 : 0;
      r = Math.min(room * 0.78, elephant ? 11 : 13);
      life = paddy ? 0.37 : 0.46;
    } else {
      const size = front && stroke2 < 2 ? 6 + Math.random() * 2.4 : 2.6 + Math.random() * 2.8;
      r = size * (paddy && stroke2 % 2 === 0 ? 0.86 : 1) * (lead ? 1.04 : front ? 0.88 : 0.76);
      vx = s.speedNow * (front ? lead ? 1.24 : 0.88 : -0.2) + (Math.random() - 0.3) * 30;
      vy = vx * slope - (lead ? 136 : front ? 106 : 95) - size * (elephant ? 11 : 8);
      grav = lead ? 820 : 785;
      vr = (Math.random() - 0.5) * (lead ? 2 : 15);
      life = 0.39 + Math.random() * 0.17;
    }
    return {
      kind: "debris",
      material,
      variant,
      x,
      y: ground - 1.5,
      vx,
      vy,
      grav,
      vr,
      r,
      rot: Math.atan(slope),
      life,
      max: life,
      color: ""
    };
  }
  var RutSplash = class _RutSplash {
    constructor(ride, center) {
      this.ride = ride;
      this.center = center;
      this.stages = [0, 0];
      this.touchdown = -Infinity;
      this.impact = 0;
      this.loaded = [false, false];
      this.zone = zoneAt((center - START_X) / PX_PER_METER).zone.id;
    }
    static at(s, center, current2) {
      return (current2 == null ? void 0 : current2.ride) === s && current2.center === center ? current2 : new _RutSplash(s, center);
    }
    /** A rear contact can land in the water while the rider's centre is already ashore. */
    static landing(s, x, walk2, impact, current2) {
      var _a3;
      const scale = PLAYER_ART_SCALE / Math.hypot(1, s.groundSlope(x));
      for (const front of [false, true]) {
        const point = supportPoint(s.ridingElephant, walk2, front, 0, (_a3 = s.bike) == null ? void 0 : _a3.id);
        const rut = point && rutAt(s, x + point.x * scale);
        if (!rut) continue;
        const splash = _RutSplash.at(s, rut.x, current2);
        splash.touchdown = s.time;
        splash.impact = Math.min(1, impact / 1400);
        splash.loaded[0] = splash.loaded[1] = false;
        return splash;
      }
      return void 0;
    }
    advance(s, pose, particles) {
      var _a3;
      const half = OBSTACLES.mud.hw;
      const center = s.x + s.speedNow * ((_a3 = s.renderAheadSec) != null ? _a3 : 0);
      if (s !== this.ride || s.state !== "running" || s.falling || s.flying || Math.abs(center - this.center) > half + 70) return false;
      if (!s.grounded) return true;
      const frame2 = rideFrame(s, pose.visAngle, 0, pose.crashT);
      for (let pair = 0; pair < 2; pair++) {
        const front = pair === 0, at = plantedContact(s, pose, frame2, center, front);
        if (!at) continue;
        const { x, floor } = at, position = (x - this.center) / half;
        const loaded = !this.loaded[pair] && this.impact > (s.ridingElephant ? 0.43 : 0.55) && s.time - this.touchdown < (s.ridingElephant ? 0.115 : 0.055);
        if (Math.abs(position) > 1) {
          if (s.ridingElephant && loaded && drySurface(s, x)) {
            const slope = s.groundSlope(x), count = 1 + Math.round(this.impact * 2);
            for (let i = 0; i < count; i++) particles.push(soilChip("land", front, this.impact, i, x, floor, slope, Math.random));
            this.loaded[pair] = true;
          }
          continue;
        }
        const marks = wetCrossings[pair], first = this.stages[pair];
        while (this.stages[pair] < marks.length && position >= marks[this.stages[pair]]) this.stages[pair]++;
        if (this.stages[pair] === first) continue;
        const stroke2 = this.stages[pair] - 1, room = half - Math.abs(x - this.center);
        if (!loaded && stroke2 === 2 && room < 3) continue;
        particles.push(wetStroke(s, this.zone, front, stroke2, x, floor, room, loaded ? this.impact : 0));
        if (loaded) this.loaded[pair] = true;
      }
      return this.stages[0] < 4 || this.stages[1] < 4;
    }
  };
  function turnFragment(chip, dt) {
    chip.rot += chip.vr * dt;
    if (chip.material === "vine") chip.vx /= 1 + 2.4 * dt;
  }
  function landFragment(chip, floor) {
    chip.y = floor;
    if (chip.material === "mud" || chip.material === "water" || chip.material === "vine" || chip.material === "soil") {
      chip.vy = 0;
      chip.vx *= 0.25;
      chip.vr = 0;
      chip.life = Math.min(chip.life, chip.material === "vine" ? 0.15 : 0.075);
    } else {
      chip.vy *= chip.material === "wood" ? -0.22 : -0.35;
      chip.vx *= 0.6;
    }
  }
  function polygon(p, color, points) {
    p.setFill(color);
    p.beginPath();
    p.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]);
    p.closePath();
    p.fill();
  }
  var bark = [-1.72, -0.27, -0.91, -0.48, 1.11, -0.33, 1.88, -0.52, 1.39, -0.05, 1.8, 0.03, 0.88, 0.29, -1.68, 0.42, -1.37, 0.12, -1.92, 0.17];
  var grain = [-1.69, -0.25, -0.91, -0.46, 1.1, -0.31, 1.83, -0.49, 0.96, -0.06, -0.53, 0.02];
  var stone = [-1.1, -0.05, -0.64, -0.66, 0.29, -0.8, 1.19, -0.19, 0.69, 0.55, -0.33, 0.72, -0.93, 0.34];
  var fracture = [-0.63, -0.64, 0.28, -0.78, 1.16, -0.2, 0.17, 0.17, -0.91, 0.3];
  function drawGrit(p, chip, ink, x, y) {
    const dx = Math.cos(chip.rot) * chip.r, dy = Math.sin(chip.rot) * chip.r;
    const breadth = chip.variant ? 0.37 : 0.51, nx = -dy * breadth, ny = dx * breadth;
    const ax = x - 0.48 * dx - nx, ay = y - 0.48 * dy - ny;
    const bx = x + 0.42 * dx - 0.91 * nx, by = y + 0.42 * dy - 0.91 * ny;
    p.setFill(ink[1]);
    p.beginPath();
    p.moveTo(x - 1.12 * dx, y - 1.12 * dy);
    p.lineTo(ax, ay);
    p.lineTo(bx, by);
    p.lineTo(x + dx, y + dy);
    p.lineTo(x + 0.35 * dx + nx, y + 0.35 * dy + ny);
    p.lineTo(x - 0.52 * dx + nx, y - 0.52 * dy + ny);
    p.closePath();
    p.fill();
    if (chip.r > 2.8) {
      p.setFill(ink[2]);
      p.beginPath();
      p.moveTo(ax, ay);
      p.lineTo(bx, by);
      p.lineTo(x + 0.72 * dx - 0.19 * nx, y + 0.72 * dy - 0.19 * ny);
      p.closePath();
      p.fill();
    }
  }
  function drawTrailFragment(p, material, chip, x, y, night) {
    var _a3, _b;
    const ink = pigments[material][night < 0.28 ? 0 : night < 0.73 ? 1 : 2];
    if (material === "grit") {
      drawGrit(p, chip, ink, x, y);
      return;
    }
    if (material === "water-ring" || material === "wet-print") {
      const age = 1 - ((_a3 = chip.life) != null ? _a3 : 1) / ((_b = chip.max) != null ? _b : 1);
      p.save();
      p.translate(x, y);
      p.rotate(chip.rot);
      const radius = chip.r * (0.35 + 0.6 * Math.sqrt(age));
      const depth = chip.variant ? 1.45 : 1;
      if (material === "water-ring") {
        p.setStroke(ink[1], 1.15);
        p.beginPath();
        p.moveTo(-radius, 0);
        p.quadraticCurveTo(-radius * 0.74, -2.6 * depth, radius * 0.14, -2.2 * depth);
        p.moveTo(radius * 0.38, 1.1 * depth);
        p.quadraticCurveTo(radius * 0.86, 0.87 * depth, radius, -0.2);
        p.stroke();
      } else {
        p.setFill(ink[0]);
        p.beginPath();
        p.moveTo(-radius, -0.12);
        p.quadraticCurveTo(-radius * 0.31, -1.4 * depth, radius * 0.66, -0.71 * depth);
        p.lineTo(radius, -0.12);
        p.quadraticCurveTo(radius * 0.52, 0.94 * depth, -radius * 0.39, 0.82 * depth);
        p.closePath();
        p.fill();
      }
      p.restore();
      return;
    }
    const v = chip.variant || 0, wet = material === "mud" || material === "water";
    p.save();
    p.translate(x, y);
    p.rotate(wet && v < 4 ? Math.atan2(chip.vy, chip.vx) : chip.rot);
    const backwards = wet && v >= 4 && v % 2 !== 0;
    const flattened = wet && v >= 6 || v < 4 && v % 2 !== 0;
    p.scale(backwards ? -chip.r : chip.r, chip.r * (flattened ? 0.76 : 1));
    if (material === "soil") {
      p.setFill(ink[0]);
      p.beginPath();
      p.moveTo(-1.85, 0.14);
      p.quadraticCurveTo(-1.23, -0.03, -0.76, -0.23);
      p.quadraticCurveTo(-0.41, -0.41, -0.13, -0.29);
      p.quadraticCurveTo(0.27, -0.71, 0.67, -0.29);
      p.quadraticCurveTo(0.92, -0.22, 1.27, -0.18);
      p.quadraticCurveTo(1.72, 0.05, 1.95, 0.11);
      p.quadraticCurveTo(0.05, 0.37, -1.85, 0.14);
      p.closePath();
      p.fill();
    } else if (material === "wood") {
      if (v === 2) p.scale(0.62, 1.35);
      polygon(p, ink[0], bark);
      polygon(p, ink[1], grain);
      if (chip.r > 4) {
        p.setStroke(ink[2], 0.16);
        p.beginPath();
        p.moveTo(-1.13, -0.19);
        p.lineTo(0.94, -0.24);
        p.stroke();
      }
    } else if (material === "stone") {
      if (v % 2) p.scale(-1, 0.87);
      polygon(p, ink[0], stone);
      polygon(p, v === 1 ? ink[2] : ink[1], fracture);
    } else if (material === "vine") {
      p.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(chip.rot * 0.8 + v)));
      p.setFill(ink[v === 2 ? 0 : 1]);
      p.beginPath();
      if (v === 2) {
        p.moveTo(-1.85, -0.75);
        p.quadraticCurveTo(-0.94, 0.91, 0.02, 0.27);
        p.quadraticCurveTo(1.14, -0.59, 1.64, 0.38);
        p.quadraticCurveTo(1.04, -0.14, 0.19, 0.54);
        p.quadraticCurveTo(-1.04, 1.28, -1.85, -0.75);
      } else {
        p.moveTo(-1.5, 0.11);
        p.quadraticCurveTo(-0.22, -1.19, 1.74, -0.35);
        p.quadraticCurveTo(0.6, -0.14, 0.24, 0.43);
        p.quadraticCurveTo(-0.51, 0.83, -1.5, 0.11);
      }
      p.closePath();
      p.fill();
      if (v !== 2 && chip.r > 3.5) {
        p.setStroke(ink[2], 0.15);
        p.beginPath();
        p.moveTo(-1.12, 0.12);
        p.quadraticCurveTo(-0.1, 0.01, 1.12, -0.22);
        p.stroke();
      }
    } else if (wet && v >= 4) {
      p.setFill(ink[1]);
      p.beginPath();
      p.moveTo(-1.65, 0.15);
      p.quadraticCurveTo(-0.35, 0.19, 0.5, -0.85);
      p.quadraticCurveTo(0.83, -1.19, 0.95, -1.09);
      p.quadraticCurveTo(0.91, -0.69, 0.62, -0.4);
      p.quadraticCurveTo(1.26, -0.72, 1.49, -0.54);
      p.quadraticCurveTo(0.81, 0.41, -0.22, 0.48);
      p.quadraticCurveTo(-1.02, 0.52, -1.65, 0.15);
      p.closePath();
      p.fill();
      p.setStroke(ink[2], 0.16);
      p.beginPath();
      p.moveTo(-0.92, 0.12);
      p.quadraticCurveTo(-0.1, -0.05, 0.52, -0.76);
      p.stroke();
    } else if (material === "water" && v === 0) {
      p.setFill(ink[0]);
      p.beginPath();
      p.moveTo(-2.14, 0.25);
      p.quadraticCurveTo(-0.87, 0.4, 0.73, -0.93);
      p.quadraticCurveTo(0.61, -0.35, 0.36, -0.07);
      p.quadraticCurveTo(1.18, -0.56, 1.75, -0.44);
      p.quadraticCurveTo(0.95, 0.53, 0.14, 0.64);
      p.quadraticCurveTo(-0.96, 0.82, -2.14, 0.25);
      p.closePath();
      p.fill();
      p.setStroke(ink[2], 0.22);
      p.beginPath();
      p.moveTo(-1.58, 0.31);
      p.quadraticCurveTo(-0.56, 0.36, 0.53, -0.65);
      p.stroke();
    } else {
      p.setFill(ink[v === 3 ? 0 : 1]);
      p.beginPath();
      p.moveTo(-1.38, 0.13);
      p.quadraticCurveTo(-0.51, -0.04, -0.03, -0.53);
      p.quadraticCurveTo(0.83, -0.97, 1.04, -0.15);
      p.quadraticCurveTo(1.16, 0.64, 0.31, 0.61);
      p.quadraticCurveTo(-0.46, 0.5, -1.38, 0.13);
      p.closePath();
      p.fill();
      if (material === "water" || chip.r > 4.8) {
        p.setStroke(ink[2], 0.18);
        p.beginPath();
        p.moveTo(0.1, -0.34);
        p.quadraticCurveTo(0.44, -0.53, 0.64, -0.37);
        p.stroke();
      }
    }
    p.restore();
  }

  // assets/scripts/GameView.ts
  var PLAYER_SCREEN_X = 210;
  var BASE_ZOOM = RIDE_ZOOM;
  var eagleFlightSec = animalById("eagle").durationSec;
  var OB_ART = { "rock-small": "ob-rock-small", "rock-big": "ob-rock-big", log: "ob-log", mud: "ob-mud", vine: "ob-vine-canopy" };
  var OB_ART_TEMPLE = { "rock-small": "ob-block", "rock-big": "ob-pillar" };
  var ZONE_PAL = {
    jungle: { sky: ["#4fb9ec", "#7ccbea", "#b4e6e2", "#e4f5c8"], far: "#9ccfb8", near: "#6fb18a", tree: "#86bf95", trunk: "#8fa884", dirt: "#82583c", dirtLight: "#ac7953", grassDark: "#445b3a", grass: "#718b48" },
    bamboo: { sky: ["#6fc0d6", "#9fd6d3", "#c8ead0", "#eef7d6"], far: "#a9d3b0", near: "#7fbf86", tree: "#9fd08a", trunk: "#a8c98a", dirt: "#765335", dirtLight: "#a07c4b", grassDark: "#53633a", grass: "#8a9a53" },
    terraces: { sky: ["#62bdf0", "#90d3f0", "#bfe9f0", "#f3f7d2"], far: "#b7d9a0", near: "#9cc874", tree: "#9ccf7a", trunk: "#9aaa7a", dirt: "#886444", dirtLight: "#b68e5e", grassDark: "#646936", grass: "#9ca747" },
    temple: { sky: ["#e9a46a", "#efbd85", "#f4d6a0", "#f9ecc9"], far: "#c9b48e", near: "#a99a72", tree: "#9fb886", trunk: "#a49a7c", dirt: "#82624e", dirtLight: "#b18b69", grassDark: "#5d6240", grass: "#8b995d" },
    river: { sky: ["#4eb0e0", "#7bc6e8", "#a8dcef", "#d8f1ef"], far: "#8cc2c4", near: "#5fa58f", tree: "#6fae8a", trunk: "#7f9a80", dirt: "#6c5140", dirtLight: "#a58165", grassDark: "#3e624b", grass: "#719752" }
  };
  function mixHex(a, b, t2) {
    if (t2 <= 0) return a;
    if (t2 >= 1) return b;
    const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
    let out = "#";
    for (let i = 0; i < 3; i++) out += Math.round(p(a, i) + (p(b, i) - p(a, i)) * t2).toString(16).padStart(2, "0");
    return out;
  }
  function timeOfDay(d) {
    const p = (d % 6e3 + 6e3) % 6e3 / 6e3;
    const ramp2 = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));
    let dusk = 0, night = 0;
    if (p < 0.3) {
    } else if (p < 0.42) dusk = ramp2(0.3, 0.42);
    else if (p < 0.52) {
      dusk = 1 - ramp2(0.42, 0.52);
      night = ramp2(0.42, 0.52);
    } else if (p < 0.75) night = 1;
    else if (p < 0.85) {
      night = 1 - ramp2(0.75, 0.85);
      dusk = ramp2(0.75, 0.85);
    } else dusk = 1 - ramp2(0.85, 1);
    return { dusk, night };
  }
  var SKY_DUSK = ["#f08a5d", "#f4a273", "#f7b98b", "#fbe0b0"];
  var SKY_NIGHT = ["#0b1a3a", "#152750", "#1f3460", "#36507a"];
  function paletteAt(distanceM) {
    const raw = zonePalette(distanceM), tod = timeOfDay(distanceM);
    const tint = (c) => mixHex(mixHex(c, "#d98a6a", tod.dusk * 0.3), "#1c2a48", tod.night * 0.5);
    return {
      sky: raw.sky.map((c, i) => mixHex(mixHex(c, SKY_DUSK[i], tod.dusk), SKY_NIGHT[i], tod.night)),
      far: tint(raw.far),
      near: tint(raw.near),
      tree: tint(raw.tree),
      trunk: tint(raw.trunk),
      dirt: tint(raw.dirt),
      dirtLight: tint(raw.dirtLight),
      grassDark: tint(raw.grassDark),
      grass: tint(raw.grass)
    };
  }
  function zonePalette(distanceM) {
    const z = zoneAt(distanceM);
    const next = zoneAt(z.startM + z.zone.lengthM + 1).zone;
    const k = Math.max(0, (z.t - 0.88) / 0.12);
    const a = ZONE_PAL[z.zone.id], b = ZONE_PAL[next.id];
    return {
      sky: a.sky.map((c, i) => mixHex(c, b.sky[i], k)),
      far: mixHex(a.far, b.far, k),
      near: mixHex(a.near, b.near, k),
      tree: mixHex(a.tree, b.tree, k),
      trunk: mixHex(a.trunk, b.trunk, k),
      dirt: mixHex(a.dirt, b.dirt, k),
      dirtLight: mixHex(a.dirtLight, b.dirtLight, k),
      grassDark: mixHex(a.grassDark, b.grassDark, k),
      grass: mixHex(a.grass, b.grass, k)
    };
  }
  function hash2(i) {
    const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function ridge(x) {
    return 0.5 + 0.25 * Math.sin(x * 4e-3) + 0.15 * Math.sin(x * 0.011 + 1.3) + 0.1 * Math.sin(x * 0.027 + 0.7);
  }
  function rand(a, b) {
    return a + Math.random() * (b - a);
  }
  var GameView = class {
    /**
     * 画面分层(从下到上): back = 天空/地形/障碍; mid = 角色身上的矢量小件(围巾、篮子); spriteLayer = 角色零件贴图;
     * front = 藤蔓/巨石/粒子; textLayer = 文字。
     */
    constructor(graphicsNode, textLayer, midNode, spriteLayer, frontNode, skyNode, decorLayer, panoramaLayer, earthNodes, boards) {
      this.boarDust = new BoarDust();
      this.scrollX = 0;
      this.camY = 0;
      this.time = 0;
      this.wheelA = 0;
      this.wheelSweep = 0;
      this.visAngle = 0;
      this.motionPreference = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
      this.shake = 0;
      this.flash = 0;
      this.landT = 0;
      this.crashT = 0;
      this.landK = 1;
      this.fallT = 0;
      /** 刚升到新的速度段(GameManager 设): 风线变密、镜头往后拉一点。 */
      this.boostT = 0;
      this.trail = [];
      this.rings = [];
      /** 结束动画进行中(巨石压过来): 骑手手脚乱挥。 */
      this.dying = false;
      this.dazeT = 0;
      this.squashed = false;
      this.boulderVisX = PLAYER_SCREEN_X - 320;
      this.boulderRoll = 0;
      this.stoneWorldX = 0;
      this.stoneDustDistance = 0;
      /** 'running' 时画追兵贴近的红边 / 风线。 */
      this.running = false;
      this.best = 0;
      this.outfit = null;
      this.particles = [];
      /** 换装(纯外观): target -> 衣服 id。 */
      this.wear = {};
      this.tuck = 0;
      this.airPose = 0;
      /** 结束动画: 被撞飞 / 掉崖时人和车各自打着转飞出去。 */
      this.wreck = null;
      this.trumpetT = 0;
      this.rideRotation = {};
      this.eaglePerchedAt = -Infinity;
      this.eagleBoardAt = -Infinity;
      this.elephantBoardAt = -Infinity;
      this.elephantWalk = 0;
      this.hopIn = null;
      this.runaways = [];
      this.camV = 0;
      /** 镜头缩放(默认 0.8 = 比原来多看 25%; 快 / 飞高时再拉远)。 */
      this.zoom = BASE_ZOOM;
      /** 这一帧世界里看得见的横向范围(世界 x)和底边(屏幕 y)。 */
      this.vx0 = 0;
      this.vx1 = 960;
      this.vBottom = 600;
      /** 画文字时当前的世界缩放(在世界层里 = zoom, 在界面层 = 1)。 */
      this.textZoom = 1;
      this.pal = ZONE_PAL.jungle;
      this.tod = { dusk: 0, night: 0 };
      this.floaters = [];
      var _a3, _b, _c, _d, _e, _f, _g, _h, _i;
      this.gBack = (_a3 = graphicsNode.getComponent(Graphics)) != null ? _a3 : graphicsNode.addComponent(Graphics);
      this.gSky = skyNode ? (_b = skyNode.getComponent(Graphics)) != null ? _b : skyNode.addComponent(Graphics) : this.gBack;
      this.gMid = midNode ? (_c = midNode.getComponent(Graphics)) != null ? _c : midNode.addComponent(Graphics) : this.gBack;
      this.gFront = frontNode ? (_d = frontNode.getComponent(Graphics)) != null ? _d : frontNode.addComponent(Graphics) : this.gBack;
      this.pen = new Pen(this.gBack);
      this.gEarth = earthNodes ? earthNodes.base.addComponent(Graphics) : this.gBack;
      if (earthNodes) {
        const mask = earthNodes.mask.addComponent(Mask);
        mask.type = Mask.Type.GRAPHICS_STENCIL;
        this.gEarthMask = earthNodes.mask.getComponent(Graphics);
        this.earth = new SpritePainter(this.pen, earthNodes.mask);
      }
      this.art = new PenArt(this.pen);
      this.labels = { parent: textLayer, nodes: [], used: 0 };
      this.signLabels = { parent: (_e = boards == null ? void 0 : boards.labels) != null ? _e : textLayer, nodes: [], used: 0 };
      this.signs = new SpritePainter(this.pen, (_g = (_f = boards == null ? void 0 : boards.art) != null ? _f : spriteLayer) != null ? _g : textLayer);
      this.sprites = new SpritePainter(this.pen, spriteLayer != null ? spriteLayer : textLayer);
      this.decor = new SpritePainter(this.pen, (_h = decorLayer != null ? decorLayer : spriteLayer) != null ? _h : textLayer);
      this.panorama = new SpritePainter(this.pen, (_i = panoramaLayer != null ? panoramaLayer : decorLayer) != null ? _i : textLayer);
    }
    setSize(w, h) {
      this.pen.W = w;
      this.pen.H = h;
    }
    get W() {
      return this.pen.W;
    }
    get H() {
      return this.pen.H;
    }
    /** 世界坐标 → 屏幕坐标(考虑镜头缩放, 缩放中心是玩家)。给 HUD 用(金币飞向金币栏)。 */
    worldToScreen(s, x, y) {
      const z = this.zoom, pivotY = this.SY(rideRenderY(s));
      return [PLAYER_SCREEN_X + (this.SX(x) - PLAYER_SCREEN_X) * z, pivotY + (this.SY(y) - pivotY) * z];
    }
    SX(x) {
      return x - this.scrollX;
    }
    SY(y) {
      return y - this.camY;
    }
    // ------------------------------------------------------------ 每帧
    /** 相机 + 姿态 + 粒子推进。 */
    update(dt, s) {
      this.time += dt;
      this.scrollX = s.x + s.speedNow * s.renderAheadSec - PLAYER_SCREEN_X;
      this.wheelSweep = s.speedNow * dt / (bikeGeometry(s.bike.id).tyre * PLAYER_ART_SCALE * Math.max(0.55, Math.cos(this.visAngle)));
      this.wheelA += this.wheelSweep;
      updateRideCamera(this, s, dt, this.boostT);
      if (this.running) {
        if (advanceStone(this, s, dt, PLAYER_SCREEN_X) && stoneInView(this.boulderVisX, PLAYER_SCREEN_X, this.zoom)) {
          const contact = stoneContact(s, this.stoneWorldX);
          if (contact.grounded) this.dust(contact.x, contact.y - 2, 1, "#ad875e");
        }
        const onBike = !s.ridingElephant && !s.flying;
        const emit = (exhaust) => emissionPoint(
          s,
          this.visAngle,
          this.fallT,
          this.crashT,
          this.wheelA,
          landingLoad(this.landT, this.landK),
          exhaust
        );
        if (onBike && Math.random() < 12 * dt) {
          const at = emit(true);
          this.particles.push({ kind: "dust", x: at.x, y: at.y, vx: rand(-70, -30), vy: rand(-30, -5), grav: -20, life: rand(0.3, 0.5), max: 0.5, r: rand(2, 3.5), color: "#c8ccd2", rot: 0, vr: 0 });
        }
        if (s.grounded && onBike && s.speedNow > 560 && Math.random() < 17 * dt) {
          const at = emit(false);
          if (dustyContact(s, at.x, at.y)) this.particles.push(tyreGrit(at.x, s.groundY(at.x)));
        }
      }
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.grav * dt;
        p.life -= dt;
        if (p.kind === "dust") {
          p.r += 16 * dt;
          p.vx *= 0.96;
        }
        if (p.kind === "debris") {
          turnFragment(p, dt);
          const g = s.groundY(p.x);
          if (p.y > g && !s.isGapAt(p.x)) landFragment(p, g);
        }
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      if (this.particles.length > 300) this.particles.splice(0, this.particles.length - 300);
      for (const f of this.floaters) {
        f.y -= 55 * dt;
        f.life -= dt;
      }
      this.floaters = this.floaters.filter((f) => f.life > 0);
      this.shake = Math.max(0, this.shake - dt * 30);
      this.flash = Math.max(0, this.flash - dt);
      this.landT = Math.max(0, this.landT - dt);
      this.crashT = Math.max(0, this.crashT - dt);
      this.dazeT = Math.max(0, this.dazeT - dt);
      this.boostT = Math.max(0, this.boostT - dt);
      for (const r of this.rings) r.life -= dt;
      this.rings = this.rings.filter((r) => r.life > 0);
      for (const point of this.trail) point.life -= dt;
      this.trail = this.trail.filter((point) => point.life > 0);
      if (this.hopIn && s.time - this.hopIn.startedAt >= HOP_SECONDS) this.hopIn = null;
      if (s.ridingElephant && s.grounded) this.elephantWalk += strideAdvance(s.speedNow, dt, this.visAngle, 0.95 * PLAYER_ART_SCALE, ELEPHANT_STRIDE);
      this.trumpetT = Math.max(0, this.trumpetT - dt);
      for (const r of this.runaways) stepLeavingAnimal(s, r, dt);
      this.runaways = this.runaways.filter((r) => r.life > 0);
      const wantTuck = !s.grounded && s.flipAngle > 0 ? 1 : 0;
      this.tuck += (wantTuck - this.tuck) * Math.min(1, dt * 14);
      this.fallT = s.falling ? this.fallT + dt : 0;
      const wantAir = !s.grounded && !s.flying && !s.falling && s.airT > 0.12 ? 1 : 0;
      this.airPose += (wantAir - this.airPose) * Math.min(1, dt * (wantAir ? 6 : 14));
      if (this.running && s.grounded && Math.random() < (s.ridingElephant ? 13 : 22) * dt) {
        const powder = rollingDust(s, this);
        if (powder) this.particles.push(powder);
      }
      if (this.rutSplash && (!this.running || !this.rutSplash.advance(s, this, this.particles))) {
        this.rutSplash = void 0;
      }
    }
    /** sim 事件 → 粒子 / 飘字。返回要显示的提示文字(没有 = null)。 */
    onEvent(e, s) {
      switch (e.type) {
        case "boar-step":
          this.boarDust.add(s, e);
          break;
        case "jump":
          if (e.double) this.spark(e.x, e.y - 20, 8, "#fff3b0");
          else this.particles.push(...rideContactDust(s, e.x, e.y, "jump", 0, this.elephantWalk));
          break;
        case "land": {
          const k = Math.min(1, (e.impact || 0) / 1400);
          const wet = RutSplash.landing(s, e.x, this.elephantWalk, e.impact, this.rutSplash);
          if (wet) this.rutSplash = wet;
          if (!wet || !s.ridingElephant) this.particles.push(...rideContactDust(s, e.x, e.y, "land", e.impact, this.elephantWalk));
          this.landT = 0.16;
          this.landK = 0.5 + k * 0.8;
          if (k > 0.55) {
            this.shake = Math.max(this.shake, 4 * k);
            if (!wet) this.rings.push({ x: e.x, y: e.y, life: 0.45, rot: Math.atan(s.groundSlope(e.x)) });
          }
          break;
        }
        case "flip":
          this.floaters.push({ x: e.x, y: e.y - 110, text: (e.perfect ? t("flip.perfect") : "") + (e.flips > 1 ? t("flip.many", { n: e.flips, coins: e.coins }) : t("flip.one", { coins: e.coins })), color: e.perfect ? "#7dffb0" : "#ffe066", life: 1.1 });
          this.spark(e.x, e.y - 30, 10 + e.flips * 4 + (e.perfect ? 10 : 0), e.perfect ? "#7dffb0" : "#ffe066");
          break;
        case "crash":
          this.shake = Math.max(this.shake, 9);
          this.crashT = 0.55;
          this.dazeT = 1.3;
          this.dust(e.x, e.y, 14);
          break;
        case "blocked":
          if (e.by === "shield") this.spark(e.x, e.y - 30, 16, "#8be9ff");
          this.shake = Math.max(this.shake, 4);
          break;
        case "shatter":
          if (e.kind === "boar") {
            this.runaways.push({ animal: "boar", x: e.x, y: s.groundY(e.x) - 4, vx: (s.speedNow || 500) + 240, vy: -520, g: 1400, life: 1, spin: 0 });
            this.dust(e.x, e.y, 10);
          } else this.shatter(s, e.kind, e.x, e.y);
          break;
        case "mud":
          this.rutSplash = RutSplash.at(s, e.x, this.rutSplash);
          break;
        case "coin":
          this.spark(e.x, e.y, 6, "#ffd23f");
          break;
        // 金币本身会飞向金币栏(GameManager), 不再冒 +1
        case "mount":
          beginPickupRotation(s, rideFrame(s, this.visAngle, this.fallT, this.crashT), this.rideRotation);
          startActorBoarding(s, this, e.animal);
          this.spark(s.x, s.y - 40, 14, "#ffe066");
          if (e.animal === "elephant") {
            this.elephantBoardAt = s.time;
            this.elephantWalk = 0;
            this.trumpetT = 0.9;
            this.dust(s.x, s.y - 10, 16, "#e8dcc0");
            this.landT = 0.16;
          }
          if (e.animal === "eagle") {
            this.eagleBoardAt = s.time;
            this.dust(s.x - 10, s.y - 70, 10, "#f4efe2");
          }
          break;
        case "perch":
          this.eaglePerchedAt = s.time;
          startEaglePerch(s, rideFrame(s, this.visAngle, this.fallT, this.crashT), this);
          break;
        case "dismount":
          if (e.animal === "eagle" && e.reason !== "hit") break;
          this.dust(s.x, s.y - 20, 10);
          this.runaways.push(leavingAnimal(s, rideFrame(s, this.visAngle, this.fallT, this.crashT), this, e.animal, landingLoad(this.landT, this.landK)));
          break;
        default:
          break;
      }
    }
    // ------------------------------------------------------------ 特效
    dust(x, y, n, color = "#d9c39a") {
      for (let i = 0; i < n; i++) {
        this.particles.push({ kind: "dust", x: x + rand(-14, 14), y: y - rand(0, 10), vx: rand(-90, 40), vy: rand(-90, -10), grav: 60, life: rand(0.35, 0.7), max: 0.7, r: rand(4, 9), color, rot: 0, vr: 0 });
      }
    }
    spark(x, y, n, color) {
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), v = rand(80, 260);
        this.particles.push({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 200, life: rand(0.3, 0.6), max: 0.6, r: rand(2, 4), color, rot: 0, vr: 0 });
      }
    }
    debris(x, y, n, colors, spread, up) {
      for (let i = 0; i < n; i++) {
        this.particles.push({ kind: "debris", x: x + rand(-spread, spread), y: y - rand(0, up), vx: rand(80, 420), vy: rand(-420, -120), grav: 1500, life: rand(0.6, 1), max: 1, r: rand(3, 7), color: colors[i % colors.length], rot: rand(0, 6), vr: rand(-12, 12) });
      }
    }
    shatter(s, kind, x, y) {
      this.particles.push(...impactFragments(kind, x, y, zoneAt((x - START_X) / PX_PER_METER).zone.id, (wx) => s.groundY(wx)));
      if (kind !== "vine" && kind !== "mud") this.dust(x, y, 4, "#cdb48a");
    }
    // ------------------------------------------------------------ 画
    draw(s, hints) {
      var _a3, _b, _c, _d;
      const p = this.pen;
      this.gMid.clear();
      this.gFront.clear();
      this.gBack.clear();
      this.gEarth.clear();
      (_a3 = this.gEarthMask) == null ? void 0 : _a3.clear();
      p.setTarget(this.gSky);
      p.clear();
      this.sprites.begin();
      this.decor.begin();
      this.panorama.begin();
      (_b = this.earth) == null ? void 0 : _b.begin();
      this.signs.begin();
      this.labels.used = this.signLabels.used = 0;
      const midM = (this.scrollX + this.W / 2 - START_X) / PX_PER_METER;
      this.pal = paletteAt(midM);
      this.tod = timeOfDay(midM);
      const d = this.tod.dusk, n = this.tod.night;
      const tintRGB = (r, g, b) => [
        Math.round(r * (1 - d * 0.12) * (1 - n * 0.5) + 28 * n * 0.5),
        Math.round(g * (1 - d * 0.25) * (1 - n * 0.5) + 42 * n * 0.5),
        Math.round(b * (1 - d * 0.35) * (1 - n * 0.5) + 72 * n * 0.5)
      ];
      const ambient = tintRGB(255, 255, 255);
      const actors = n > 0 ? [
        ambient[0] + (250 - ambient[0]) * n * 0.5,
        ambient[1] + (245 - ambient[1]) * n * 0.5,
        ambient[2] + (255 - ambient[2]) * n * 0.5
      ] : ambient;
      this.sprites.tint = this.signs.tint = ambient;
      this.decor.tint = tintRGB(237, 244, 235);
      p.save();
      const reduced = (_c = this.motionPreference) == null ? void 0 : _c.matches;
      if (this.shake > 0 && !reduced) {
        const [x, y] = impactOffset(this.time, this.shake);
        p.translate(x, y);
      }
      this.drawSky(s.seed);
      const z = this.zoom, pivotY = this.SY(rideRenderY(s));
      this.vx0 = this.scrollX + PLAYER_SCREEN_X - PLAYER_SCREEN_X / z - 40;
      this.vx1 = this.scrollX + PLAYER_SCREEN_X + (this.W - PLAYER_SCREEN_X) / z + 40;
      this.vBottom = pivotY + (this.H - pivotY) / z + 60;
      p.save();
      p.translate(PLAYER_SCREEN_X, pivotY);
      p.scale(z, z);
      p.translate(-PLAYER_SCREEN_X, -pivotY);
      this.textZoom = z;
      this.drawBackTrees(s);
      p.setTarget(this.gBack);
      drawTrailFireflies(
        this.art,
        this.vx0,
        this.vx1,
        this.scrollX,
        this.camY,
        (x) => s.groundY(x),
        (x) => s.isGapAt(x),
        this.time,
        this.tod.night,
        !!reduced
      );
      this.drawTerrain(s);
      visitTrailMaterial(s, this.vx0, this.vx1, (name, x, y, angle, sx, sy) => {
        if (!this.signs.has(name)) return;
        this.signs.save();
        this.signs.translate(this.SX(x), this.SY(y));
        this.signs.rotate(angle);
        this.signs.scale(sx, sy);
        this.signs.part(name);
        this.signs.restore();
      });
      this.drawRamps(s);
      this.drawSigns(s);
      this.drawBestFlag(s);
      this.drawObjects(s, actors);
      p.setTarget(this.gMid);
      this.drawRunaways();
      this.drawTrail(s);
      this.drawPlayer(s);
      this.drawWreck(s);
      this.sprites.tint = ambient;
      p.setTarget(this.gFront);
      this.drawVines(s.map);
      this.drawBoulder(s);
      this.boarDust.draw(this.art, s, this.scrollX, this.camY);
      this.drawParticles();
      if (this.dazeT > 0 && !s.mount.animal && !this.squashed) this.drawDazeStars(PLAYER_SCREEN_X + 6, this.SY(rideRenderY(s)) - 102 * PLAYER_ART_SCALE);
      for (const h of hints) this.text(h.text, this.SX(h.x), this.SY(h.y), 15, "#ffffff", true);
      p.restore();
      this.textZoom = 1;
      this.drawForeground(s);
      if (this.running) {
        if (!reduced) this.drawSpeedLines(s);
        this.drawDanger(s);
      }
      p.restore();
      if (this.flash > 0 && !reduced) p.fillRect(0, 0, this.W, this.H, `rgba(255,255,255,${Math.min(1, this.flash * 4)})`);
      for (const pool of [this.labels, this.signLabels]) {
        for (let i = pool.used; i < pool.nodes.length; i++) pool.nodes[i].node.active = false;
      }
      this.signs.end();
      this.sprites.end();
      this.decor.end();
      this.panorama.end();
      (_d = this.earth) == null ? void 0 : _d.end();
      p.setTarget(this.gBack);
    }
    /** 文字 / emoji 用 Label 节点池(Graphics 画不了字)。x, y 是屏幕坐标。 */
    text(str, x, y, size, color, bubble = false, scaleX = 1, pool = this.labels) {
      if (bubble) {
        const w = str.length * size * 0.95 + 18;
        this.pen.fill = "rgba(20,20,20,.72)";
        this.pen.roundRect(x - w / 2, y - 14, w, 28, 14);
        this.pen.doFill();
      }
      let label = pool.nodes[pool.used];
      if (!label) {
        const n = new Node("txt");
        n.layer = pool.parent.layer;
        pool.parent.addChild(n);
        label = n.addComponent(Label);
        pool.nodes.push(label);
      }
      pool.used++;
      label.node.active = true;
      label.string = str;
      label.fontSize = size;
      label.lineHeight = Math.ceil(size * 1.25);
      label.color = new Color().fromHEX(color);
      const [sx, sy] = this.pen.toScreen(x, y);
      label.node.setPosition(sx - this.W / 2, this.H / 2 - sy, 0);
      label.node.setScale(scaleX * this.textZoom, this.textZoom, 1);
    }
    drawSky(seed) {
      var _a3, _b, _c, _d;
      const p = this.pen, W = this.W, H = this.H;
      const painted = paintValleyPanorama(
        this.scrollX,
        W,
        H,
        (name) => this.panorama.has(name),
        (name, x, y, sx, sy, alpha) => {
          p.save();
          p.translate(x, y);
          p.scale(sx, sy);
          p.alpha = alpha;
          this.panorama.part(name);
          p.restore();
        },
        ((_a3 = this.motionPreference) == null ? void 0 : _a3.matches) ? void 0 : (name, x, y, sx, sy, alpha) => drawValleyWater(this.art, name, x, y, sx, sy, alpha, this.time, W)
      );
      if (painted) {
        lightValley(this.art, W, H, this.tod.dusk, this.tod.night, this.time);
        drawValleyDetails(
          this.art,
          this.scrollX,
          W,
          H,
          (name) => this.panorama.has(name),
          this.tod.night,
          this.time,
          !!((_b = this.motionPreference) == null ? void 0 : _b.matches)
        );
        drawValleyBirds(this.art, this.scrollX, W, H, this.time, this.tod.night, !!((_c = this.motionPreference) == null ? void 0 : _c.matches));
        return;
      }
      const sk = this.pal.sky, N = 24;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1) * 3, k = Math.min(2, Math.floor(u));
        p.fillRect(-30, -30 + i * (H + 60) / N, W + 60, (H + 60) / N + 1, mixHex(sk[k], sk[k + 1], u - k));
      }
      const tod = this.tod;
      if (tod.night > 0.05) {
        for (let i = 0; i < 40; i++) {
          const tw = 0.5 + 0.5 * Math.sin(this.time * (1 + hash2(i + 7) * 2) + i);
          p.fillRect(hash2(i) * W, hash2(i + 3) * H * 0.55, 2, 2, `rgba(255,255,255,${(tod.night * tw).toFixed(2)})`);
        }
      }
      const sunY = 80 + tod.dusk * 90 + tod.night * 300;
      if (tod.night < 0.95) {
        const a = 1 - tod.night;
        p.fillCircle(W - 160, sunY, 70, `rgba(255,${Math.round(240 - tod.dusk * 90)},${Math.round(170 - tod.dusk * 90)},${(0.35 * a).toFixed(2)})`);
        p.fillCircle(W - 160, sunY, 40, mixHex("#fff8c8", "#ffb070", tod.dusk));
      }
      if (tod.night > 0.05) {
        p.alpha = tod.night;
        p.fillCircle(170, 90, 50, "rgba(245,245,225,.12)");
        p.fillCircle(170, 90, 30, "#f2f0da");
        p.fillCircle(160, 82, 7, "#e0dcc0");
        p.fillCircle(180, 100, 5, "#e0dcc0");
        p.fillCircle(181, 79, 3.5, "#e0dcc0");
        p.alpha = 1;
      }
      for (let i = 0; i < 4; i++) {
        const x = ((i * 300 - this.scrollX * 0.05 - this.time * 8) % 1200 + 1200) % 1200 - 120;
        const y = 50 + hash2(i + 40) * 60;
        const cloud = mixHex(mixHex("#f4fbff", "#ffd9c0", this.tod.dusk * 0.7), "#4a5a80", this.tod.night * 0.8);
        const name = i % 2 ? "sky-cloud-b" : "sky-cloud-a";
        if (this.decor.has(name)) {
          const k = 0.75 + hash2(i + 7) * 0.3;
          this.decor.save();
          this.decor.translate(x, y + 12);
          this.decor.scale(k, k);
          this.decor.part(name);
          this.decor.restore();
          continue;
        }
        p.blobs([[x, y, 46, 16], [x + 30, y - 8, 30, 16], [x - 28, y - 4, 24, 12]], cloud);
      }
      drawValleyBirds(this.art, this.scrollX, W, H, this.time, this.tod.night, !!((_d = this.motionPreference) == null ? void 0 : _d.matches), false);
      this.drawSkyHills(seed);
    }
    drawSkyHills(seed) {
      const W = this.W;
      const skyBase = this.pal.sky[this.pal.sky.length - 1];
      drawDistantPeaks(this.art, this.scrollX, W, mixHex(skyBase, this.pal.far, 0.56), mixHex(skyBase, this.pal.far, 0.82));
      this.drawRidge(0.06, 250, 120, this.pal.far, 0.12);
      drawValleySlope(this.art, this.scrollX, W, mixHex(this.pal.far, this.pal.near, 0.38), mixHex(this.pal.far, this.pal.near, 0.56));
      this.drawRidge(0.15, 330, 110, this.pal.near, 0.22);
      visitLandmarks(this.scrollX, W, seed, (name, x, y, scale) => {
        if (!this.decor.has(name)) return;
        this.decor.save();
        this.decor.translate(x, y);
        this.decor.scale(scale, scale);
        this.decor.part(name);
        this.decor.restore();
      });
    }
    drawRidge(factor, baseY, amp, color, tilt) {
      const p = this.pen;
      p.fill = color;
      p.beginPath();
      p.moveTo(-10, this.H + 10);
      for (let x = -10; x <= this.W + 16; x += 16) p.lineTo(x, baseY + x * tilt - amp * ridge(x + this.scrollX * factor + factor * 9e3));
      p.lineTo(this.W + 16, this.H + 10);
      p.closePath();
      p.doFill();
    }
    drawBackTrees(s) {
      var _a3, _b;
      const p = this.pen, step = 70;
      const first = Math.floor((this.vx0 - 80) / step);
      for (let i = first; i < Math.ceil((this.vx1 + 80) / step); i++) {
        const wx = i * step + hash2(i) * 40;
        const zid = zoneAt((wx - START_X) / PX_PER_METER).zone.id;
        const name = waysidePlant(zid, i, s.seed);
        if (!name || s.isGapAt(wx) || s.map.obstacles.some((o) => !o.hit && Math.abs(o.x - wx) < 70)) continue;
        const sc = (0.8 + hash2(i + 2) * 0.45) * (((_a3 = ART_PARTS[name]) == null ? void 0 : _a3.vb[2]) > 250 ? 0.66 : 1);
        const foot = waysideBase(s, name, wx, sc);
        if (foot === null) continue;
        const x = this.SX(wx), base = this.SY(foot);
        const sway = waysideSway(name, i, this.time, !!((_b = this.motionPreference) == null ? void 0 : _b.matches));
        if (this.decor.has(name)) {
          this.decor.save();
          this.decor.translate(x, base);
          this.decor.rotate(sway);
          this.decor.scale(hash2(i + 9) > 0.5 ? sc : -sc, sc);
          this.decor.part(name);
          this.decor.restore();
          continue;
        }
        if (this.panorama.has("vista-" + zid)) continue;
        const h = 110 + hash2(i + 2) * 110, r = 26 + hash2(i + 7) * 18;
        p.save();
        p.translate(x, base);
        p.rotate(sway);
        p.fillRect(-4, -h, 8, h, this.pal.trunk);
        if (hash2(i + 3) > 0.5) {
          for (let k = 0; k < 5; k++) {
            const a = -Math.PI / 2 + (k - 2) * 0.55;
            p.strokeStyle = this.pal.tree;
            p.lineWidth = 7;
            p.beginPath();
            p.moveTo(0, -h);
            p.quadraticCurveTo(Math.cos(a) * r, -h + Math.sin(a) * r * 0.6, Math.cos(a) * r * 1.5, -h + Math.sin(a) * r * 0.2 + 18);
            p.doStroke();
          }
        } else {
          p.blobs([[0, -h, r, r], [-r * 0.7, -h + r * 0.4, r * 0.7, r * 0.7], [r * 0.7, -h + r * 0.4, r * 0.7, r * 0.7]], hash2(i + 5) > 0.5 ? this.pal.tree : mixHex(this.pal.tree, "#ffffff", 0.12));
        }
        p.restore();
      }
    }
    solidSpans(m, a, b) {
      const spans = [[a, b]];
      const gaps = m.gaps.filter((g) => g + GAP_WIDTH_PX > a && g < b).sort((x, y) => x - y);
      for (const g of gaps) {
        const last2 = spans[spans.length - 1];
        if (g > last2[0]) {
          spans.push([g + GAP_WIDTH_PX, last2[1]]);
          last2[1] = g;
        } else last2[0] = g + GAP_WIDTH_PX;
      }
      return spans.filter((sp) => sp[1] > sp[0]);
    }
    surface(s, a, b, dy = 0) {
      const p = this.pen;
      p.moveTo(this.SX(a), this.SY(s.groundY(a)) + dy);
      for (let x = Math.ceil(a / 10) * 10; x < b; x += 10) p.lineTo(this.SX(x), this.SY(s.groundY(x)) + dy);
      p.lineTo(this.SX(b), this.SY(s.groundY(b)) + dy);
    }
    drawTerrain(s) {
      var _a3;
      const p = this.pen;
      for (const g of s.map.gaps) {
        const end = g + GAP_WIDTH_PX;
        if (end < this.vx0 || g > this.vx1) continue;
        drawRavineDepth(
          this.art,
          this.SX(g),
          this.SY(s.groundY(g)),
          this.SX(end),
          this.SY(s.groundY(end)),
          this.vBottom,
          zoneAt((g - START_X) / PX_PER_METER).zone.id === "river",
          this.tod.night,
          Math.floor(g),
          this.time,
          this.decor.has("bg-ravine-bank") ? (x, y, sx, sy) => {
            this.decor.save();
            this.decor.translate(x, y);
            this.decor.scale(sx, sy);
            this.decor.part("bg-ravine-bank");
            this.decor.restore();
          } : void 0
        );
      }
      const left = this.vx0 - 110, right = this.vx1 + 110, bottom = this.camY + this.vBottom;
      const spans = this.solidSpans(s.map, left, right);
      const silhouette = () => {
        p.beginPath();
        for (const [s0, s1] of spans) {
          this.surface(s, s0, s1);
          p.lineTo(this.SX(s1), this.vBottom);
          p.lineTo(this.SX(s0), this.vBottom);
          p.closePath();
        }
        p.doFill();
      };
      p.setTarget(this.gEarth);
      p.fill = this.pal.dirt;
      silhouette();
      if (this.gEarthMask && ((_a3 = this.earth) == null ? void 0 : _a3.has("trail-earth"))) {
        const earth = this.earth;
        p.setTarget(this.gEarthMask);
        silhouette();
        const top = this.camY + this.SY(s.y) * (1 - 1 / this.zoom) - 24;
        visitEarthTiles(left, right, top, bottom, (x, y, sx, sy) => {
          p.save();
          p.translate(this.SX(x), this.SY(y));
          p.scale(sx, sy);
          p.alpha *= 0.84 - this.tod.night * 0.53;
          earth.part("trail-earth");
          p.restore();
        });
        if (earth.has("trail-seam")) {
          visitSediment(left, right, bottom, (x) => s.groundY(x), (x, y, rotation, sx, sy, opacity) => {
            p.save();
            p.translate(this.SX(x), this.SY(y));
            p.rotate(rotation);
            p.scale(sx, sy);
            p.alpha *= opacity * (1 - this.tod.night * 0.69);
            earth.part("trail-seam");
            p.restore();
          });
        }
      }
      p.setTarget(this.gBack);
      p.fill = earthGlaze((left + right) / 2, this.tod.night);
      silhouette();
      p.save();
      p.translate(-this.scrollX, -this.camY);
      for (const [s0, s1] of spans) {
        drawCutbank(
          this.art,
          s0,
          s1,
          (x) => s.groundY(x),
          (x) => zoneAt((x - START_X) / PX_PER_METER).zone.id,
          this.pal.dirtLight,
          mixHex(this.pal.dirt, "#281e21", 0.34),
          bottom
        );
        drawTrailEdge(
          this.art,
          s0,
          s1,
          (x) => s.groundY(x),
          mixHex(this.pal.dirt, this.pal.grassDark, 0.45),
          this.pal.grass,
          mixHex(this.pal.dirtLight, this.tc("#ead197"), 0.63),
          this.time
        );
      }
      p.restore();
      for (const g of s.map.gaps) {
        const end = g + GAP_WIDTH_PX;
        if (end < this.vx0 || g > this.vx1) continue;
        drawRavineLips(
          this.art,
          this.SX(g),
          this.SY(s.groundY(g)),
          this.SX(end),
          this.SY(s.groundY(end)),
          this.vBottom,
          zoneAt((g - START_X) / PX_PER_METER).zone.id === "river",
          Math.floor(g),
          this.time,
          this.tod.night
        );
      }
    }
    drawRamps(s) {
      const p = this.pen;
      p.save();
      p.translate(-this.scrollX, -this.camY);
      drawBambooBridges(this.art, s, this.vx0, this.vx1, (c) => this.tc(c));
      for (const ramp2 of s.map.ramps) {
        if (ramp2.x + ramp2.len < this.vx0 || ramp2.x > this.vx1) continue;
        drawTrailRamp(this.art, s, ramp2, (c) => this.tc(c));
      }
      p.restore();
    }
    /** 每 100 米一块路牌，每个区域开头一座区域牌坊（画好的图，字用 Label 写在板面上）。 */
    drawSigns(s) {
      const gaps = s.map.gaps;
      for (const lip of gaps) {
        const x = lip - 70;
        if (x > this.vx0 - 20 && x < this.vx1 + 20) drawCliffWarning(this.signs, this.SX(x), this.SY(s.groundY(x)));
      }
      const mAt = (wx) => (wx - START_X) / PX_PER_METER;
      const d0 = Math.max(100, Math.ceil(mAt(this.vx0 - 132) / 100) * 100), d1 = mAt(this.vx1 + 132);
      for (let d = d0; d <= d1; d += 100) {
        const wx = waysideFoot(gaps, START_X + d * PX_PER_METER, 5);
        if (wx < this.vx0 - 28 || wx > this.vx1 + 28 || !this.signs.has("prop-sign")) continue;
        const x = this.SX(wx), y = this.SY(s.groundY(wx));
        this.signs.save();
        this.signs.translate(x, y + 2);
        this.signs.part("prop-sign");
        this.signs.restore();
        this.text(d + t("hud.unit"), x, y - 49, 11, "#3a2500", false, 1, this.signLabels);
      }
      let start = zoneAt(Math.max(0, mAt(this.vx0) - 5)).startM;
      for (let k = 0; k < 3; k++) {
        const z = zoneAt(start + 1), wx = waysideFoot(gaps, START_X + start * PX_PER_METER + 120, 40);
        if (wx > this.vx1 + 100) break;
        if (start > 0 && wx > this.vx0 - 100) {
          const x = this.SX(wx), y = this.SY(s.groundY(wx));
          drawZoneGate(this.signs, x, y, this.SY(s.groundY(wx - 36)), this.SY(s.groundY(wx + 36)));
          this.text(zoneName(z.zone.id), x, y - 75, 15, "#3a2500", false, 1, this.signLabels);
        }
        start = z.startM + z.zone.lengthM;
      }
    }
    drawBestFlag(s) {
      var _a3;
      if (!this.running || this.best < 30) return;
      const mark = START_X + this.best * PX_PER_METER;
      if (mark < this.vx0 - 100 || mark > this.vx1 + 100) return;
      const foot = waysideFoot(s.map.gaps, mark, 6), x = this.SX(mark), y = this.SY(s.groundY(mark));
      drawRecordPennant(this.art, this.SX(foot), this.SY(s.groundY(foot)), x, y, ((_a3 = this.motionPreference) == null ? void 0 : _a3.matches) ? 0 : this.time);
      this.text(t("hud.bestFlag"), x + 19, y - 78, 11, "#403c2d", false, 1, this.signLabels);
    }
    /** 代码画的东西跟着时间变色(黄昏偏暖, 夜里偏深蓝), 和地面颜色同一套。 */
    tc(c) {
      return mixHex(mixHex(c, "#d98a6a", this.tod.dusk * 0.3), "#1c2a48", this.tod.night * 0.5);
    }
    drawObjects(s, actorTint) {
      var _a3;
      const p = this.pen, ambient = this.sprites.tint;
      const reflected = [0, 0, 0];
      const vis = (x) => x > this.vx0 - 80 && x < this.vx1 + 80;
      for (const o of s.map.obstacles) {
        if (o.hit && o.k !== "mud" || !vis(o.x)) continue;
        if (o.vineTopY !== void 0) continue;
        const charging = o.k === "boar" && boarIsCharging(o.x, s.x);
        const worldX = charging ? boarXAfter(o.x, s.renderAheadSec) : o.x;
        const x = this.SX(worldX), y = this.SY(s.groundY(worldX)), tilt = Math.atan(s.groundSlope(worldX));
        const d = OBSTACLES[o.k];
        if (o.k !== "mud" && o.k !== "vine") drawWaysideShade(this.sprites, s, worldX, this.scrollX, this.camY, d.w * 0.5 + 4, 4.5, 0.36);
        const zid = zoneAt((o.x - START_X) / PX_PER_METER).zone.id;
        const art = o.k === "boar" ? null : zid === "temple" && OB_ART_TEMPLE[o.k] ? OB_ART_TEMPLE[o.k] : zid === "terraces" && o.k === "mud" ? "ob-paddy" : OB_ART[o.k];
        if (art && this.sprites.has(art)) {
          if (o.k === "vine") drawVineTrunk(this.art, x + 81, y - 134, this.SY(s.groundY(o.x + 81)) + 4, (c) => this.tc(c));
          this.sprites.save();
          this.sprites.translate(x, y);
          if (o.k !== "vine") this.sprites.rotate(tilt * (o.k === "mud" || o.k === "log" ? 1 : 0.6));
          const lift = this.tod.night * (1 - obstacleNightShade(art));
          if (lift > 0) {
            for (let c = 0; c < 3; c++) reflected[c] = ambient[c] + (255 - ambient[c]) * lift;
            this.sprites.tint = reflected;
          }
          this.sprites.part(art);
          this.sprites.tint = ambient;
          this.sprites.restore();
          continue;
        }
        p.save();
        p.translate(x, y);
        if (o.k === "log") this.drawLog(tilt);
        else if (o.k === "mud") this.drawMud(tilt);
        else if (o.k === "vine") this.drawVineCanopy();
        else if (o.k === "boar") {
          const ambient2 = this.sprites.tint;
          this.sprites.tint = actorTint;
          this.drawBoar(tilt, charging, boarCycle(worldX));
          this.sprites.tint = ambient2;
        } else this.drawRock(d.w, d.h, tilt * 0.7);
        p.restore();
      }
      this.sprites.tint = actorTint;
      for (const c of s.map.coins) {
        if (c.taken || !vis(c.x)) continue;
        this.drawCoin(this.SX(c.x), this.SY(s.groundY(c.x) - c.h) + Math.sin(this.time * 3 + c.x) * 3, c.x * 0.02);
      }
      p.setTarget(this.gMid);
      for (const a of s.map.animals) {
        if (vis(a.x)) drawRoadsideAnimal(this.sprites, s, a, this.scrollX, this.camY, this.time, (_a3 = this.wear[a.k]) != null ? _a3 : null, this.zoom);
      }
    }
    drawBoar(tilt, charging, cycle) {
      this.pen.save();
      this.pen.rotate(tilt);
      if (!rigBoar(this.sprites, this.time, charging, cycle, tilt)) drawBoar(this.art, this.time, charging, cycle, tilt);
      this.pen.restore();
    }
    drawRock(w, h, tilt) {
      const p = this.pen;
      p.save();
      p.rotate(tilt);
      p.fill = "#8d8f94";
      p.beginPath();
      p.moveTo(-w / 2, 4);
      p.lineTo(-w / 2 + 3, -h * 0.55);
      p.lineTo(-w / 4, -h);
      p.lineTo(w / 6, -h * 0.94);
      p.lineTo(w / 2 - 2, -h * 0.45);
      p.lineTo(w / 2, 4);
      p.closePath();
      p.doFill();
      p.strokeStyle = "rgba(40,40,45,.6)";
      p.lineWidth = 2;
      p.doStroke();
      p.fill = "#b4b6ba";
      p.beginPath();
      p.moveTo(-w / 4, -h);
      p.lineTo(w / 6, -h * 0.94);
      p.lineTo(0, -h * 0.6);
      p.lineTo(-w / 3, -h * 0.6);
      p.closePath();
      p.doFill();
      p.fillEllipse(-w / 6, -h * 0.95, w / 5, 4, "#5f9c3a", -0.2);
      p.restore();
    }
    drawLog(tilt) {
      const p = this.pen;
      p.save();
      p.rotate(tilt);
      p.fill = "#8a5a30";
      p.roundRect(-55, -28, 104, 28, 12);
      p.doFill();
      p.strokeStyle = "#2a1608";
      p.lineWidth = 3;
      p.doStroke();
      for (const [a, b] of [[-40, -18], [-15, -10], [10, -20], [30, -12]]) p.line(a, b, a + 16, b + 2, "rgba(50,28,10,.55)", 2);
      p.fillEllipse(49, -14, 8, 14, "#d9a866");
      p.line(-20, -26, -28, -42, "#6b4423", 5);
      p.blobs([[-29, -45, 7, 5], [-10, -28, 14, 4], [22, -28, 10, 3]], "#4f9a3a");
      p.restore();
    }
    drawMud(tilt) {
      const p = this.pen;
      p.save();
      p.rotate(tilt);
      p.fillEllipse(0, 0, 64, 10, "#4a2f17");
      p.fillEllipse(-4, -1, 52, 6, "#6b4423");
      p.fillEllipse(-18, -3, 16, 2, "rgba(255,255,255,.22)");
      for (let i = 0; i < 3; i++) {
        const t2 = (this.time * 0.8 + i * 0.37) % 1;
        p.fillCircle(-30 + i * 28, -2 - t2 * 6, 2 + t2 * 3, `rgba(138,90,50,${1 - t2})`);
      }
      p.restore();
    }
    drawVineCanopy() {
      const p = this.pen, top = -VINE_CLEARANCE - 70;
      p.fill = "#4a5f2c";
      p.beginPath();
      p.moveTo(70, top);
      p.lineTo(84, top);
      p.lineTo(96, 8);
      p.lineTo(78, 8);
      p.closePath();
      p.doFill();
      p.fill = "#5a3a1f";
      p.beginPath();
      p.moveTo(-80, top - 6);
      p.quadraticCurveTo(0, top + 10, 80, top - 10);
      p.lineTo(80, top - 2);
      p.quadraticCurveTo(0, top + 18, -80, top + 2);
      p.closePath();
      p.doFill();
      p.blobs([[-60, top - 18, 32, 22], [-10, top - 26, 40, 26], [45, top - 20, 34, 22], [-30, top - 48, 30, 22], [20, top - 52, 34, 24]], "#2f7a3e");
      p.blobs([[-20, top - 34, 16, 10], [30, top - 36, 14, 9]], "#3f9a4a");
    }
    drawVines(m) {
      var _a3, _b;
      const p = this.pen;
      for (const o of m.obstacles) {
        if (o.k !== "vine" || o.hit) continue;
        const x = this.SX(o.x);
        if (o.x < this.vx0 - 80 || o.x > this.vx1 + 80) continue;
        const y = this.SY(mapGroundY(m, o.x)), top = y - VINE_CLEARANCE - 64, bottom = y - VINE_CLEARANCE;
        if (o.vineTopY !== void 0) {
          drawBridgeVines(this.art, x, this.SY(o.vineTopY), bottom, ((_a3 = this.motionPreference) == null ? void 0 : _a3.matches) ? 0 : this.time, (c) => this.tc(c));
          continue;
        }
        if (this.sprites.has("ob-vine")) {
          const tint = this.sprites.tint, rim = this.tod.night * (1 - obstacleNightShade("ob-vine"));
          this.sprites.tint = [tint[0] + (255 - tint[0]) * rim, tint[1] + (255 - tint[1]) * rim, tint[2] + (255 - tint[2]) * rim];
          visitHangingVines(o.x, this.time, !!((_b = this.motionPreference) == null ? void 0 : _b.matches), (dx, dy, angle, sx, sy) => {
            this.sprites.save();
            this.sprites.translate(x + dx, y + dy);
            this.sprites.rotate(angle);
            this.sprites.scale(sx, sy);
            this.sprites.part("ob-vine");
            this.sprites.restore();
          });
          this.sprites.tint = tint;
          continue;
        }
        for (let k = -2; k <= 2; k++) {
          const vx = x + k * 13, sway = Math.sin(this.time * 2.2 + k) * 5;
          const len = (bottom - top) * (k === 0 || Math.abs(k) === 2 ? 1 : 0.85);
          p.strokeStyle = "#3d7a2a";
          p.lineWidth = 3;
          p.beginPath();
          p.moveTo(vx, top);
          p.quadraticCurveTo(vx + sway * 0.5, top + len * 0.5, vx + sway, top + len);
          p.doStroke();
          for (let j = 1; j <= 4; j++) {
            const t2 = j / 4.3;
            p.fillEllipse(vx + sway * t2 + (j % 2 ? 4 : -4), top + len * t2, 5, 2.5, "#5fae3e", j % 2 ? 0.6 : -0.6);
          }
        }
      }
    }
    drawCoin(x, y, phase) {
      if (this.sprites.has("coin")) {
        const spin = Math.cos(this.time * 5 + phase);
        this.sprites.save();
        this.sprites.translate(x, y);
        this.sprites.scale(Math.max(0.12, Math.abs(spin)), 1);
        this.sprites.dim(spin < 0);
        this.sprites.part("coin");
        this.sprites.dim(false);
        this.sprites.restore();
        return;
      }
      this.pen.save();
      this.pen.translate(x, y);
      drawCoinArt(this.art, this.time, phase);
      this.pen.restore();
    }
    drawBoulder(s) {
      const bx = this.boulderVisX, wx = this.scrollX + bx;
      if (!stoneInView(bx, PLAYER_SCREEN_X, this.zoom)) return;
      const contact = stoneContact(s, wx);
      if (contact.grounded) drawWaysideShade(this.sprites, s, contact.x, this.scrollX, this.camY, STONE_RADIUS * 0.69, 4.5, 0.48);
      drawChasingStone(this.sprites, bx, this.SY(contact.centerY), this.boulderRoll);
    }
    // ---- 有零件贴图就用贴图拼装(rig), 没有就退回矢量画法(art) ----
    cBike(color, id, bob) {
      if (!rigBike(this.sprites, { id, wheelA: this.wheelA, bob, compress: 0 })) drawBike(this.art, { color, id, wheelA: this.wheelA, bob });
    }
    cRider(hx, hy, pose) {
      if (pose.mode === "carried" || !rigRider(this.sprites, hx, hy, { ...pose, mode: pose.mode })) drawRider(this.art, hx, hy, pose);
    }
    riderPose(s, mode) {
      var _a3;
      return {
        outfit: (_a3 = this.wear["rider"]) != null ? _a3 : null,
        t: this.time,
        mode,
        lean: Math.max(0, Math.min(1, ((s.speedNow || 500) - 450) / 400)),
        tuck: this.tuck,
        absorb: landingLoad(this.landT, this.landK),
        flail: this.dying || s.falling ? 1 : this.crashT > 0 ? Math.min(1, this.crashT / 0.4) : 0,
        air: s.flying ? 0 : this.airPose,
        downhill: s.grounded ? Math.max(0, Math.min(1, (this.visAngle - 0.3) / 0.25)) : 0,
        // 巨石追得紧时每隔两秒多扭头往后瞄一眼
        look: this.running && s.grounded && !s.mount.animal && this.crashT <= 0 && (s.chaser.warned || s.chaser.distance < 190) && this.time % 2.3 < 0.7 ? Math.sin(this.time % 2.3 / 0.7 * Math.PI) : 0
      };
    }
    /** 腾空时后轮甩出一道白色弧线(越旧越细越淡)。 */
    drawTrail(s) {
      if (this.running && !s.grounded && !s.flying && !s.falling && !s.ridingElephant) {
        const g = bikeGeometry(s.bike.id), axle = ridePoint(rideFrame(s, this.visAngle, this.fallT, this.crashT), g.rear, -g.tyre);
        this.trail.push({ x: s.x + axle.x, y: s.y + axle.y, life: 0.35 });
      }
      for (let i = 1; i < this.trail.length; i++) {
        const a0 = this.trail[i - 1], a1 = this.trail[i], k = a1.life / 0.35;
        this.pen.line(this.SX(a0.x), this.SY(a0.y), this.SX(a1.x), this.SY(a1.y), `rgba(255,255,255,${(k * 0.55).toFixed(2)})`, 2 + k * 5);
      }
    }
    /** 摔了一跤: 头顶转一圈小星星(转晕了), 慢慢淡出。 */
    drawDazeStars(cx, cy) {
      const p = this.pen, n = 4;
      p.alpha = Math.min(1, this.dazeT / 0.4);
      for (let i = 0; i < n; i++) {
        const ph = this.time * 7 + i * Math.PI * 2 / n, front = Math.sin(ph) > 0, r = front ? 7 : 5.5;
        p.save();
        p.translate(cx + Math.cos(ph) * 20, cy + Math.sin(ph) * 6);
        p.rotate(this.time * 5 + i);
        p.fill = front ? "#ffe14d" : "#f2c52c";
        p.strokeStyle = "#9a6a00";
        p.lineWidth = 0.8;
        p.beginPath();
        for (let k = 0; k < 10; k++) {
          const rr = k % 2 ? r * 0.45 : r, aa = k * Math.PI / 5 - Math.PI / 2;
          if (k === 0) p.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
          else p.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
        }
        p.closePath();
        p.doFill();
        p.doStroke();
        p.restore();
      }
      p.alpha = 1;
    }
    drawPostcardRider(p, s) {
      const frame2 = presentedRideFrame(s, rideFrame(s, this.visAngle, this.fallT, this.crashT), this.rideRotation);
      drawRideActors(p, s, frame2, this, { ...this.riderPose(s, "bike"), mode: "bike" }, this.wear);
    }
    drawPlayer(s) {
      var _a3;
      if (this.squashed) return;
      const p = this.pen;
      const frame2 = presentedRideFrame(s, rideFrame(s, this.visAngle, this.fallT, this.crashT), this.rideRotation);
      const pose = this.riderPose(s, "bike");
      drawRideGroundShadow(this.sprites, s, frame2, this, PLAYER_SCREEN_X, this.camY, (_a3 = pose.air) != null ? _a3 : 0);
      p.save();
      p.translate(PLAYER_SCREEN_X + frame2.x, this.SY(s.y) + frame2.y);
      p.rotate(frame2.angle);
      p.scale(frame2.size, frame2.size);
      if (s.graceT > 0 && Math.floor(this.time * 14) % 2 === 0) p.alpha = 0.35;
      drawRideActors(this.sprites, s, frame2, this, { ...pose, mode: "bike" }, this.wear, this.tod.night);
      if (s.canFlip && s.mount.dogShield) drawRideShield(this.sprites, this.time, true);
      if (s.shield) drawRideShield(this.sprites, this.time, false);
      p.restore();
      if (s.flying && this.running) {
        const left = Math.max(0, s.mount.timeLeftSec / eagleFlightSec);
        p.strokeStyle = left < 0.25 ? "#ff6b6b" : "#ffffff";
        p.lineWidth = 4;
        p.beginPath();
        const cx = PLAYER_SCREEN_X, cy = this.SY(rideRenderY(s)) - 145 * PLAYER_ART_SCALE;
        for (let i = 0; i <= 20; i++) {
          const ang = -Math.PI / 2 + i / 20 * left * Math.PI * 2;
          if (i === 0) p.moveTo(cx + Math.cos(ang) * 10, cy + Math.sin(ang) * 10);
          else p.lineTo(cx + Math.cos(ang) * 10, cy + Math.sin(ang) * 10);
        }
        p.doStroke();
      }
    }
    /** 开始结束动画: 人和车被撞飞(gap = 从车上脱开往下掉)。 */
    startWreck(s, gap) {
      const r0 = this.visAngle + Math.min(1.1, this.fallT * 2.2);
      this.wreck = gap ? [{ kind: "bike", x: s.x, y: s.y, vx: 60, vy: s.vy, rot: r0, vr: 3 }, { kind: "rider", x: s.x - 10, y: s.y - 40, vx: -30, vy: s.vy - 200, rot: r0, vr: -5 }] : [{ kind: "bike", x: s.x, y: s.y, vx: 520, vy: -620, rot: 0, vr: 9 }, { kind: "rider", x: s.x - 10, y: s.y - 40, vx: 380, vy: -900, rot: 0, vr: -12 }];
    }
    stepWreck(dt) {
      var _a3;
      for (const w of (_a3 = this.wreck) != null ? _a3 : []) {
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        w.vy += 1800 * dt;
        w.rot += w.vr * dt;
      }
    }
    drawWreck(s) {
      if (!this.wreck) return;
      const p = this.pen;
      for (const w of this.wreck) {
        p.save();
        p.translate(this.SX(w.x), this.SY(w.y) - 26);
        p.rotate(w.rot);
        p.translate(0, 26);
        p.scale(PLAYER_ART_SCALE, PLAYER_ART_SCALE);
        if (w.kind === "bike") this.cBike(s.bike.color, s.bike.id, 0);
        else this.cRider(0, 0, { ...this.riderPose(s, "bike"), flail: 1, tuck: 0.3 });
        p.restore();
      }
    }
    /** 下车的动物: 猫狗往回跑, 老鹰飞走, 大象慢慢走开。 */
    drawRunaways() {
      var _a3;
      const p = this.pen;
      for (const r of this.runaways) {
        const x = this.SX(r.x), y = this.SY(r.y);
        if (x < -120 || x > this.W + 120) continue;
        p.save();
        p.translate(x, y);
        p.alpha = Math.min(1, r.life / 0.4);
        if (r.animal === "boar") {
          p.translate(0, -12);
          p.rotate((_a3 = r.spin) != null ? _a3 : 0);
          p.translate(0, 12);
          p.scale(-1, 1);
          this.drawBoar(0, false);
        } else drawLeavingCompanion(this.sprites, r, this.time, this.wear[r.animal]);
        p.restore();
      }
      p.alpha = 1;
    }
    /** 前景: 屏幕底部飞快掠过的一丛丛草(3-4 片叶子散开, 随风摆), 增强速度感。 */
    drawForeground(s) {
      const dark = mixHex(this.pal.grassDark, "#283d34", 0.52);
      const pivotY = this.SY(rideRenderY(s)), zoom = this.zoom;
      const road = (x) => {
        const wx = this.scrollX + PLAYER_SCREEN_X + (x - PLAYER_SCREEN_X) / zoom;
        return pivotY + (this.SY(s.groundY(wx)) - pivotY) * zoom;
      };
      drawVergeLeaves(this.art, this.scrollX, this.W, this.H, this.time, dark, mixHex(dark, this.pal.grass, 0.42), road);
    }
    drawParticles() {
      const p = this.pen;
      for (const r of this.rings) {
        const k = 1 - r.life / 0.45;
        p.strokeStyle = `rgba(255,245,220,${(0.7 * (1 - k)).toFixed(2)})`;
        p.lineWidth = 4 * (1 - k) + 1;
        p.beginPath();
        p.ellipse(this.SX(r.x), this.SY(r.y), 10 + k * 70, 3 + k * 10, r.rot);
        p.doStroke();
      }
      for (const q of this.particles) {
        const x = this.SX(q.x), y = this.SY(q.y);
        if (x < -60 || x > this.W + 60) continue;
        p.alpha = Math.max(0, Math.min(1, q.life / q.max)) * (q.kind === "dust" ? 0.7 : 1);
        if (q.material) {
          drawTrailFragment(this.art, q.material, q, x, y, this.tod.night);
          continue;
        }
        if (q.kind === "debris") {
          p.save();
          p.translate(x, y);
          p.rotate(q.rot);
          p.fillRect(-q.r, -q.r * 0.7, q.r * 2, q.r * 1.4, q.color);
          p.restore();
        } else {
          p.fillCircle(x, y, q.r, q.color);
        }
      }
      p.alpha = 1;
      for (const f of this.floaters) this.text(f.text, this.SX(f.x), this.SY(f.y), 18, f.color);
    }
    drawSpeedLines(s) {
      drawTrailWind(this.art, this.W, this.H, this.scrollX, s.speedNow, this.boostT);
    }
    drawDanger(s) {
      var _a3;
      const d = s.chaser.distance;
      if (d > 170) return;
      const k = (1 - d / 170) * (((_a3 = this.motionPreference) == null ? void 0 : _a3.matches) ? 0.8 : 0.75 + 0.25 * Math.sin(this.time * 12));
      if (this.sprites.has("ui-pursuit-edge")) {
        this.sprites.save();
        this.sprites.fade(0.45 * k);
        this.sprites.scale(260 / 64, this.H / 4);
        this.sprites.part("ui-pursuit-edge");
        this.sprites.restore();
      }
      this.shake = Math.max(this.shake, 3 * k);
    }
  };
  function makeNode(name, parent, w = 0, h = 0) {
    const n = new Node(name);
    n.layer = parent.layer;
    parent.addChild(n);
    const t2 = n.addComponent(UITransform);
    if (w && h) t2.setContentSize(w, h);
    return n;
  }

  // assets/scripts/rideHud.ts
  function nearestTrailHint(sim, seen, shown, save) {
    if (sim.flying || sim.falling || sim.ridingElephant || sim.state !== "running") return null;
    const reach = Math.min(720, Math.max(400, sim.speedNow * 1.15));
    let front = sim.x + reach;
    let key2 = "", item = 0;
    for (const obstacle of sim.map.obstacles) {
      if (obstacle.hit || obstacle.x < sim.x + 16 || obstacle.x > front) continue;
      front = obstacle.x;
      key2 = obstacle.k === "vine" && obstacle.vineTopY === void 0 ? "vine" : "";
      item = obstacle;
    }
    for (const lip of sim.map.gaps) {
      if (lip < sim.x + 16 || lip > front) continue;
      front = lip;
      key2 = "gap";
      item = lip;
    }
    if (!key2) return null;
    if (!shown.has(item)) {
      if (seen[key2] >= 1) return null;
      shown.add(item);
      seen[key2] = 1;
      save();
    }
    const x = key2 === "gap" ? front + GAP_WIDTH_PX * 0.23 : front;
    const rise = key2 === "gap" ? 64 : VINE_CLEARANCE + 85;
    return { text: t("hint." + key2), x, y: sim.groundY(x) - rise };
  }
  function learnRideControl(learned, event) {
    if (event.type !== "jump" && event.type !== "flip") return false;
    const lesson = event.type === "flip" ? "flipped" : event.double ? "catJumped" : "jumped";
    if (learned[lesson]) return false;
    learned[lesson] = true;
    if (event.type === "jump") learned.jumped = true;
    return true;
  }
  var CatJumpHints = class {
    constructor(shownBefore = false) {
      this.shownBefore = shownBefore;
      this.visibleThisJump = false;
    }
    get available() {
      return !this.shownBefore || this.visibleThisJump;
    }
    markShown() {
      if (this.shownBefore) return false;
      this.shownBefore = this.visibleThisJump = true;
      return true;
    }
    observe(sim, event) {
      if (event.type === "land" || event.type === "crash" || event.type === "die" || event.type === "dismount" && event.animal === "cat" || !sim.canFlip || !sim.hasAnimal("cat")) {
        this.visibleThisJump = false;
      }
    }
  };
  function controlTip(sim, learned, keyboard, catAvailable) {
    if (!catAvailable || learned.catJumped || sim.state !== "running" || sim.falling || !sim.canFlip || sim.grounded || !sim.jumped || !sim.hasAnimal("cat") || sim.mount.doubleJumpUsed || sim.holding) return "";
    return t(keyboard ? "tut.keyCat" : "tut.touchCat");
  }
  function rideEventNotice(event) {
    if (event.type === "crash" && event.warning) return t("crash.warning");
    if (event.type === "blocked" && event.by !== "elephant") return t("blocked." + event.by);
    if (event.type === "dismount" && event.animal === "elephant" && event.reason === "gap") return t("dismount.gap");
    return "";
  }
  function companionStatus(sim) {
    if (!sim.mount.animals.length) return "";
    const seats = [];
    if (sim.ridingElephant) seats.push(t("hud.rideElephant"));
    if (sim.hasAnimal("cat")) seats.push(t(sim.canFlip ? "hud.catJump" : "animal.cat"));
    if (sim.hasAnimal("dog")) seats.push(t(sim.canFlip ? "hud.dogGuard" : "animal.dog"));
    if (sim.hasAnimal("eagle")) seats.push(t(sim.flying ? "hud.eagleAloft" : "animal.eagle"));
    return seats.join(" \xB7 ");
  }

  // assets/scripts/garageArt.ts
  var GARAGE_TRACK = 134;
  var PREVIEW_SPEED = 129;
  function stamp(p, name, x, y, size) {
    if (!p.has(name)) return;
    p.save();
    p.translate(x, y);
    p.scale(size, size);
    p.part(name);
    p.restore();
  }
  function garageValley(p, time) {
    const drift = Math.sin(time * 0.075) * 12;
    if (p.has("vista-jungle")) {
      stamp(p, "vista-jungle", -148 + drift, -7, 0.305);
    } else {
      const a = p.vec;
      a.beginPath();
      a.moveTo(0, 0);
      a.lineTo(260, 0);
      a.lineTo(260, 150);
      a.lineTo(0, 150);
      a.closePath();
      a.setFill("#c7d8c4");
      a.fill();
      a.beginPath();
      a.moveTo(0, 88);
      a.quadraticCurveTo(46, 49, 77, 78);
      a.quadraticCurveTo(133, 32, 165, 64);
      a.quadraticCurveTo(210, 29, 260, 71);
      a.lineTo(260, 150);
      a.lineTo(0, 150);
      a.closePath();
      a.setFill("#8ba9a2");
      a.fill();
    }
    stamp(p, "bg-palm", 8 + drift * 1.5, 113, 0.47);
    stamp(p, "bg-bush", -8 + drift * 1.6, 114, 0.54);
    stamp(p, "bg-hut", 237 + drift * 1.6, 113, 0.53);
    stamp(p, "bg-reeds", 259 + drift * 1.7, 114, 0.36);
  }
  var verge = (x) => 111.3 + Math.sin(x * 0.026) * 1.8 + Math.sin(x * 0.011 + 0.8) * 1.1;
  var noise3 = (n) => {
    const s = Math.sin(n * 143.63 + 28.1) * 25462.5;
    return s - Math.floor(s);
  };
  function earthBand(a, color, shift, dx, wave) {
    a.beginPath();
    a.moveTo(-5, 151);
    for (let x = -5; x <= 271; x += 12) a.lineTo(x, verge(x + dx) + shift + Math.sin((x + dx) * 0.057) * wave);
    a.lineTo(271, 151);
    a.closePath();
    a.setFill(color);
    a.fill();
  }
  function shade2(a, x, y, width, height, color) {
    a.beginPath();
    a.ellipse(x, y, width, height, -0.015);
    a.setFill(color);
    a.fill();
  }
  function garageTrack(a, time, moving) {
    const travel = moving ? time * PREVIEW_SPEED : 0;
    earthBand(a, "#6e7852", -2.7, 0, 0.65);
    earthBand(a, "#a49a6b", -0.65, 0, 0.5);
    earthBand(a, "#9e7752", 1.6, 0, 0.7);
    earthBand(a, "#c59a6c", 4.5, 0, 0.91);
    earthBand(a, "#cb9e73", 9, 0, 1);
    earthBand(a, "#b58a63", 31.4, 0, 0.84);
    earthBand(a, "#a4825d", 36, 0, 1.2);
    for (let row = 0; row < 3; row++) {
      const step = row === 0 ? 29 : row === 1 ? 41 : 27;
      const speed = travel * (0.7 + row * 0.2), slot = Math.floor(speed / step);
      for (let i = -1; i < 260 / step + 1; i++) {
        const id = (slot + i) * 7 + row * 293, v = noise3(id + 2);
        const x = i * step - speed % step + v * (step - 4);
        const y = 117 + row * 13.4 + noise3(id + 4) * 3.5;
        if (row === 0) {
          shade2(a, x, y, 1 + v * 1.7, 0.47, "#98784f");
        } else {
          const len = 1.5 + noise3(id + 9) * 4.5;
          a.beginPath();
          a.moveTo(x - len, y + 0.4);
          a.quadraticCurveTo(x - len * 0.25, y - 1.1 - v, x + len * 0.6, y - 0.4);
          a.lineTo(x + len, y + 0.4);
          a.quadraticCurveTo(x, y + 1.3, x - len, y + 0.4);
          a.setFill(row === 1 ? "#b18962" : "#917454");
          a.fill();
          a.beginPath();
          a.moveTo(x - len * 0.6, y + 0.05);
          a.quadraticCurveTo(x - 0.1, y - 0.85 - v * 0.5, x + len * 0.5, y - 0.2);
          a.setStroke(row === 1 ? "#ddba8c" : "#bb9d74", 0.56);
          a.stroke();
        }
      }
    }
    for (let i = 0; i < 14; i++) {
      const x = i * 22 + noise3(i * 9) * 9 - 11, y = verge(x) - 0.2, h = 1.6 + noise3(i + 3) * 3;
      a.beginPath();
      a.moveTo(x - 3, y);
      a.quadraticCurveTo(x - 1, y - h, x - 0.8, y - h - 1);
      a.lineTo(x + 0.1, y - 1);
      a.lineTo(x + 1.8, y - h * 0.7);
      a.lineTo(x + 1.1, y);
      a.closePath();
      a.setFill(i % 3 ? "#737e57" : "#9c9c68");
      a.fill();
    }
  }
  function garageMotor(p, time, bike, outfit, clothes) {
    const g = bikeGeometry(bike.id);
    const size = clothes ? 1.58 : 1.45, phase = time * PREVIEW_SPEED / (size * g.tyre);
    const cycle = (time + 1.55) % 6.8, k = Math.max(0, Math.min(1, (cycle - 3.1) / 1.05));
    const wheelie = Math.sin(k * Math.PI) ** 2;
    const landing = Math.min(1, Math.max(0, (cycle - 4.12) / 0.24));
    const load = 0.76 * Math.sin(Math.PI * landing);
    const chassis = chassisPosition(phase, true, load), x = 132;
    const y = clothes ? GARAGE_TRACK + 6 : GARAGE_TRACK;
    shade2(p.vec, x, y + 1, 59, 3.2, "rgba(75,52,35,.23)");
    shade2(p.vec, x + g.rear * size, y + 0.7, 10, 1.7, "rgba(61,48,32,.36)");
    shade2(p.vec, x + g.front * size, y + 0.7, 10 - wheelie * 5, 1.6, "rgba(61,48,32,.29)");
    p.save();
    p.translate(x, y);
    p.scale(size, size);
    p.translate(g.rear, 0);
    p.rotate(-0.202 * wheelie);
    p.translate(-g.rear, 0);
    if (!rigBike(p, { id: bike.id, wheelA: phase, bob: chassis - load * 4.5, compress: load })) drawBike(p.vec, { color: bike.color, id: bike.id, wheelA: phase, bob: chassis });
    p.translate(0, chassis);
    const pose = {
      outfit,
      t: time,
      mode: "bike",
      lean: 0.43 - wheelie * 0.2,
      air: wheelie * 0.2,
      balance: Math.sin(phase * 0.34 - 0.52) * 0.7,
      tuck: 0,
      absorb: load,
      flail: 0,
      reach: g
    };
    if (!rigRider(p, g.hip[0], g.hip[1], pose)) drawRider(p.vec, g.hip[0], g.hip[1], pose);
    p.restore();
  }
  function garageAnimal(p, time, id, wear) {
    const a = p.vec, y = GARAGE_TRACK - 2;
    shade2(a, 130, y + 1, id === "elephant" ? 52 : id === "eagle" ? 19 : 31, id === "elephant" ? 3.7 : 2.5, "rgba(65,53,38,.23)");
    p.save();
    p.translate(id === "eagle" ? 141 : 126, y);
    if (id === "cat") {
      p.scale(2.85, 2.85);
      if (!rigCat(p, time, "sit", wear)) drawCat(a, time, "sit", wear);
    } else if (id === "dog") {
      p.scale(2.52, 2.52);
      if (!rigDog(p, time, "sit", wear)) drawDog(a, time, "sit", wear);
    } else if (id === "eagle") {
      stamp(p, "prop-stump", 0, 1, 1.38);
      p.translate(0, -27);
      p.scale(2.16, 2.16);
      if (!rigEaglePerched(p, time, wear)) drawEagle(a, time, 0, wear, true);
    } else {
      p.scale(1.5, 1.5);
      const weight = 0.12 * Math.sin(time * 1.14);
      if (!rigElephant(p, time, weight, wear, 0.14 + 0.13 * Math.sin(time * 1.65))) drawElephant(a, time, weight, wear);
    }
    p.restore();
  }
  function garageSurface(p, time, moving) {
    var _a3, _b;
    const travel = moving ? time * PREVIEW_SPEED : 0;
    if (p.has("trail-earth")) {
      const span = 237, shift = travel * 0.86;
      const first = Math.floor(shift / span);
      for (let i = first; i * span - shift < 260; i++) {
        const flip = Math.abs(i % 2) === 1;
        p.save();
        (_a3 = p.fade) == null ? void 0 : _a3.call(p, 0.25);
        p.translate(i * span - shift + (flip ? span : 0), 117);
        p.scale((flip ? -1 : 1) * (span + 0.15) / 1056, 0.073);
        p.part("trail-earth");
        p.restore();
      }
    }
    if (!p.has("trail-seam")) return;
    for (let row = 0; row < 2; row++) {
      const span = row === 0 ? 115 : 160, shift = travel * (row === 0 ? 0.65 : 1.06);
      const first = Math.floor(shift / span) - 1;
      for (let i = first; i * span - shift < 322; i++) {
        const v = noise3(i * 7 + row * 73);
        p.save();
        (_b = p.fade) == null ? void 0 : _b.call(p, row === 0 ? 0.19 : 0.38);
        p.translate(i * span - shift + v * 38, row === 0 ? 116 + v * 2 : 146 + v * 2);
        p.scale((i % 2 ? -1 : 1) * (0.083 + v * 0.11), row === 0 ? 0.027 : 0.054 + v * 0.024);
        p.part("trail-seam");
        p.restore();
      }
    }
  }

  // assets/scripts/walletPersistence.ts
  var KEY = "jungle-moto-save-v1";
  var RECEIPTS = "jungle-moto-daily-rewards-v1";
  function mergeProgress(current2, local, base) {
    if (!current2 || local && local.day > current2.day) return local;
    if (!local || current2.day > local.day) return current2;
    const merged = restoreDaily(current2.day, current2);
    for (const { id, target } of dailySelection(current2.day)) {
      const previous = (base == null ? void 0 : base.day) === current2.day ? base.progress[id] || 0 : 0;
      const fromRide = local.progress[id] || 0, saved = merged.progress[id] || 0;
      const value = id === "distance" || id === "flips" ? Math.max(saved, fromRide) : Math.min(target, saved + Math.max(0, fromRide - previous));
      if (value) merged.progress[id] = value;
      if (local.claimed.includes(id) && !merged.claimed.includes(id)) merged.claimed.push(id);
    }
    return merged;
  }
  function applyReceipt(wallet, receipt) {
    if (!receipt) return;
    const paid = wallet.dailyRewardTotal || 0;
    if (receipt.total > paid) {
      wallet.coins += receipt.total - paid;
      wallet.dailyRewardTotal = receipt.total;
    }
    if (!wallet.dailyChallenges || receipt.day > wallet.dailyChallenges.day) {
      wallet.dailyChallenges = restoreDaily(receipt.day, void 0);
    }
    const daily = wallet.dailyChallenges;
    if (daily.day === receipt.day) {
      daily.claimed = [.../* @__PURE__ */ new Set([...daily.claimed, ...receipt.claimed])];
      wallet.dailyChallenges = restoreDaily(daily.day, daily);
    }
  }
  var WalletPersistence = class {
    constructor(store) {
      this.store = store;
      this.base = /* @__PURE__ */ new WeakMap();
    }
    read(key2) {
      var _a3;
      try {
        return JSON.parse(((_a3 = this.store) == null ? void 0 : _a3.getItem(key2)) || "null") || void 0;
      } catch {
        return void 0;
      }
    }
    write(key2, value) {
      var _a3;
      try {
        (_a3 = this.store) == null ? void 0 : _a3.setItem(key2, JSON.stringify(value));
      } catch {
      }
    }
    receipt(recent) {
      const raw = this.read(RECEIPTS);
      const saved = raw && Number.isSafeInteger(raw.total) && raw.total >= 0 && typeof raw.day === "string" && Array.isArray(raw.claimed) ? raw : void 0;
      return recent && recent.total > ((saved == null ? void 0 : saved.total) || 0) ? recent : saved;
    }
    load() {
      const wallet = restoreWallet(this.read(KEY));
      applyReceipt(wallet, this.receipt());
      this.base.set(wallet, restoreWallet(wallet));
      return wallet;
    }
    merged(wallet) {
      const base = this.base.get(wallet), raw = this.read(KEY);
      if (!base || !raw) return restoreWallet(wallet);
      const next = restoreWallet(raw);
      next.coins = Math.max(0, next.coins + wallet.coins - base.coins);
      if (wallet.lastLoginDay !== base.lastLoginDay && next.lastLoginDay === wallet.lastLoginDay) {
        next.coins = Math.max(0, next.coins - DAILY_LOGIN_BONUS);
      }
      if (wallet.lastLoginDay > next.lastLoginDay) next.lastLoginDay = wallet.lastLoginDay;
      next.ownedBikes = [.../* @__PURE__ */ new Set([...next.ownedBikes, ...wallet.ownedBikes])];
      next.ownedCosmetics = [.../* @__PURE__ */ new Set([...next.ownedCosmetics, ...wallet.ownedCosmetics])];
      if (wallet.equippedBike !== base.equippedBike) next.equippedBike = wallet.equippedBike;
      for (const target of /* @__PURE__ */ new Set([...Object.keys(wallet.equippedCosmetics), ...Object.keys(base.equippedCosmetics)])) {
        const item = wallet.equippedCosmetics[target];
        if (item === base.equippedCosmetics[target]) continue;
        if (item) next.equippedCosmetics[target] = item;
        else delete next.equippedCosmetics[target];
      }
      const daily = mergeProgress(next.dailyChallenges, wallet.dailyChallenges, base.dailyChallenges);
      if (daily) next.dailyChallenges = daily;
      return next;
    }
    publish(wallet, merged) {
      this.write(KEY, merged);
      Object.assign(wallet, merged);
      this.base.set(wallet, restoreWallet(wallet));
    }
    sync(wallet) {
      if (!this.read(KEY)) return;
      const base = this.base.get(wallet);
      if (base && JSON.stringify(restoreWallet(wallet)) !== JSON.stringify(base)) {
        this.save(wallet);
        return;
      }
      const latest = this.load();
      Object.assign(wallet, latest);
      this.base.set(wallet, restoreWallet(latest));
    }
    save(wallet) {
      const merged = this.merged(wallet);
      applyReceipt(merged, this.receipt());
      this.publish(wallet, merged);
    }
    async claim(wallet, day, id, currentDay) {
      let amount = 0;
      const commit = (recent) => {
        const merged = this.merged(wallet);
        const last2 = this.receipt(recent);
        applyReceipt(merged, last2);
        const daily = merged.dailyChallenges;
        const goal2 = dailySelection(day).find((task) => task.id === id);
        if (day !== currentDay() || !goal2 || (daily == null ? void 0 : daily.day) !== day || daily.claimed.includes(id) || (daily.progress[id] || 0) < goal2.target) {
          this.publish(wallet, merged);
          return;
        }
        const receipt = { day, claimed: [...daily.claimed, id], total: (merged.dailyRewardTotal || 0) + goal2.reward };
        this.write(RECEIPTS, receipt);
        applyReceipt(merged, receipt);
        this.publish(wallet, merged);
        amount = goal2.reward;
        return receipt;
      };
      if (this.store) await coordinateTabs(RECEIPTS, commit);
      else commit();
      return amount;
    }
  };

  // assets/scripts/SaveData.ts
  var _SaveData = class _SaveData {
    static load() {
      return this.persistence.load();
    }
    static save(wallet) {
      this.persistence.save(wallet);
    }
    /** 进游戏时调用: 每天登录送 DAILY_LOGIN_BONUS 金币, 同一天只领一次。 */
    static claimDaily(wallet) {
      const got = claimDailyLogin(wallet, todayString(), DAILY_LOGIN_BONUS);
      if (got > 0) _SaveData.save(wallet);
      return got;
    }
  };
  _SaveData.persistence = new WalletPersistence(sys.localStorage);
  var SaveData = _SaveData;

  // assets/scripts/TikTokMinis.ts
  var host = globalThis;
  function ttGame() {
    var _a3, _b, _c;
    return (_c = (_b = (_a3 = host.TTMinis) == null ? void 0 : _a3.game) != null ? _b : host.tt) != null ? _c : null;
  }
  var TikTokMinis = {
    /** 是否在 TikTok 小游戏运行环境里。 */
    get isInTikTok() {
      return host.TTMinis != null || host.tt != null;
    },
    /** 必须接 TikTok Login 才能过审。失败时返回 null, 游戏照常玩(游客模式)。 */
    login() {
      const tt = ttGame();
      if (!(tt == null ? void 0 : tt.login)) return Promise.resolve(null);
      return new Promise((resolve) => {
        tt.login({
          success: (res) => resolve(res),
          fail: () => resolve(null)
        });
      });
    },
    /**
     * 激励视频广告: 复活 / 金币翻倍用。看完返回 true; 中途关掉/失败返回 false。
     * 正式上线前要在 TikTok 开发者后台建广告位, 把 adUnitId 填进来。
     * 非 TikTok 环境(编辑器预览)下直接按"看完"处理, 方便测试复活流程。
     */
    showRewardedVideoAd(adUnitId) {
      var _a3;
      const modern = (_a3 = host.TTMinis) == null ? void 0 : _a3.game;
      const tt = typeof (modern == null ? void 0 : modern.createRewardedVideoAd) === "function" ? modern : host.tt;
      if (typeof (tt == null ? void 0 : tt.createRewardedVideoAd) !== "function") return Promise.resolve(!TikTokMinis.isInTikTok);
      if (!adUnitId) {
        console.warn("[TikTokMinis] rewardedAdUnitId is empty, skip ad");
        return Promise.resolve(false);
      }
      return new Promise((resolve) => {
        let ad;
        let settled = false;
        const finish = (ok) => {
          var _a4, _b;
          if (settled) return;
          settled = true;
          resolve(ok);
          try {
            (_a4 = ad == null ? void 0 : ad.offClose) == null ? void 0 : _a4.call(ad, onClose);
            (_b = ad == null ? void 0 : ad.offError) == null ? void 0 : _b.call(ad, onError);
          } catch {
          }
        };
        const onClose = (res) => finish((res == null ? void 0 : res.isEnded) === true);
        const onError = () => finish(false);
        try {
          ad = tt.createRewardedVideoAd({ adUnitId });
          ad.onClose(onClose);
          ad.onError(onError);
          Promise.resolve(ad.show()).catch(onError);
        } catch {
          finish(false);
        }
      });
    },
    /** 插屏广告: 每局最多 1 次, 别刷屏。 */
    showInterstitialAd(adUnitId) {
      const tt = ttGame();
      if (!(tt == null ? void 0 : tt.createInterstitialAd) || !adUnitId) return;
      try {
        void tt.createInterstitialAd({ adUnitId }).show().catch(() => void 0);
      } catch {
      }
    }
  };

  // assets/scripts/GameManager.ts
  var { ccclass, property } = _decorator;
  var LOGICAL_H = 540;
  var GameManager = class extends Component {
    constructor() {
      super(...arguments);
      this.rewardedAdUnitId = "";
      this.fixedSeed = 0;
      this.rideInput = new RideInputClock();
      this.lastRunX = 0;
      this.onWindowBlur = () => this.setPaused(true);
      this.ridePointer = null;
      this.downKeys = /* @__PURE__ */ new Set();
      this.state = "menu";
      this.haptics = new RideHaptics(() => this.sounds.enabled);
      this.dailyNotices = [];
      this.dailyNoticeTime = 0;
      this.dailyVersion = "";
      this.resultsDay = "";
      this.menuFlights = [];
      this.trialRequest = 0;
      this.shopTrialState = "";
      this.shopDateCheck = 0;
      this.best = 0;
      this.credited = 0;
      this.startBest = 0;
      this.voluntarilyEnded = false;
      this.rewardFor = null;
      this.disabledButtons = /* @__PURE__ */ new WeakSet();
      this.doubled = false;
      this.lastTier = 0;
      this.dieT = 0;
      this.W = 960;
      this.H = LOGICAL_H;
      this.fullPanelWidth = 960;
      this.fullPanelHeight = LOGICAL_H;
      this.uiLeft = 0;
      this.uiTop = 0;
      this.uiScale = 1;
      this.measuredLabels = /* @__PURE__ */ new WeakMap();
      this.hudCoinBump = 0;
      this.bannerT = 99;
      this.countT = 99;
      this.countTarget = 0;
      this.bestPassed = false;
      this.menuCoinIcon = null;
      this.flyCoins = [];
      this.confettiBits = [];
      this.catHints = new CatJumpHints();
      this.tutorial = { jumped: false, flipped: false, catJumped: false, catHintShown: false };
      this.keyboardHints = typeof matchMedia === "function" && matchMedia("(pointer: fine)").matches;
      this.hud = {};
      this.toastT = 0;
      this.overArt = null;
      this.confirmYes = null;
      this.previewNode = null;
      this.petPreview = "cat";
      this.menuT = 0;
      this.tryT = 0;
      this.tryBike = null;
      this.tryOutfit = null;
      this.tryPet = null;
      this.shopTab = "bike";
      this.hintSeen = {};
      this.artFrames = [];
      this.hintShown = /* @__PURE__ */ new Set();
    }
    get soundMuted() {
      return this.sounds.muted;
    }
    setSoundMuted(muted) {
      this.sounds.setMuted(muted);
    }
    // ------------------------------------------------------------ 生命周期
    onLoad() {
      var _a3;
      setLang(resolveLanguage(sys.languageCode, this.languageOverride));
      this.wallet = SaveData.load();
      this.trials = new BikeTrials(sys.localStorage);
      this.daily = new DailyChallenges(this.wallet, (wallet) => SaveData.save(wallet), void 0, SaveData.persistence);
      this.root = makeNode("Game", this.node);
      this.sounds = new RideAudio(new CocosRideAudio(this.root), sys.localStorage);
      const panoramaLayer = makeNode("PaintedValley", this.root);
      const skyNode = makeNode("Sky", this.root);
      skyNode.addComponent(Graphics);
      const decorLayer = makeNode("Decor", this.root);
      const earthBase = makeNode("Earth", this.root);
      const earthMask = makeNode("EarthMaterial", this.root);
      const worldNode = makeNode("World", this.root);
      worldNode.addComponent(Graphics);
      const boards = { art: makeNode("TrailSigns", this.root), labels: makeNode("TrailLettering", this.root) };
      const midNode = makeNode("WorldMid", this.root);
      midNode.addComponent(Graphics);
      const spriteLayer = makeNode("Characters", this.root);
      const frontNode = makeNode("WorldFront", this.root);
      frontNode.addComponent(Graphics);
      const textLayer = makeNode("WorldText", this.root);
      this.view = new GameView(worldNode, textLayer, midNode, spriteLayer, frontNode, skyNode, decorLayer, panoramaLayer, { base: earthBase, mask: earthMask }, boards);
      resources.loadDir("art", SpriteFrame, (err, frames) => {
        var _a4, _b;
        if (!err && frames) {
          this.view.sprites.setFrames(frames);
          this.view.decor.setFrames(frames);
          this.view.signs.setFrames(frames);
          this.view.panorama.setFrames(frames);
          (_a4 = this.view.earth) == null ? void 0 : _a4.setFrames(frames);
          this.artFrames = frames;
          this.updateCover();
          if (((_b = this.menuPanel) == null ? void 0 : _b.active) && this.menuCoins) this.refreshShop();
        }
      });
      const touchPad = this.jumpSurface = makeNode("JumpSurface", this.root);
      this.controls = makeNode("Interface", this.root);
      this.resizeViewport();
      touchPad.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
      touchPad.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
      touchPad.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
      const hudNode = this.hudLayer = makeNode("HUD", this.controls);
      this.hudPen = new Pen(hudNode.addComponent(Graphics));
      this.hudPen.W = this.W;
      this.hudPen.H = this.H;
      this.hudArt = new PenArt(this.hudPen);
      this.tutLabel = this.label(hudNode, "", 16, 30, this.H - 95, "#fff0cc", "left");
      this.hud.dist = this.label(hudNode, "", 27, 26, 36, "#fff0cc", "left");
      this.hud.place = this.label(hudNode, "", 13, 26, 60, "#e4dfc8", "left");
      this.hud.coins = this.label(hudNode, "", 18, this.W - 141, 33, "#ffcf69", "right");
      this.hud.best = this.label(hudNode, "", 14, 0, 29, "#e5dac0", "left");
      this.hud.chaser = this.label(hudNode, "", 14, 18, this.H - 31, "#fff3d6", "left");
      this.hud.companion = this.label(hudNode, "", 14, 201, this.H - 21, "#ffefd0", "left");
      this.dailyMessage = this.label(hudNode, "", 13, this.W / 2, this.H - 64, "#d8edbc");
      this.bannerLabel = this.label(hudNode, "", 18, this.W / 2, 28, "#ffe6ae");
      this.controlGuard = makeNode("ControlGutter", hudNode, 130, 66);
      this.controlGuard.setPosition(this.W / 2 - 65, this.H / 2 - 33, 0);
      this.controlGuard.on(Node.EventType.TOUCH_START, () => void 0, this);
      this.soundButton = this.button(hudNode, this.soundMuted ? "\u266A \xD7" : "\u266A", this.W - 94, 33, 43, 43, "#254238", "#fff0cc", () => {
        this.setSoundMuted(!this.soundMuted);
        this.soundButton.string = this.soundMuted ? "\u266A \xD7" : "\u266A";
      });
      this.pauseButton = this.button(hudNode, "\u2161", this.W - 32, 33, 43, 43, "#254238", "#fff0cc", () => this.setPaused(true));
      for (const button of [this.soundButton, this.pauseButton]) {
        button.node.parent.getComponent(UITransform).setContentSize(57, 58);
      }
      this.buildMenu();
      this.buildTrailhead();
      this.buildOver();
      this.buildPause();
      this.buildConfirm();
      this.rewardLayer = makeNode("RewardCoins", this.controls);
      this.confettiPen = new Pen(this.rewardLayer.addComponent(Graphics));
      this.confettiArt = new PenArt(this.confettiPen);
      const toastNode = makeNode("Toast", this.controls);
      this.toastPen = new Pen(toastNode.addComponent(Graphics));
      this.toastPen.W = this.W;
      this.toastPen.H = this.H;
      this.toastLabel = this.label(toastNode, "", 15, this.W / 2, 70, "#ffffff");
      try {
        this.best = parseInt(sys.localStorage.getItem("jungle-moto-best") || "0", 10) || 0;
      } catch {
        this.best = 0;
      }
      try {
        const value = JSON.parse(sys.localStorage.getItem("jungle-moto-hints-v1") || "{}");
        if (value && typeof value === "object" && !Array.isArray(value)) this.hintSeen = value;
      } catch {
      }
      try {
        this.tutorial = { ...this.tutorial, ...JSON.parse(sys.localStorage.getItem("jungle-moto-tutorial-v1") || "{}") };
      } catch {
      }
      const got = SaveData.claimDaily(this.wallet);
      if (got > 0) this.toast(t("daily", { n: got }));
      void TikTokMinis.login();
      input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
      input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
      game.on(Game.EVENT_HIDE, this.onHide, this);
      (_a3 = globalThis.addEventListener) == null ? void 0 : _a3.call(globalThis, "blur", this.onWindowBlur);
      game.on(Game.EVENT_SHOW, this.onShow, this);
      view.on("canvas-resize", this.resizeViewport, this);
      view.on("design-resolution-changed", this.resizeViewport, this);
      this.showMenu();
    }
    /** The valley fills the whole window. Text and touch controls occupy the usable rectangle. */
    resizeViewport() {
      const visible = view.getVisibleSize();
      if (visible.width <= 0 || visible.height <= 0) return;
      const origin = view.getVisibleOrigin(), safe = sys.getSafeAreaRect();
      const left = Math.max(0, safe.x - origin.x), bottom = Math.max(0, safe.y - origin.y);
      const right = Math.min(visible.width, safe.x + safe.width - origin.x);
      const top = Math.min(visible.height, safe.y + safe.height - origin.y);
      const usable = right > left && top > bottom;
      const worldScale = visible.height / LOGICAL_H, worldW = visible.width / worldScale;
      const safeW = usable ? right - left : visible.width, safeH = usable ? top - bottom : visible.height;
      const oldW = this.W, oldWorldW = this.view.W;
      this.uiScale = safeH / visible.height;
      this.W = safeW * LOGICAL_H / safeH;
      this.uiLeft = usable ? left / worldScale : 0;
      this.uiTop = usable ? (visible.height - top) / worldScale : 0;
      const dx = this.uiLeft + (safeW - visible.width) / (2 * worldScale);
      const dy = (visible.height - safeH) / (2 * worldScale) - this.uiTop;
      this.root.setScale(worldScale, worldScale, 1);
      this.controls.setScale(this.uiScale, this.uiScale, 1);
      this.controls.setPosition(dx, dy, 0);
      this.view.setSize(worldW, LOGICAL_H);
      this.jumpSurface.setPosition(dx, dy, 0);
      this.jumpSurface.getComponent(UITransform).setContentSize(safeW / worldScale, safeH / worldScale);
      this.fullPanelWidth = (worldW + 2 * Math.abs(dx)) / this.uiScale;
      this.fullPanelHeight = (LOGICAL_H + 2 * Math.abs(dy)) / this.uiScale;
      if (!this.trailhead) return;
      for (const pane of [this.menuPanel, this.trailhead, this.overPanel, this.pausePanel, this.confirmPanel]) this.sizePanel(pane);
      if (Math.abs(this.W - oldW) > 0.05) {
        const shift = (this.W - oldW) / 2;
        const move = (node, x) => node.setPosition(node.position.x + x, node.position.y, 0);
        for (const label of [this.tutLabel, this.hud.dist, this.hud.place, this.hud.chaser, this.hud.companion]) move(label.node, -shift);
        move(this.hud.coins.node, shift);
        move(this.soundButton.node.parent, shift);
        move(this.pauseButton.node.parent, shift);
        move(this.controlGuard, shift);
        this.hudPen.W = this.toastPen.W = this.overPen.W = this.W;
        this.menuPanel.destroyAllChildren();
        this.trailhead.destroyAllChildren();
        this.previewNode = null;
        this.menuCoinIcon = null;
        this.dailyVersion = "";
        this.buildMenu(this.menuPanel);
        this.buildTrailhead(this.trailhead);
        this.trailRecord.string = this.best ? t("menu.record", { n: this.best }) : "";
        if (this.menuPanel.active) this.refreshShop();
        if (this.state === "menu") this.refreshDailyBoard();
        if (this.toastLabel.string) this.drawToast();
      } else this.updateCover();
      if (Math.abs(worldW - oldWorldW) > 0.05 && (this.state === "paused" || this.state === "over")) this.view.draw(this.sim, []);
    }
    onDestroy() {
      var _a3;
      this.daily.flush();
      this.trialRequest++;
      this.rewardFor = null;
      this.sounds.dispose();
      view.off("canvas-resize", this.resizeViewport, this);
      view.off("design-resolution-changed", this.resizeViewport, this);
      input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
      input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
      game.off(Game.EVENT_HIDE, this.onHide, this);
      (_a3 = globalThis.removeEventListener) == null ? void 0 : _a3.call(globalThis, "blur", this.onWindowBlur);
      game.off(Game.EVENT_SHOW, this.onShow, this);
    }
    update(rawDt) {
      const frameMs = rideClockMs();
      const dt = Math.max(0, Math.min(0.1, rawDt));
      if (this.state === "menu") {
        this.shopDateCheck -= dt;
        if (this.shopDateCheck <= 0) {
          this.shopDateCheck = 1;
          this.refreshDailyBoard();
          if (this.menuPanel.active) this.refreshTrialAvailability();
        }
        if (this.menuPanel.active) {
          this.menuT += dt;
          this.tryT -= dt;
          if (this.tryT <= 0) {
            this.tryBike = null;
            this.tryOutfit = null;
            this.tryPet = null;
          }
          this.drawMenuPreview(this.menuT);
        }
        this.drawConfetti(dt);
        this.stepToast(dt);
        return;
      }
      if (this.state === "paused") return;
      if (this.state === "over") {
        this.shopDateCheck -= dt;
        if (this.shopDateCheck <= 0) {
          this.shopDateCheck = 1;
          if (this.resultsDay !== todayString()) this.drawDailyResults();
        }
        if (this.countT < 0.9) {
          this.countT = Math.min(0.9, this.countT + dt);
          const k = this.countT / 0.9;
          this.overBig.string = Math.round(this.countTarget * (1 - Math.pow(1 - k, 3))) + " " + t("hud.unit");
        }
        this.stepToast(dt);
        return;
      }
      const s = this.sim;
      if (this.state === "running") this.stepRunning(dt, frameMs);
      else if (this.state === "dying") this.stepDying(dt);
      this.view.running = this.state === "running";
      this.view.dying = this.state === "dying";
      this.view.update(dt, s);
      const canTeach = this.state === "running" && this.toastT <= 0 && this.bannerT >= 2.4;
      const hints = canTeach ? this.hints(s) : [];
      this.view.draw(s, hints);
      if (this.hudLayer.active) this.drawHud(s, dt, canTeach && !hints.length);
      this.stepToast(dt);
    }
    stepToast(dt) {
      if (this.toastT <= 0) return;
      this.toastT -= dt;
      if (this.toastT <= 0) this.toastLabel.string = "";
      this.drawToast();
    }
    // ------------------------------------------------------------ 输入
    onTouchStart(e) {
      var _a3;
      if (this.state !== "running" || this.ridePointer !== null) return;
      this.keyboardHints = false;
      this.ridePointer = (_a3 = e == null ? void 0 : e.getID()) != null ? _a3 : 0;
      this.rideInput.setHeld(this.sim, true);
    }
    onTouchEnd(e) {
      var _a3;
      if (this.ridePointer !== ((_a3 = e == null ? void 0 : e.getID()) != null ? _a3 : 0)) return;
      this.ridePointer = null;
      if (!this.downKeys.has(32 /* SPACE */) && !this.downKeys.has(38 /* ARROW_UP */)) this.rideInput.setHeld(this.sim, false);
    }
    onKeyDown(e) {
      const k = e.keyCode;
      if (this.downKeys.has(k)) return;
      this.downKeys.add(k);
      if (k === 32 /* SPACE */ || k === 38 /* ARROW_UP */) {
        this.keyboardHints = true;
        if (this.state === "paused") this.setPaused(false);
        else if (this.state === "running") this.rideInput.setHeld(this.sim, true);
      } else if (k === 80 /* KEY_P */ || k === 27 /* ESCAPE */) this.setPaused(this.state === "running");
    }
    onKeyUp(e) {
      this.downKeys.delete(e.keyCode);
      if (this.state === "running" && this.ridePointer === null && !this.downKeys.has(32 /* SPACE */) && !this.downKeys.has(38 /* ARROW_UP */)) this.rideInput.setHeld(this.sim, false);
    }
    onHide() {
      this.daily.flush();
      this.ridePointer = null;
      this.downKeys.clear();
      this.sounds.setHidden(true);
      this.setPaused(true);
    }
    onShow() {
      this.sounds.setHidden(false);
      if (this.state === "menu") this.refreshDailyBoard();
      if (this.state === "over" && this.resultsDay !== todayString()) this.drawDailyResults();
      if (this.menuPanel.active) this.refreshTrialAvailability();
    }
    // ------------------------------------------------------------ 流程
    resetRidePresentation() {
      this.rideInput.reset();
      this.lastRunX = this.sim.x;
      const v = this.view;
      resetRideCamera(v, this.sim);
      resetStone(v, this.sim, PLAYER_SCREEN_X);
      v.scrollX = this.sim.x - PLAYER_SCREEN_X;
      v.shake = v.flash = v.dazeT = v.crashT = v.landT = v.fallT = 0;
      v.tuck = v.airPose = v.trumpetT = v.boostT = v.elephantWalk = 0;
      v.eaglePerchedAt = v.eagleBoardAt = v.elephantBoardAt = -Infinity;
      v.squashed = false;
      v.wreck = null;
      v.hopIn = null;
      v.rideRotation = {};
      v.pickup = v.seatSample = v.eagleLanding = v.elephantPilot = void 0;
      v.particles = [];
      v.floaters = [];
      v.rings = [];
      v.trail = [];
      v.runaways = [];
      this.dailyNotices = [];
      this.dailyNoticeTime = 0;
      this.dailyMessage.string = "";
      this.flyCoins = [];
      this.bannerT = 99;
      this.bannerLabel.string = "";
      this.toastT = 0;
      this.toastLabel.string = "";
      this.drawToast();
    }
    startRun(replaySeed, trialBike) {
      var _a3;
      this.trialRequest++;
      this.pendingTrial = void 0;
      this.trialBike = trialBike;
      this.daily.startRun();
      this.rewardLayer.active = false;
      this.confettiBits = [];
      this.menuFlights = [];
      const bikeId = trialBike != null ? trialBike : this.wallet.ownedBikes.includes(this.wallet.equippedBike) ? this.wallet.equippedBike : "starter";
      const seed = (_a3 = replaySeed != null ? replaySeed : this.selectedSeed) != null ? _a3 : this.fixedSeed || Math.random() * 1e9 >>> 0;
      this.ridePointer = null;
      this.downKeys.clear();
      this.sim = new GameSim({ seed, bikeId });
      this.catHints = new CatJumpHints(!!this.tutorial.catHintShown);
      this.resetRidePresentation();
      if (trialBike) {
        this.bannerT = 0;
        this.bannerLabel.string = t("trial.start") + "\n" + t("trial.bike", { name: bikeName(trialBike) });
      }
      this.view.best = this.best;
      this.view.wear = { ...this.wallet.equippedCosmetics };
      this.startBest = this.best;
      this.voluntarilyEnded = false;
      this.rewardFor = null;
      this.credited = 0;
      this.doubled = false;
      this.lastTier = 0;
      this.hintShown.clear();
      this.trailhead.active = false;
      this.menuPanel.active = false;
      this.overPanel.active = false;
      this.pausePanel.active = false;
      this.state = "running";
      this.sounds.setActive(true);
      this.hudLayer.active = true;
      this.bestPassed = false;
    }
    stepRunning(dt, frameMs) {
      const px0 = this.lastRunX;
      const events = this.rideInput.frame(this.sim, dt, frameMs);
      this.lastRunX = this.sim.x;
      this.sounds.updateEngine(this.sim);
      this.sounds.events(events, this.sim.time);
      this.dailyNotices.push(...this.daily.advance(events, this.sim.distanceM));
      this.haptics.events(events);
      for (const e of events) this.onSimEvent(e);
      const s = this.sim;
      if (!s.grounded && s.canFlip && !s.hasAnimal("cat") && !s.hasAnimal("dog")) {
        for (const o of s.map.obstacles) {
          if (o.hit || o.k === "mud" || o.k === "vine" || !(o.x > px0 && o.x <= s.x)) continue;
          const clear = s.groundY(o.x) - OBSTACLES[o.k].h - s.y;
          if (clear >= 0 && clear < 70) this.view.spark(s.x, s.y - 10, 8, "#9be8ff");
        }
      }
      if (!this.bestPassed && this.best >= 30 && s.distanceM > this.best) {
        this.bestPassed = true;
        if (this.toastT <= 0) {
          this.bannerT = 0;
          this.bannerLabel.string = t("banner.newBest");
        }
        this.view.spark(s.x, s.y - 40, 26, "#ffe066");
      }
      const tier = tierIndexForDistance(this.sim.distanceM);
      if (tier > this.lastTier) {
        this.lastTier = tier;
        this.view.boostT = 1.4;
        this.view.shake = Math.max(this.view.shake, 3);
      }
    }
    onSimEvent(e) {
      this.view.onEvent(e, this.sim);
      this.catHints.observe(this.sim, e);
      if (learnRideControl(this.tutorial, e)) this.saveTutorial();
      const notice = rideEventNotice(e);
      if (notice) {
        this.bannerT = 99;
        this.toast(notice, 1.3);
      }
      switch (e.type) {
        case "coin": {
          const [x, y] = this.view.worldToScreen(this.sim, e.x, e.y);
          this.flyCoins.push({ x0: (x - this.uiLeft) / this.uiScale, y0: (y - this.uiTop) / this.uiScale, t: 0 });
          break;
        }
        case "die":
          this.startDying();
          break;
        default:
          break;
      }
    }
    startDying() {
      this.state = "dying";
      this.sounds.setDying();
      this.dieT = 0;
      this.view.squashed = false;
      this.view.shake = this.sim.dieCause === "gap" ? 6 : 10;
      if (this.sim.dieCause === "obstacle") {
        this.view.crashT = 0.8;
        this.view.dust(this.sim.x + 10, this.sim.y, 16, "#bda57c");
      }
    }
    /** 结束动画: 掉崖继续往下掉; 否则巨石从后面加速滚上来碾过去 + 尘土 + 震屏 + 闪白。 */
    stepDying(dt) {
      this.dieT += dt;
      this.sim.step(dt);
      if (this.sim.dieCause === "gap") {
        if (!this.view.wreck) {
          this.view.startWreck(this.sim, true);
          this.view.squashed = true;
        }
        this.view.stepWreck(dt);
        if (this.dieT > 1) this.showOver();
        return;
      }
      this.view.stepWreck(dt);
      const v = 650 + this.dieT * 1400;
      this.view.boulderVisX += v * dt;
      this.view.boulderRoll += v * dt / 56;
      if (!this.view.squashed && this.view.boulderVisX >= PLAYER_SCREEN_X - 20) {
        this.sounds.crush();
        this.haptics.crush();
        this.view.squashed = true;
        this.view.shake = 22;
        this.view.flash = 0.18;
        this.view.dust(this.sim.x, this.sim.y - 10, 40, "#c9b18a");
        this.view.debris(this.sim.x, this.sim.y, 10, [this.sim.bike.color, "#333333"], 20, 40);
        this.view.startWreck(this.sim, false);
      }
      if (this.dieT > 1.8) this.showOver();
    }
    showOver() {
      this.daily.flush();
      const entering = this.state !== "over";
      this.state = "over";
      this.sounds.setActive(false);
      this.hudLayer.active = false;
      if (entering) {
        this.toastT = 0;
        this.toastLabel.string = "";
        this.drawToast();
      }
      this.wallet.coins += this.sim.runCoins - this.credited;
      this.credited = this.sim.runCoins;
      const d = Math.floor(this.sim.distanceM);
      const newBest = d > this.startBest;
      if (d > this.best) {
        this.best = d;
        try {
          sys.localStorage.setItem("jungle-moto-best", String(d));
        } catch {
        }
      }
      SaveData.save(this.wallet);
      const why = t("over.why." + (this.voluntarilyEnded ? "quit" : this.sim.dieCause === "gap" ? "gap" : this.sim.dieCause === "obstacle" ? "obstacle" : "chaser"));
      const next = this.trialBike ? this.sim.bike : BIKES.find((b) => !this.wallet.ownedBikes.includes(b.id));
      this.overTitle.string = newBest ? t("over.newBest") : why;
      if (entering) {
        this.overBig.string = "0 " + t("hud.unit");
        this.countTarget = d;
        this.countT = 0;
      }
      this.overText.string = (newBest ? why + " \xB7 " : "") + t("over.summary", { coins: this.sim.runCoins, wallet: this.wallet.coins, best: this.best });
      this.overGoal.string = !next ? t("over.allBikes") : this.wallet.coins >= next.price ? tPlain("over.goalReady", { name: bikeName(next.id) }) : tPlain("over.goalNeed", { name: bikeName(next.id), n: next.price - this.wallet.coins });
      if (this.trialBike && next) this.overGoal.string = t(this.wallet.coins >= next.price ? "trial.ready" : "trial.goal", { name: bikeName(next.id), n: Math.max(0, next.price - this.wallet.coins) });
      this.resultGarage.string = t(this.trialBike ? "trial.garage" : "over.garage");
      this.drawDailyResults();
      this.drawOverCard(next ? Math.min(1, this.wallet.coins / next.price) : 1);
      if (entering) this.drawArrivalPostcard();
      this.refreshRewardButtons();
      this.seedButton.string = t("over.sameTrail", { seed: this.sim.seed });
      this.overPanel.active = true;
    }
    refreshRewardButtons(loading) {
      const revive = !this.voluntarilyEnded && this.sim.canRevive;
      const double = !this.doubled && this.sim.runCoins > 0;
      this.reviveBtn.string = loading === "revive" ? t("ad.playing") : t(revive ? "over.revive" : this.voluntarilyEnded ? "over.quitNoRevive" : "over.revived");
      this.doubleBtn.string = loading === "double" ? t("ad.playing") : this.doubled ? t("over.doubled") : t("over.double", { n: this.sim.runCoins });
      for (const [label, enabled, bg, ink] of [
        [this.reviveBtn, revive && !loading, "#f5bf65", "#302919"],
        [this.doubleBtn, double && !loading, "#355448", "#fff0d0"]
      ]) {
        const button = label.node.parent;
        if (enabled) this.disabledButtons.delete(button);
        else this.disabledButtons.add(button);
        label.color = new Color().fromHEX(enabled ? ink : "#b2bfaf");
        const p = new Pen(button.getComponent(Graphics));
        p.W = p.H = 0;
        p.clear();
        p.fill = enabled ? bg : "#2e463c";
        p.roundRect(-110, -25, 220, 50, 18);
        p.doFill();
      }
    }
    async watchReward(kind) {
      if (this.state !== "over" || this.rewardFor) return;
      if (kind === "revive" ? this.voluntarilyEnded || !this.sim.canRevive : this.doubled || !this.sim.runCoins) return;
      const run = this.sim;
      this.rewardFor = run;
      this.refreshRewardButtons(kind);
      const watched = await TikTokMinis.showRewardedVideoAd(this.rewardedAdUnitId).catch(() => false);
      if (this.rewardFor !== run || this.sim !== run || this.state !== "over") return;
      this.rewardFor = null;
      this.refreshRewardButtons();
      if (!watched) {
        this.toast(t(kind === "revive" ? "ad.notFinishedRevive" : "ad.notFinishedDouble"));
        return;
      }
      if (kind === "double") {
        this.doubled = true;
        this.wallet.coins += run.runCoins;
        SaveData.save(this.wallet);
        this.showOver();
        return;
      }
      if (!run.revive()) return;
      this.wallet.coins -= this.credited;
      this.credited = 0;
      SaveData.save(this.wallet);
      this.resetRidePresentation();
      this.rideInput.resume();
      this.overPanel.active = false;
      this.hudLayer.active = true;
      this.state = "running";
      this.sounds.setActive(true);
    }
    showMenu(garage = false) {
      this.trialRequest++;
      this.pendingTrial = void 0;
      this.rewardFor = null;
      this.sounds.setActive(false);
      this.state = "menu";
      this.hudLayer.active = false;
      this.overPanel.active = false;
      this.pausePanel.active = false;
      this.menuPanel.active = garage;
      this.trailhead.active = !garage;
      this.rewardLayer.active = true;
      this.dailyVersion = "";
      this.refreshDailyBoard();
      this.trailRecord.string = this.best ? t("menu.record", { n: this.best }) : "";
      this.view.squashed = false;
      if (garage) this.refreshShop();
    }
    setPaused(p) {
      if (p && this.state === "running") {
        this.daily.flush();
        this.rideInput.pause(this.sim);
        this.ridePointer = null;
        this.downKeys.clear();
        this.state = "paused";
        this.hudLayer.active = false;
        this.sounds.setActive(false);
        this.pausePanel.active = true;
        this.pauseStats.string = t("pause.stats", { m: Math.floor(this.sim.distanceM), coins: this.sim.runCoins, zone: zoneName(ZONES[this.sim.zoneIndex].id) });
      } else if (!p && this.state === "paused") {
        this.rideInput.resume();
        this.state = "running";
        this.sounds.setActive(true);
        this.hudLayer.active = true;
        this.pausePanel.active = false;
      }
    }
    // ------------------------------------------------------------ 新手提示
    saveTutorial() {
      try {
        sys.localStorage.setItem("jungle-moto-tutorial-v1", JSON.stringify(this.tutorial));
      } catch {
      }
    }
    hints(s) {
      const hint = nearestTrailHint(s, this.hintSeen, this.hintShown, () => {
        try {
          sys.localStorage.setItem("jungle-moto-hints-v1", JSON.stringify(this.hintSeen));
        } catch {
        }
      });
      return hint ? [hint] : [];
    }
    labelWidth(label) {
      const cached = this.measuredLabels.get(label);
      if ((cached == null ? void 0 : cached.text) === label.string) return cached.width;
      label.updateRenderData(true);
      const width = label.node.getComponent(UITransform).width;
      this.measuredLabels.set(label, { text: label.string, width });
      return width;
    }
    drawHud(s, dt, canTeach) {
      const p = this.hudPen;
      p.clear();
      const plate = (x, y, width, height) => {
        p.fill = "rgba(20,43,36,.88)";
        p.roundRect(x, y, width, height, 6);
        p.doFill();
      };
      this.hud.dist.string = Math.floor(s.distanceM) + " " + t("hud.unit");
      this.hud.place.string = t("hud.areaTier", { zone: zoneName(ZONES[s.zoneIndex].id), tier: tierName(tierIndexForDistance(s.distanceM)) });
      const meterWidth = Math.max(this.labelWidth(this.hud.dist), this.labelWidth(this.hud.place)) + 21;
      plate(16, 14, meterWidth, 59);
      this.hud.best.string = this.best > 0 ? t("hud.best", { m: this.best }) : "";
      let leftEdge = 16 + meterWidth;
      if (this.hud.best.string) {
        const bestWidth = this.labelWidth(this.hud.best) + 18;
        plate(25 + meterWidth, 14, bestWidth, 29);
        leftEdge = 25 + meterWidth + bestWidth;
        this.hud.best.node.setPosition(34 + meterWidth - this.W / 2, this.H / 2 - 29, 0);
      }
      this.hud.coins.string = String(s.runCoins);
      const coinX = this.W - 169 - this.labelWidth(this.hud.coins);
      plate(coinX - 14, 14, this.W - 131 - coinX + 14, 37);
      for (const c of this.flyCoins) {
        c.t += dt / 0.5;
        const k2 = Math.min(1, c.t), ease2 = k2 * k2 * (3 - 2 * k2);
        const x = c.x0 + (coinX - c.x0) * ease2, y = c.y0 + (32 - c.y0) * ease2 - Math.sin(k2 * Math.PI) * 60;
        p.save();
        p.translate(x, y);
        p.scale(0.8 - k2 * 0.25, 0.8 - k2 * 0.25);
        drawCoinArt(this.hudArt, this.view.time, c.x0);
        p.restore();
      }
      if (this.flyCoins.some((c) => c.t >= 1)) this.hudCoinBump = 1;
      this.flyCoins = this.flyCoins.filter((c) => c.t < 1);
      this.hudCoinBump = Math.max(0, this.hudCoinBump - dt * 5);
      p.save();
      p.translate(coinX, 32);
      const k = 0.73 + this.hudCoinBump * 0.22;
      p.scale(k, k);
      drawCoinArt(this.hudArt, 0, 0);
      p.restore();
      this.hud.chaser.string = t(s.chaser.warned ? "hud.pursuit" : "hud.safety");
      const bx = 18, by = this.H - 20, bw = 155;
      p.fill = "rgba(26,30,24,.75)";
      p.roundRect(bx, by, bw, 9, 3);
      p.doFill();
      const pct = Math.max(0, Math.min(1, s.chaser.distance / 320));
      if (pct > 0.01) {
        p.fill = s.chaser.warned ? "#fb9676" : "#b4d48c";
        p.roundRect(bx + 1, by + 1, (bw - 2) * pct, 7, 2.5);
        p.doFill();
      }
      this.hud.companion.string = companionStatus(s);
      if (this.hud.companion.string) {
        const width = this.labelWidth(this.hud.companion);
        const scale = Math.min(1, Math.max(1, this.W - 225) / width);
        this.hud.companion.node.setScale(scale, scale, 1);
        plate(191, this.H - 35, width * scale + 20, 27);
      }
      this.tutLabel.string = canTeach ? controlTip(s, this.tutorial, this.keyboardHints, this.catHints.available) : "";
      if (this.tutLabel.string) {
        if (this.catHints.markShown()) {
          this.tutorial.catHintShown = true;
          this.saveTutorial();
        }
        const width = this.labelWidth(this.tutLabel) + 26;
        plate(17, this.H - 111, width, 32);
      }
      this.dailyNoticeTime -= dt;
      if (this.dailyNoticeTime <= 0) {
        const done = this.dailyNotices.shift();
        this.dailyMessage.string = done ? t("dailyTasks.complete", { name: t(done.key, { n: done.target }) }) : "";
        if (done) this.dailyNoticeTime = 2.2;
      }
      if (this.dailyMessage.string) {
        const w = Math.min(this.W - 48, this.labelWidth(this.dailyMessage) + 24);
        plate((this.W - w) / 2, this.H - 78, w, 28);
      }
      this.bannerT += dt;
      const lab = this.bannerLabel;
      lab.node.active = !!lab.string && this.bannerT < 2.4;
      if (lab.node.active) {
        const width = this.labelWidth(lab) + 30;
        p.alpha = Math.max(0, Math.min(1, this.bannerT / 0.15, (2.4 - this.bannerT) / 0.35));
        const x = (this.W - width) / 2;
        const crowded = x < leftEdge + 8 || x + width > coinX - 22;
        const tall = lab.string.includes("\n");
        const y = crowded ? tall ? 106 : 94 : tall ? 38 : 28;
        lab.node.setPosition(0, this.H / 2 - y, 0);
        const height = tall ? 58 : 34;
        plate(x, y - height / 2, width, height);
        lab.color = new Color(255, 230, 174, Math.round(p.alpha * 255));
        p.alpha = 1;
      }
    }
    /** 提示条: 游戏里在顶部, 菜单 / 结算里放到底部(不挡车库分页和按钮)。 */
    drawToast() {
      const p = this.toastPen;
      p.clear();
      if (!this.toastLabel.string) return;
      const low = this.state === "menu" || this.state === "over";
      const y = this.trailhead.active ? 70 : low ? this.H - 34 : 70;
      const w = this.labelWidth(this.toastLabel) + 32;
      p.fill = low ? "rgba(30,20,0,.88)" : "rgba(16,40,26,.8)";
      p.roundRect(this.W / 2 - w / 2, y - 15, w, 30, 15);
      p.doFill();
      if (low) {
        p.strokeStyle = "rgba(255,210,63,.6)";
        p.lineWidth = 2;
        p.roundRect(this.W / 2 - w / 2, y - 15, w, 30, 15);
        p.doStroke();
      }
      this.toastLabel.node.setPosition(0, this.H / 2 - y, 0);
    }
    /** 买到东西: 卡片上撒一把彩纸(画在菜单面板最上层)。 */
    drawConfetti(dt) {
      const p = this.confettiPen;
      p.W = this.W;
      p.H = this.H;
      p.clear();
      for (const coin of this.menuFlights) {
        coin.time += dt;
        if (coin.time < 0) continue;
        const k = Math.min(1, coin.time / 0.64);
        p.save();
        p.translate(coin.x + (coin.dx - coin.x) * k, coin.y + (coin.dy - coin.y) * k - Math.sin(k * Math.PI) * 55);
        p.scale(0.62, 0.62);
        drawCoinArt(this.confettiArt, k, coin.x);
        p.restore();
      }
      this.menuFlights = this.menuFlights.filter((c) => c.time < 0.64);
      for (const q of this.confettiBits) {
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.vy += 900 * dt;
        q.r += q.vr * dt;
        q.life -= dt;
        p.alpha = Math.max(0, Math.min(1, q.life / 0.3));
        p.save();
        p.translate(q.x, q.y);
        p.rotate(q.r);
        p.fillRect(-4, -2.5, 8, 5, q.c);
        p.restore();
      }
      p.alpha = 1;
      this.confettiBits = this.confettiBits.filter((q) => q.life > 0);
    }
    confetti(x, y) {
      const colors = ["#ffd23f", "#ff5fa2", "#7ddc5a", "#5ab4ff", "#ffffff"];
      for (let i = 0; i < 22; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 220 + Math.random() * 260;
        this.confettiBits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 20, c: colors[i % colors.length], life: 0.9 + Math.random() * 0.4 });
      }
    }
    toast(msg, sec = 1.8) {
      this.toastLabel.string = msg;
      this.toastT = sec;
    }
    label(parent, str, size, x, y, color, align = "center") {
      var _a3;
      const n = makeNode("label", parent);
      const l = n.addComponent(Label);
      l.string = str;
      l.fontSize = size;
      l.lineHeight = size + 6;
      l.isBold = true;
      l.color = new Color().fromHEX(color);
      l.horizontalAlign = align === "left" ? Label.HorizontalAlign.LEFT : align === "right" ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.CENTER;
      (_a3 = n.getComponent(UITransform)) == null ? void 0 : _a3.setAnchorPoint(align === "left" ? 0 : align === "right" ? 1 : 0.5, 0.5);
      n.setPosition(x - this.W / 2, this.H / 2 - y, 0);
      return l;
    }
    fitLabel(label, width) {
      label.overflow = Label.Overflow.SHRINK;
      label.enableWrapText = false;
      const height = label.string.split("\n").length * label.lineHeight + 6;
      label.node.getComponent(UITransform).setContentSize(width, height);
    }
    /** 圆角按钮(Graphics 背景 + Label), 点一下触发 onTap。x, y 是按钮中心的屏幕坐标。 */
    button(parent, str, x, y, w, h, bg, fg, onTap) {
      const n = makeNode("btn", parent, w, h);
      n.setPosition(x - this.W / 2, this.H / 2 - y, 0);
      const pen = new Pen(n.addComponent(Graphics));
      pen.W = 0;
      pen.H = 0;
      pen.fill = bg;
      pen.roundRect(-w / 2, -h / 2, w, h, Math.min(h / 2, 18));
      pen.doFill();
      const ln = makeNode("text", n);
      const l = ln.addComponent(Label);
      const lines = str.split("\n").length;
      l.string = str;
      l.fontSize = Math.min(18, Math.floor(h * 0.8 / lines) - 2);
      l.lineHeight = l.fontSize + 4;
      l.isBold = true;
      this.fitLabel(l, w - 16);
      l.color = new Color().fromHEX(fg);
      n.on(Node.EventType.TOUCH_END, () => {
        if (this.pendingTrial || this.disabledButtons.has(n)) return;
        onTap();
      }, this);
      return l;
    }
    panel(name) {
      const n = makeNode(name, this.controls);
      n.addComponent(Graphics);
      this.sizePanel(n);
      n.on(Node.EventType.TOUCH_START, () => void 0, this);
      n.active = false;
      return n;
    }
    sizePanel(n) {
      const w = this.fullPanelWidth, h = this.fullPanelHeight;
      n.getComponent(UITransform).setContentSize(w, h);
      const pen = new Pen(n.getComponent(Graphics));
      pen.W = pen.H = 0;
      pen.clear();
      pen.fillRect(-w / 2, -h / 2, w, h, n.name === "Menu" ? "#142c25" : "rgba(10,25,23,.62)");
    }
    buildMenu(m = this.panel("Menu")) {
      this.menuPanel = m;
      const cx = this.W / 2;
      const left = cx - Math.min(this.W * 0.19, 170);
      this.button(m, "\u2039 " + t("menu.trailhead"), Math.max(73, this.W * 0.094), 40, 132, 39, "#345246", "#f7e5bc", () => this.showMenu());
      this.label(m, t("menu.garage"), 32, left, 66, "#fff3ce");
      this.button(m, t("menu.start"), left, 157, 178, 49, "#f6bf60", "#302919", () => this.startRun());
      this.menuCoins = this.label(m, "", 16, left, 209, "#ffedc7");
      this.shopRow = makeNode("Shop", m);
      this.dailyShop = makeNode("GarageTasks", m);
    }
    refreshDailyBoard() {
      const garage = this.menuPanel.active, cards = this.daily.cards();
      const version = [garage, this.W, this.wallet.coins, ...cards.map((c) => [c.id, c.target, c.value, c.claimed].join("/"))].join("|");
      if (version === this.dailyVersion) return;
      this.dailyVersion = version;
      const parent = garage ? this.dailyShop : this.dailyHome;
      parent.destroyAllChildren();
      const x = garage ? this.W * 0.7 : Math.max(16, this.W * 0.035);
      const y = garage ? 14 : 428;
      const width = garage ? this.W * 0.285 : this.W - x * 2;
      const panel = new Pen(makeNode("TaskPanel", parent).addComponent(Graphics));
      panel.W = this.W;
      panel.H = this.H;
      panel.fill = garage ? "#203e33" : "rgba(19,44,36,.94)";
      panel.roundRect(x, y, width, garage ? 210 : 102, 8);
      panel.doFill();
      this.label(parent, t("dailyTasks.title"), garage ? 16 : 14, x + 12, y + 16, "#f7d99b", "left");
      if (!garage) this.label(parent, t("menu.myCoins", { n: this.wallet.coins }), 13, x + width - 12, y + 16, "#ffe3a0", "right");
      const column = garage ? width : width / 3;
      cards.forEach((card, i) => {
        const left = x + (garage ? 0 : i * column) + 12;
        const top = y + 32 + (garage ? i * 57 : 0);
        const name = this.label(parent, t(card.key, { n: card.target }), 15, left, top + 11, "#f3ebcf", "left");
        this.fitLabel(name, column - 24);
        const progress = this.label(parent, card.value + "/" + card.target + "  \xB7  " + t("shop.price", { n: card.reward }), 13, left, top + 33, "#d3d9ad", "left");
        const complete = card.value >= card.target;
        this.fitLabel(progress, column - (complete ? 98 : 24));
        if (complete) {
          const cx = left + column - 58, cy = top + 33;
          if (card.claimed) {
            this.fitLabel(this.label(parent, t("dailyTasks.claimed"), 13, cx, cy, "#b1c5a7"), 72);
          } else {
            const button = this.button(parent, t("dailyTasks.claim"), cx, cy, 74, 29, "#e7bb72", "#302919", async () => {
              const reward = await this.daily.claimOnce(card.id);
              if (this.state !== "menu" || !this.rewardLayer.activeInHierarchy) return;
              this.refreshDailyBoard();
              if (this.menuPanel.active) this.refreshShop();
              if (!reward || parent !== (this.menuPanel.active ? this.dailyShop : this.dailyHome)) return;
              this.confetti(cx, cy);
              const dx = garage ? this.W / 2 + this.menuCoinIcon.position.x : x + width - 28;
              const dy = garage ? 209 : y + 16;
              for (let j = 0; j < 5; j++) this.menuFlights.push({ x: cx, y: cy, dx, dy, time: -j * 0.055 });
            });
            button.fontSize = 13;
          }
        }
        if (i < 2) {
          if (garage) panel.line(left, top + 53, x + width - 12, top + 53, "#3c5748", 1);
          else panel.line(left + column - 12, top + 2, left + column - 12, top + 48, "#3c5748", 1);
        }
      });
    }
    drawDailyResults() {
      this.resultsDay = todayString();
      const changes = this.daily.changes(), cx = this.W / 2;
      this.dailyResult.destroyAllChildren();
      if (!changes.length) return;
      this.label(this.dailyResult, t("dailyTasks.runTitle"), 12, cx, 239, "#d8d3a7");
      const width = 462 / changes.length;
      changes.forEach(({ card, delta }, i) => {
        const text = t(card.key, { n: card.target }) + "  +" + delta;
        const label = this.label(this.dailyResult, text, 13, cx - 231 + (i + 0.5) * width, 260, "#dcf1be");
        this.fitLabel(label, width - 8);
      });
    }
    buildTrailhead(panel = this.panel("Trailhead")) {
      this.trailhead = panel;
      const pic = makeNode("TrailheadArt", panel);
      this.cover = pic.addComponent(Sprite);
      this.cover.sizeMode = Sprite.SizeMode.CUSTOM;
      this.updateCover();
      const x = Math.max(30, this.W * 0.069);
      this.label(panel, t("menu.location"), 16, x, 134, "#f7daa2", "left");
      const title = this.label(panel, t("game.title"), Math.min(72, this.W * 0.077), x - 3, 198, "#fff2ce", "left");
      this.fitLabel(title, Math.min(this.W - x * 2, 550));
      this.label(panel, t(getLang() === "th" ? "game.titleEn" : "game.titleThai"), 28, x, 257, "#e1c385", "left");
      this.button(panel, "\u25B6  " + t("menu.ride"), x + 75, 343, 150, 54, "#f6bf60", "#302919", () => this.startRun());
      this.button(panel, t("menu.garage"), x + 215, 343, 104, 54, "#345246", "#fff2d4", () => this.showMenu(true));
      this.label(panel, t(this.keyboardHints ? "menu.keys" : "menu.controls"), 15, x, 396, "#f0e8d1", "left");
      this.trailRecord = this.label(panel, "", 14, x, 102, "#efd298", "left");
      this.dailyHome = makeNode("TrailheadTasks", panel);
    }
    updateCover() {
      if (!this.cover) return;
      const frame2 = this.artFrames.find((f) => f.name === "trailhead");
      if (!frame2) return;
      this.cover.spriteFrame = frame2;
      const scale = Math.max(this.fullPanelWidth / 1600, this.fullPanelHeight / 900);
      this.cover.node.getComponent(UITransform).setContentSize(1600 * scale, 900 * scale);
    }
    /** 车库: 三个分页(摩托 / 骑手衣服 / 动物装扮), 每张卡上半是画好的缩略图, 下半是名字和价格。 */
    async watchTrial(id) {
      if (this.pendingTrial || !this.menuPanel.active || !this.trials.available(this.wallet, id)) return;
      const request = ++this.trialRequest;
      this.pendingTrial = id;
      this.refreshShop();
      const current2 = () => request === this.trialRequest && this.state === "menu" && this.menuPanel.active;
      const granted = await this.trials.watch(this.wallet, id, () => TikTokMinis.showRewardedVideoAd(this.rewardedAdUnitId), current2);
      if (!current2()) return;
      this.pendingTrial = void 0;
      if (granted) this.startRun(void 0, id);
      else {
        this.refreshShop();
        this.toast(t("trial.notFinished"));
      }
    }
    trialAvailability() {
      return BIKES.filter((b) => this.trials.available(this.wallet, b.id)).map((b) => b.id).join(",");
    }
    refreshTrialAvailability() {
      if (this.trialAvailability() !== this.shopTrialState) this.refreshShop();
    }
    refreshShop() {
      this.shopTrialState = this.trialAvailability();
      this.menuCoins.string = t("menu.myCoins", { n: this.wallet.coins });
      if (!this.menuCoinIcon) {
        const n = makeNode("coinIcon", this.menuPanel);
        const pen = new Pen(n.addComponent(Graphics));
        pen.W = 0;
        pen.H = 0;
        pen.scale(0.9, 0.9);
        drawCoinArt(new PenArt(pen), 0, 0);
        this.menuCoinIcon = n;
      }
      const balanceWidth = this.labelWidth(this.menuCoins);
      this.menuCoinIcon.setPosition(this.menuCoins.node.position.x - balanceWidth / 2 - 14, this.menuCoins.node.position.y, 0);
      this.shopRow.destroyAllChildren();
      const w = this.wallet;
      const tabs = [["bike", t("tab.bike")], ["rider", t("tab.rider")], ["pet", t("tab.pet")]];
      tabs.forEach(([id, name], i) => {
        const on = this.shopTab === id;
        const tab = this.button(this.shopRow, name, this.W / 2 + (i - 1) * 150, 258, 140, 32, on ? "#ffe9a8" : "#2a3a2e", on ? "#4a2c00" : "#d8f3dc", () => {
          this.shopTab = id;
          this.tryT = 0;
          this.tryBike = null;
          this.tryOutfit = null;
          this.tryPet = null;
          this.refreshShop();
        });
        tab.node.parent.getComponent(UITransform).setContentSize(140, 46);
      });
      const bg = (on, owned, price) => on ? "#e8c384" : owned ? "#3b5b49" : w.coins >= price ? "#375545" : "#293c33";
      const status = (on, owned, price, onText) => owned ? on ? onText : t("shop.owned") : t("shop.price", { n: price });
      const notEnough = (price) => this.toast(t("shop.notEnough", { n: price - w.coins }));
      const cardW = Math.min(150, (this.W - 60) / 5 - 8);
      const colX = (i, n) => this.W / 2 + (i - (n - 1) / 2) * (cardW + 8);
      if (this.shopTab === "bike") {
        BIKES.forEach((b, i) => {
          const owned = w.ownedBikes.includes(b.id), on = w.equippedBike === b.id, x = colX(i, BIKES.length);
          const lab = this.button(this.shopRow, `${bikeName(b.id)}
${status(on, owned, b.price, t("shop.equipped"))}`, x, 365, cardW, 158, bg(on, owned, b.price), on ? "#3a2500" : "#ffffff", () => {
            const equip = () => {
              w.equippedBike = b.id;
              SaveData.save(w);
              this.refreshShop();
            };
            if (owned) {
              equip();
              return;
            }
            this.tryBike = b.id;
            this.tryT = 99;
            if (w.coins < b.price) {
              const shortage = t("shop.notEnoughTry", { n: b.price - w.coins });
              if (this.trials.available(w, b.id)) {
                this.confirmTitle.string = bikeName(b.id);
                this.confirmQ.string = t("shop.notEnough", { n: b.price - w.coins });
                this.confirmAfter.string = "";
                this.confirmButton.string = t("trial.watch");
                this.confirmYes = () => void this.watchTrial(b.id);
                this.confirmPanel.active = true;
              } else {
                this.tryT = 3;
                this.toast(shortage);
              }
              return;
            }
            this.askBuy(bikeName(b.id), b.price, () => {
              if (!buyBike(w, b.id)) {
                notEnough(b.price);
                return;
              }
              this.toast(t("shop.bought", { name: bikeName(b.id) }));
              this.confetti(x, 330);
              equip();
            });
          });
          lab.node.setPosition(0, -12, 0);
          if (!owned) {
            const available = this.trials.available(w, b.id);
            const text = this.pendingTrial === b.id ? "trial.adPlaying" : available ? "trial.watch" : "trial.used";
            const action = this.button(this.shopRow, t(text), x, 422, cardW - 10, 36, available ? "#476c53" : "#344a3a", available ? "#fff1ce" : "#b8c4b4", () => void this.watchTrial(b.id));
            action.fontSize = 14;
            if (!available) this.disabledButtons.add(action.node.parent);
          }
          const [, top, width] = ART_PARTS["bike-" + b.id].vb;
          this.thumb(this.shopRow, x, 353, Math.min((cardW - 12) / width, 63 / -top), (pp, art) => {
            if (!rigBike(pp, { id: b.id, wheelA: 0.4, bob: 0, compress: 0 })) drawBike(art, { color: b.color, id: b.id, wheelA: 0.4, bob: 0 });
          });
        });
        this.label(this.shopRow, t("tabNote.bike"), 12, this.W / 2, 466, "#bfe6c8");
      } else if (this.shopTab === "rider") {
        const outfits = [{ id: null, price: 0 }, ...COSMETICS.filter((c) => c.target === "rider")];
        outfits.forEach((c, i) => {
          var _a3;
          const owned = c.id === null || w.ownedCosmetics.includes(c.id);
          const on = ((_a3 = w.equippedCosmetics["rider"]) != null ? _a3 : null) === c.id, x = colX(i, outfits.length);
          const lab = this.button(this.shopRow, `${cosmeticName(c.id)}
${status(on, owned, c.price, t("shop.wearing"))}`, x, 345, cardW, 118, bg(on, owned, c.price), on ? "#3a2500" : "#ffffff", () => {
            const done = () => {
              SaveData.save(w);
              this.refreshShop();
            };
            if (c.id === null || owned && on) {
              delete w.equippedCosmetics["rider"];
              done();
              return;
            }
            const id = c.id;
            if (owned) {
              w.equippedCosmetics["rider"] = id;
              done();
              return;
            }
            this.tryOutfit = id;
            this.tryT = 99;
            if (w.coins < c.price) {
              this.tryT = 3;
              this.toast(t("shop.notEnoughTry", { n: c.price - w.coins }));
              return;
            }
            this.askBuy(cosmeticName(id), c.price, () => {
              if (!buyCosmetic(w, id, c.price)) {
                notEnough(c.price);
                return;
              }
              this.toast(t("shop.bought", { name: cosmeticName(id) }));
              this.confetti(x, 330);
              w.equippedCosmetics["rider"] = id;
              done();
            });
          });
          lab.node.setPosition(0, -32, 0);
          this.thumb(this.shopRow, x + 3, 351, 1.02, (pp, art) => {
            const pose = { outfit: c.id, t: 0.3, lean: 0.35, tuck: 0, absorb: 0, flail: 0, mode: "bike" };
            if (!rigRider(pp, -10, -24, pose)) drawRider(art, -10, -24, pose);
          });
        });
        this.label(this.shopRow, t("tabNote.rider"), 12, this.W / 2, 420, "#bfe6c8");
      } else {
        const pets = COSMETICS.filter((c) => c.target !== "rider");
        const per = 5, ch = 96;
        pets.forEach((c, i) => {
          const owned = w.ownedCosmetics.includes(c.id), on = w.equippedCosmetics[c.target] === c.id;
          const x = colX(i % per, per), y = 338 + Math.floor(i / per) * (ch + 8);
          const lab = this.button(this.shopRow, `${cosmeticName(c.id)}
${status(on, owned, c.price, t("shop.wearingPet"))}`, x, y, cardW, ch, bg(on, owned, c.price), on ? "#3a2500" : "#ffffff", () => {
            this.petPreview = c.target;
            const done = () => {
              SaveData.save(w);
              this.refreshShop();
            };
            if (owned) {
              if (on) delete w.equippedCosmetics[c.target];
              else w.equippedCosmetics[c.target] = c.id;
              done();
              return;
            }
            this.tryPet = c.id;
            this.tryT = 99;
            if (w.coins < c.price) {
              this.tryT = 3;
              this.toast(t("shop.notEnoughTry", { n: c.price - w.coins }));
              return;
            }
            const full = cosmeticFullName(c.id, c.target);
            this.askBuy(full, c.price, () => {
              if (!buyCosmetic(w, c.id, c.price)) {
                notEnough(c.price);
                return;
              }
              this.toast(t("shop.bought", { name: full }));
              this.confetti(x, y);
              w.equippedCosmetics[c.target] = c.id;
              done();
            });
          });
          lab.fontSize = 13;
          lab.lineHeight = 17;
          lab.node.setPosition(0, -28, 0);
          this.thumb(this.shopRow, x, y + 6, 1, (pp, art) => {
            if (c.target === "cat") {
              pp.scale(1.25, 1.25);
              if (!rigCat(pp, 1, "sit", c.id)) drawCat(art, 1, "sit", c.id);
            } else if (c.target === "dog") {
              pp.scale(1.12, 1.12);
              if (!rigDog(pp, 1, "sit", c.id)) drawDog(art, 1, "sit", c.id);
            } else if (c.target === "eagle") {
              pp.translate(5, -3);
              pp.scale(0.9, 0.9);
              if (!rigEagle(pp, 1.2, c.id)) drawEagle(art, 1, 1.2, c.id);
            } else {
              pp.scale(0.62, 0.62);
              if (!rigElephant(pp, 1, 0.3, c.id)) drawElephant(art, 1, 0.3, c.id);
            }
          });
        });
      }
      this.drawMenuPreview(0);
    }
    /** The garage has its own clipped view onto the valley. Terrain graphics
     * sit over the panorama, with the actor sprites in front of both. */
    drawMenuPreview(time) {
      var _a3, _b, _c, _d;
      if (!this.previewNode) {
        const width = Math.min(306, this.W * 0.247);
        this.previewNode = makeNode("GarageOverlook", this.menuPanel);
        this.previewNode.setPosition(-this.W * 0.062, this.H / 2 - 56, 0);
        this.previewNode.setScale(width / 260, width / 260, 1);
        const clip = makeNode("GarageWindow", this.previewNode, 260, 150);
        const mask = clip.addComponent(Mask);
        mask.type = Mask.Type.GRAPHICS_STENCIL;
        const frame2 = new Pen(clip.getComponent(Graphics));
        frame2.W = frame2.H = 0;
        frame2.fill = "#ffffff";
        frame2.roundRect(0, 0, 260, 150, 4);
        frame2.doFill();
        const vista = makeNode("Valley", clip), actors = makeNode("Track", clip);
        this.previewBackdropPen = new Pen(vista.addComponent(Graphics));
        this.previewPen = new Pen(actors.addComponent(Graphics));
        this.previewBackdropPen.W = this.previewBackdropPen.H = 0;
        this.previewPen.W = this.previewPen.H = 0;
        this.previewBackdropSprites = new SpritePainter(this.previewBackdropPen, vista);
        this.previewSprites = new SpritePainter(this.previewPen, actors);
      }
      const bg = this.previewBackdropSprites, pp = this.previewSprites;
      if (this.artFrames.length && !pp.has("bike-starter")) {
        pp.setFrames(this.artFrames);
        bg.setFrames(this.artFrames);
      }
      this.previewBackdropPen.clear();
      this.previewPen.clear();
      bg.begin();
      garageValley(bg, time);
      bg.end();
      pp.begin();
      garageTrack(pp.vec, time, this.shopTab !== "pet");
      garageSurface(pp, time, this.shopTab !== "pet");
      const trying = this.tryT > 0, w = this.wallet;
      if (this.shopTab === "pet") {
        const trial = trying && this.tryPet ? COSMETICS.find((c) => c.id === this.tryPet) : void 0;
        const pet = (trial == null ? void 0 : trial.target) && trial.target !== "rider" ? trial.target : this.petPreview;
        garageAnimal(pp, time, pet, (_b = (_a3 = trial == null ? void 0 : trial.id) != null ? _a3 : w.equippedCosmetics[pet]) != null ? _b : null);
      } else {
        const id = trying && this.shopTab === "bike" && this.tryBike ? this.tryBike : w.equippedBike;
        const bike = (_c = BIKES.find((b) => b.id === id)) != null ? _c : BIKES[0];
        const outfit = trying && this.shopTab === "rider" && this.tryOutfit ? this.tryOutfit : (_d = w.equippedCosmetics.rider) != null ? _d : null;
        garageMotor(pp, time, bike, outfit, this.shopTab === "rider");
      }
      pp.end();
    }
    /** 车库缩略图: 用跟游戏里同一套零件拼装画法, 画在 (x, y)(屏幕坐标, 角色脚下)。 */
    thumb(parent, x, y, scale, draw) {
      const n = makeNode("thumb", parent);
      n.setPosition(x - this.W / 2, this.H / 2 - y, 0);
      const pen = new Pen(n.addComponent(Graphics));
      pen.W = 0;
      pen.H = 0;
      pen.scale(scale, scale);
      const pp = new SpritePainter(pen, n);
      pp.setFrames(this.artFrames);
      pp.begin();
      draw(pp, new PenArt(pen));
      pp.end();
      return n;
    }
    drawArrivalPostcard() {
      var _a3;
      (_a3 = this.overArt) == null ? void 0 : _a3.destroy();
      const clip = this.overArt = makeNode("RidePostcard", this.overPanel, 122, 84);
      clip.setPosition(-170, this.H / 2 - 108, 0);
      clip.setRotationFromEuler(0, 0, 4);
      clip.addComponent(Mask).type = Mask.Type.GRAPHICS_STENCIL;
      const frame2 = new Pen(clip.getComponent(Graphics));
      frame2.W = frame2.H = 0;
      frame2.fill = "#ffffff";
      frame2.roundRect(-61, -42, 122, 84, 5);
      frame2.doFill();
      const bg = makeNode("Valley", clip, 252, 84);
      const landscape = this.artFrames.find((frame3) => frame3.name === "vista-" + ZONES[this.sim.zoneIndex].id);
      if (landscape) {
        const image = bg.addComponent(Sprite);
        image.sizeMode = Sprite.SizeMode.CUSTOM;
        image.spriteFrame = landscape;
        bg.getComponent(UITransform).setContentSize(252, 84);
      }
      const base = makeNode("Rider", clip);
      const pen = new Pen(base.addComponent(Graphics));
      pen.W = 0;
      pen.H = 0;
      pen.fill = "#977454";
      pen.beginPath();
      pen.moveTo(-65, 22);
      pen.lineTo(65, 36);
      pen.lineTo(65, 49);
      pen.lineTo(-65, 49);
      pen.closePath();
      pen.doFill();
      pen.translate(-8, 28);
      pen.rotate(0.1);
      const size = this.sim.ridingElephant || this.sim.flying ? 0.44 : 0.62;
      pen.scale(size, size);
      const actors = new SpritePainter(pen, base);
      actors.setFrames(this.artFrames);
      actors.begin();
      this.view.drawPostcardRider(actors, this.sim);
      actors.end();
    }
    buildOver() {
      const o = this.overPanel = this.panel("Over");
      const cx = this.W / 2;
      const cardNode = makeNode("card", o);
      this.overPen = new Pen(cardNode.addComponent(Graphics));
      this.overPen.W = this.W;
      this.overPen.H = this.H;
      this.overTitle = this.label(o, "", 18, cx, 68, "#efd19b");
      this.overBig = this.label(o, "", 53, cx + 15, 123, "#fff1d2");
      this.overText = this.label(o, "", 14, cx, 173, "#f3dfb8");
      this.overGoal = this.label(o, "", 13, cx, 202, "#f0d4a1");
      this.fitLabel(this.overBig, 222);
      for (const label of [this.overText, this.overGoal]) this.fitLabel(label, 470);
      this.reviveBtn = this.button(o, t("over.revive"), cx - 120, 312, 220, 50, "#f5bf65", "#302919", () => void this.watchReward("revive"));
      this.doubleBtn = this.button(o, t("over.double", { n: 0 }), cx + 120, 312, 220, 50, "#355448", "#fff0d0", () => void this.watchReward("double"));
      this.button(o, t("over.again"), cx - 120, 376, 220, 50, "#f5bf65", "#302919", () => this.startRun());
      this.resultGarage = this.button(o, t("over.garage"), cx + 120, 376, 220, 50, "#355448", "#fff0d0", () => {
        if (this.trialBike) this.shopTab = "bike";
        this.showMenu(true);
      });
      this.dailyResult = makeNode("RunTasks", o);
      this.seedButton = this.button(o, t("over.sameTrail", { seed: 0 }), cx, 444, 306, 40, "#254238", "#f3dfad", () => this.startRun(this.sim.seed));
    }
    /** 结算卡背景(每次结算重画: 进度条长度跟着钱包变)。 */
    drawOverCard(progress) {
      const p = this.overPen, cx = this.W / 2, w = 508;
      p.clear();
      p.fill = "rgba(10,23,18,.35)";
      p.roundRect(cx - w / 2 + 3, 44, w, 437, 14);
      p.doFill();
      p.fill = "#213d34";
      p.roundRect(cx - w / 2, 40, w, 437, 14);
      p.doFill();
      p.strokeStyle = "#9aab8a";
      p.lineWidth = 1.5;
      p.roundRect(cx - w / 2, 40, w, 437, 14);
      p.doStroke();
      p.line(cx - 215, 158, cx + 215, 158, "#526b58", 1);
      const bx = cx - 145, by = 220, bw = 290;
      p.fill = "#142e28";
      p.roundRect(bx, by, bw, 6, 3);
      p.doFill();
      if (progress > 0) {
        p.fill = "#dfb772";
        p.roundRect(bx, by, Math.max(6, bw * progress), 6, 3);
        p.doFill();
      }
    }
    /** 购买确认框: 点没买的东西先弹这个, 点“购买”才真的扣金币。 */
    buildConfirm() {
      const p = this.confirmPanel = this.panel("Confirm");
      const cx = this.W / 2, top = 150, w = 380, h = 230;
      const card = new Pen(makeNode("card", p).addComponent(Graphics));
      card.W = this.W;
      card.H = this.H;
      card.fill = "rgba(0,0,0,.25)";
      card.roundRect(cx - w / 2 + 4, top + 6, w, h, 12);
      card.doFill();
      card.fill = "#213d34";
      card.roundRect(cx - w / 2, top, w, h, 12);
      card.doFill();
      card.strokeStyle = "#9aab8a";
      card.lineWidth = 1.5;
      card.roundRect(cx - w / 2, top, w, h, 12);
      card.doStroke();
      this.confirmTitle = this.label(p, t("buy.title"), 22, cx, top + 34, "#fff1ce");
      this.fitLabel(this.confirmTitle, w - 32);
      this.confirmQ = this.label(p, "", 17, cx, top + 84, "#fff1ce");
      this.confirmAfter = this.label(p, "", 13, cx, top + 118, "#d6dfc9");
      this.fitLabel(this.confirmQ, w - 32);
      this.fitLabel(this.confirmAfter, w - 32);
      this.confirmButton = this.button(p, t("buy.ok"), cx - 84, top + 178, 150, 50, "#f5bf65", "#302919", () => {
        this.confirmPanel.active = false;
        const f = this.confirmYes;
        this.confirmYes = null;
        this.tryT = 0;
        if (f) f();
      });
      this.button(p, t("buy.cancel"), cx + 84, top + 178, 150, 50, "#355448", "#fff0d0", () => {
        this.confirmPanel.active = false;
        this.confirmYes = null;
        this.tryT = 1.5;
      });
    }
    askBuy(name, price, onYes) {
      this.confirmTitle.string = t("buy.title");
      this.confirmButton.string = t("buy.ok");
      this.confirmQ.string = t("buy.question", { price, name });
      this.confirmAfter.string = t("buy.after", { left: this.wallet.coins - price });
      this.confirmYes = onYes;
      this.confirmPanel.active = true;
    }
    buildPause() {
      const p = this.pausePanel = this.panel("Pause");
      const cx = this.W / 2;
      const card = new Pen(makeNode("card", p).addComponent(Graphics));
      card.W = this.W;
      card.H = this.H;
      card.fill = "rgba(0,0,0,.25)";
      card.roundRect(cx - 160 + 4, 118, 320, 236, 12);
      card.doFill();
      card.fill = "#213d34";
      card.roundRect(cx - 160, 112, 320, 236, 12);
      card.doFill();
      card.strokeStyle = "#9aab8a";
      card.lineWidth = 1.5;
      card.roundRect(cx - 160, 112, 320, 236, 12);
      card.doStroke();
      card.fill = "#17342c";
      card.roundRect(cx - 120, 180, 240, 28, 14);
      card.doFill();
      this.label(p, t("pause.title"), 28, cx, 148, "#fff1ce");
      this.pauseStats = this.label(p, "", 14, cx, 194, "#ead4a7");
      this.fitLabel(this.pauseStats, 224);
      this.button(p, t("pause.resume"), cx, 240, 200, 54, "#f5bf65", "#302919", () => this.setPaused(false));
      this.button(p, t("pause.quit"), cx, 306, 200, 44, "#355448", "#fff0d0", () => {
        this.pausePanel.active = false;
        this.sim.state = "dead";
        this.sim.dieCause = "chaser";
        this.voluntarilyEnded = true;
        this.showOver();
      });
    }
    // 给调试 / 测试用的只读口径
    get currentState() {
      return this.state;
    }
    get currentSim() {
      return this.sim;
    }
  };
  __decorateClass([
    property
  ], GameManager.prototype, "rewardedAdUnitId", 2);
  __decorateClass([
    property
  ], GameManager.prototype, "fixedSeed", 2);
  GameManager = __decorateClass([
    ccclass("GameManager")
  ], GameManager);

  // tests/cocos-preview/entry.ts
  var canvas = document.getElementById("c");
  var lastGeometry = "";
  function fitCanvas() {
    const box = canvas.getBoundingClientRect(), ratio = Math.min(2, window.devicePixelRatio || 1);
    const css = getComputedStyle(canvas);
    const inset = (side) => (parseFloat(css.getPropertyValue("--safe-" + side)) || 0) * ratio;
    const width = Math.max(1, Math.round(box.width * ratio)), height = Math.max(1, Math.round(box.height * ratio));
    const safe = { left: inset("left"), right: inset("right"), top: inset("top"), bottom: inset("bottom") };
    const geometry = [width, height, safe.left, safe.right, safe.top, safe.bottom].join(",");
    if (geometry === lastGeometry) return;
    lastGeometry = geometry;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    resizeScreen(width, height, safe);
  }
  fitCanvas();
  new ResizeObserver(fitCanvas).observe(canvas);
  window.addEventListener("resize", fitCanvas);
  var _a;
  (_a = window.screen.orientation) == null ? void 0 : _a.addEventListener("change", fitCanvas);
  var ctx = canvas.getContext("2d");
  var root = new Node("Canvas");
  var gm = root.addComponent(GameManager);
  var query = new URLSearchParams(location.search);
  var _a2;
  gm.languageOverride = (_a2 = query.get("lang")) != null ? _a2 : void 0;
  gm.selectedSeed = parseRouteSeed(query.get("seed"));
  gm.onLoad();
  document.documentElement.lang = getLang();
  document.title = t("game.title");
  canvas.setAttribute("aria-label", t("game.title"));
  canvas.textContent = t("game.title");
  document.getElementById("instructions").textContent = t(matchMedia("(pointer: coarse)").matches ? "menu.controls" : "menu.keys");
  function frame(dt) {
    gm.update(dt);
    renderTree(root, ctx);
  }
  var last = 0;
  function loop(t2) {
    const dt = Math.min(0.1, (t2 - last) / 1e3 || 0.016);
    last = t2;
    frame(dt);
    requestAnimationFrame(loop);
  }
  var pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * canvas.width, (e.clientY - r.top) / r.height * canvas.height];
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button === 0) touch("down", ...pos(e), root, e.pointerId);
  });
  window.addEventListener("pointerup", (e) => touch("up", ...pos(e), root, e.pointerId));
  window.addEventListener("pointercancel", (e) => touch("cancel", ...pos(e), root, e.pointerId));
  var controls = {
    Space: 32 /* SPACE */,
    ArrowUp: 38 /* ARROW_UP */,
    KeyP: 80 /* KEY_P */,
    Escape: 27 /* ESCAPE */
  };
  for (const type of ["keydown", "keyup"]) {
    document.addEventListener(type, (e) => {
      const code = controls[e.code];
      if (code === void 0 || e.repeat) return;
      e.preventDefault();
      key(type === "keydown" ? "down" : "up", code);
    });
  }
  document.addEventListener("visibilitychange", () => game.emit(document.hidden ? "hide" : "show"));
  requestAnimationFrame(loop);
  window.CC = { gm, root, frame, touch: (k, x, y, id = 0) => touch(k, x, y, root, id), key };
})();
