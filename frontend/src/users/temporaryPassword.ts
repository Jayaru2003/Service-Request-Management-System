// 32 characters, so every random byte maps to one evenly. Leaves out l and o, which look like 1 and 0.
const CHARACTERS = 'abcdefghijkmnpqrstuvwxyz23456789'

/** A random password that is easy to read out or copy. */
export function createTemporaryPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, (byte) => CHARACTERS[byte % CHARACTERS.length]).join('')
}
