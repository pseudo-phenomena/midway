export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

/** The server asked for fewer requests. `wait` is how long it said to hold off, in ms, or 0 if it did not say. */
export class TooFast extends Error {
  wait: number
  constructor(message: string, wait: number) { super(message); this.wait = wait }
}

/** Downloads a file, trying a few times. `name` is what errors say, so a key in the address never reaches the log. */
export async function download(url: string, name = url, tries = 4, headers?: Record<string, string>): Promise<Buffer> {
  for (let n = 1; ; n++) {
    let problem: string, wait = -1
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) })
      if (res.ok) return Buffer.from(await res.arrayBuffer())
      problem = 'answered ' + res.status
      if (res.status === 429) wait = (Number(res.headers?.get('retry-after')) || 0) * 1000
      if (res.status === 401 || res.status === 403) n = tries
    } catch (e) {
      problem = e instanceof Error && e.name === 'TimeoutError' ? 'took too long' : 'could not be reached'
    }
    if (n >= tries) throw wait < 0 ? new Error(`${name} ${problem}`) : new TooFast(`${name} ${problem}`, wait)
    await sleep(Math.max(2000 * 2 ** n, Math.min(wait, 60_000)))
  }
}

export const json = async (url: string, name?: string, tries?: number, headers?: Record<string, string>) => JSON.parse((await download(url, name, tries, headers)).toString('utf8'))
