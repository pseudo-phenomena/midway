// Builds the four picture sheets and the recipe picture in public/art from Valve's own image server.
// Run it with `npm run art` when art.json changes. The site only uses the results.
// Paths starting with extra/ are event pictures Valve's server does not have.
import { mkdir, readFile } from 'node:fs/promises'
import sharp from 'sharp'

const HOST = 'https://cdn.cloudflare.steamstatic.com/apps/dota2/'
const here = new URL('./', import.meta.url)
const out = new URL('../public/art/', here)
const art = JSON.parse(await readFile(new URL('art.json', here), 'utf8'))
await mkdir(out, { recursive: true })

async function load(path) {
  if (path.startsWith('extra/')) return readFile(new URL('art-extra/' + path.slice(6), here))
  for (let tries = 0; ; tries++) {
    try {
      const res = await fetch(HOST + path, { signal: AbortSignal.timeout(20_000) })
      if (!res.ok) throw new Error(`${res.status} for ${path}`)
      return Buffer.from(await res.arrayBuffer())
    } catch (e) {
      if (tries === 2) throw e
    }
  }
}

async function pool(list, size, fn) {
  const results = []
  let next = 0
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < list.length) { const i = next++; results[i] = await fn(list[i], i) }
  }))
  return results
}

async function sheet(name, cols, rows, w, h, tiles, options) {
  const composite = (await pool(tiles, 12, async (make, i) => make && ({ input: await make(), left: (i % cols) * w, top: Math.floor(i / cols) * h }))).filter(Boolean)
  const file = new URL(name + '.webp', out).pathname
  const info = await sharp({ create: { width: cols * w, height: rows * h, channels: 4, background: '#0000' } }).composite(composite).webp(options).toFile(file)
  console.log(name, composite.length, 'pictures', Math.round(info.size / 1024) + ' KB')
}

const fit = (path, w, h) => async () => sharp(await load(path)).resize(w, h, { fit: 'fill' }).png().toBuffer()
const valve = p => p.startsWith('extra/') ? p : 'images/dota_react/' + p

// Each hero is placed by eye in a 320 by 280 frame, so no face or weapon is cut off by accident.
const cutout = ({ id, scale, x, y }) => async () => {
  const W = 320, H = 280
  const img = sharp(await load(`videos/dota_react/heroes/renders/${id}.png`))
  const meta = await img.metadata()
  const w = Math.round(meta.width * scale), h = Math.round(meta.height * scale)
  const left = Math.max(0, -x), top = Math.max(0, -y), atX = Math.max(0, x), atY = Math.max(0, y)
  const width = Math.min(w - left, W - atX), height = Math.min(h - top, H - atY)
  const part = await sharp(await img.resize(w, h).png().toBuffer()).extract({ left, top, width, height }).toBuffer()
  return sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).composite([{ input: part, left: atX, top: atY }]).png().toBuffer()
}

await Promise.all([
  sheet('portraits', 8, 4, 256, 144, art.portraits.map(id => fit(valve(`heroes/${id}.png`), 256, 144)), { quality: 84 }),
  sheet('items', 20, 10, 88, 64, art.items.map(p => p && fit(valve(p), 88, 64)), { quality: 88 }),
  // on its own, because the item sheet is full
  sheet('recipe', 1, 1, 88, 64, [fit(valve('items/recipe.png'), 88, 64)], { quality: 88 }),
  sheet('icons', 20, 19, 96, 96, art.icons.map(p => p && fit(valve(p), 96, 96)), { quality: 84 }),
  sheet('cutouts', 8, 4, 320, 280, art.cutouts.map(cutout), { quality: 86, alphaQuality: 90 })
])
