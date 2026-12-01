import { createHash } from 'node:crypto'

export interface Random {
    /** Uniform in [0, 1). */
    next(): number
    /** Integer in [min, max], both inclusive. */
    int(min: number, max: number): number
    chance(p: number): boolean
    pick<T>(xs: readonly T[]): T
    normal(mean: number, sd: number): number
    /** A child stream seeded from this stream's seed and the label, whatever this stream has drawn. */
    fork(label: string): Random
}

/** mulberry32: small, fast and deterministic. Never Math.random in the seed. */
export const createRandom = (seed: number): Random => {
    let state = seed >>> 0
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0
        let t = state
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const int = (min: number, max: number) =>
        min + Math.floor(next() * (max - min + 1))
    return {
        next,
        int,
        chance: (p) => next() < p,
        pick: (xs) => xs[int(0, xs.length - 1)],
        // Box-Muller; 1 - next() keeps the log argument above 0.
        normal: (mean, sd) =>
            mean +
            sd *
                Math.sqrt(-2 * Math.log(1 - next())) *
                Math.cos(2 * Math.PI * next()),
        fork: (label) =>
            createRandom(
                createHash('sha256')
                    .update(`${seed}:${label}`)
                    .digest()
                    .readUInt32LE(0)
            ),
    }
}
