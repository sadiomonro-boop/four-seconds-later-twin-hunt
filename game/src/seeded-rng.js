// seeded-rng.js — deterministic randomness for reproducible hunts.
// One seed string always grows the same scene, the same planted
// differences and the same demo frame, so a hunt can be replayed,
// shared ("try seed 20261215") and screenshot-tested exactly.

// Hash any seed text into a 32-bit integer (FNV-1a style mixing).
export function hashSeedText(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

// A small fast generator: same seed, same stream, every browser.
export function makeRng(seedText) {
  let state = hashSeedText(seedText) || 2654435769;
  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    float: nextFloat,
    range(lo, hi) { return lo + nextFloat() * (hi - lo); },
    int(lo, hi) { return lo + Math.floor(nextFloat() * (hi - lo + 1)); },
    pick(list) { return list[Math.floor(nextFloat() * list.length)]; },
    chance(p) { return nextFloat() < p; },
    // Fork an independent stream for one subsystem (deco, diffs, …)
    // without disturbing the parent sequence.
    fork(label) { return makeRng(`${state}:${label}`); },
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(nextFloat() * (i + 1));
        const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
      }
      return out;
    },
  };
}

// Daily seed: everyone who opens the game today hunts the same twins.
export function dailySeedText(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

// A fresh random seed for the "New seed" button (not used in demos).
export function randomSeedText() {
  return String(Math.floor(10000000 + Math.random() * 89999999));
}
