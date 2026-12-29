/** Counts tries for a while. Kept in memory, so a restart clears it. */
export class Throttle {
  #tries = new Map<string, { count: number; until: number }>()
  #limit: number
  #milliseconds: number
  constructor(limit: number, milliseconds: number) {
    this.#limit = limit
    this.#milliseconds = milliseconds
  }

  #current(key: string) {
    const found = this.#tries.get(key)
    return found && found.until > Date.now() ? found : undefined
  }
  full(key: string): boolean {
    return (this.#current(key)?.count ?? 0) >= this.#limit
  }
  count(key: string): void {
    const now = Date.now()
    if (this.#tries.size > 10_000) for (const [k, v] of this.#tries) if (v.until <= now) this.#tries.delete(k)
    const found = this.#current(key)
    if (found) found.count++
    else this.#tries.set(key, { count: 1, until: now + this.#milliseconds })
  }
  takeBack(key: string): void {
    const found = this.#current(key)
    if (found) found.count--
  }
  clear(key: string): void {
    this.#tries.delete(key)
  }
}
