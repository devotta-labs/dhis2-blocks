const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const ALPHABET = `${LETTERS}0123456789`

/**
 * A deterministic DHIS2 uid for a kind and a code: 11 characters, a letter first. It uses no Node API, so the app
 * names the same ids in the browser as the seed writes to the server.
 */
export const uid = (kind: string, code: string): string => {
    // FNV-1a seeds a small xorshift generator.
    let state = 2_166_136_261
    for (const char of `${kind}:${code}`) {
        state ^= char.codePointAt(0) ?? 0
        state = Math.imul(state, 16_777_619) >>> 0
    }
    const next = (): number => {
        state ^= state << 13
        state >>>= 0
        state ^= state >>> 17
        state ^= state << 5
        state >>>= 0
        return state
    }
    let made = LETTERS[next() % LETTERS.length]
    for (let index = 1; index < 11; index += 1) {
        made += ALPHABET[next() % ALPHABET.length]
    }
    return made
}

export interface Ref {
    id: string
}

export const ref = (kind: string, code: string): Ref => ({
    id: uid(kind, code),
})
