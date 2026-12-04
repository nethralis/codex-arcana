import type { RandomSource } from "./types";

const UINT32_RANGE = 0x1_0000_0000;

function getCrypto(): Crypto {
  if (typeof globalThis.crypto?.getRandomValues !== "function") {
    throw new Error("Secure random number generator is not available in this environment.");
  }
  return globalThis.crypto;
}

/**
 * Cryptographically secure, unbiased die roll using rejection sampling.
 * Works in browsers, Node 20+ and edge runtimes.
 */
export const secureRandom: RandomSource = (sides) => {
  if (!Number.isInteger(sides) || sides < 1) {
    throw new RangeError(`Invalid die size: ${sides}`);
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % sides);
  const buffer = new Uint32Array(1);
  const crypto = getCrypto();
  // Rejection sampling removes modulo bias.
  for (;;) {
    crypto.getRandomValues(buffer);
    const value = buffer[0]!;
    if (value < limit) return (value % sides) + 1;
  }
};

/**
 * Deterministic PRNG (mulberry32) for tests, replays and simulations.
 * Never use for live play.
 */
export function seededRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  return (sides) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const float = ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
    return Math.floor(float * sides) + 1;
  };
}

/** Plays back a fixed sequence of results. Useful for unit tests. */
export function sequenceRandom(values: number[]): RandomSource {
  let index = 0;
  return (sides) => {
    if (index >= values.length) throw new Error("sequenceRandom exhausted");
    const value = values[index++]!;
    if (value < 1 || value > sides) {
      throw new RangeError(`Sequence value ${value} is out of range for d${sides}`);
    }
    return value;
  };
}
