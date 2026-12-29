export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Downloads a file, trying a few times. `name` is what errors say, so a key in the address never reaches the log. */
export async function download(url: string, name = url, tries = 4): Promise<Buffer> {
  for (let n = 1; ; n++) {
    let problem: string
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) })
      if (res.ok) return Buffer.from(await res.arrayBuffer())
      problem = 'answered ' + res.status
      if (res.status === 401 || res.status === 403) n = tries
    } catch (e) {
      problem = e instanceof Error && e.name === 'TimeoutError' ? 'took too long' : 'could not be reached'
    }
    if (n >= tries) throw new Error(`${name} ${problem}`)
    await sleep(2000 * 2 ** n)
  }
}

export const json = async (url: string, name?: string, tries?: number) => JSON.parse((await download(url, name, tries)).toString('utf8'))
