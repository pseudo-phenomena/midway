import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { DATA, itemAt } from './data.ts'

/** [heading or '', text] */
type Part = [string, string]
interface Info {
  /** [stat lines, what it does] */
  items: Record<string, [string[], Part[]]>
  souvenirs: Record<string, Part[]>
  /** "name|ability|kind" to [[what changes, by how much at each rarity, unit], what it does if it fits any item] */
  augments: Record<string, [[string, string, string][], string]>
  events: Record<string, string>
}
/** Loads on its own, so the pages do not wait for it. */
const loadInfo = () => import('./data/info.json').then(m => m.default as unknown as Info)

const RARITY = [['Common', '#4ADE80'], ['Uncommon', '#60A5FA'], ['Rare', '#E05CF0'], ['Legendary', '#FBBF24']]

/** "0.5 / 1 / 1.5 / 2" in the colors of the rarities. Shorter lists start at a higher rarity. */
function Tiers({ text }: { text: string }) {
  const all = text.split(' / ')
  if (all.length < 2 || all.length > 4) return <b>{text}</b>
  return all.map((t, i) => <span key={i}>{i > 0 && ' / '}<b style={{ color: RARITY[4 - all.length + i][1] }}>{t}</b></span>)
}

/** Numbers stand out, the way the game does it. */
const Numbers = ({ text, tiers }: { text: string; tiers?: boolean }) => text.split(/((?<![\w.])[+-]?\d+(?:\.\d+)?(?: ?\/ ?\d+(?:\.\d+)?)*(?:%|x\b|s\b)?)/).map((t, i) => i % 2 ? tiers ? <Tiers key={i} text={t} /> : <b key={i}>{t}</b> : t)

/** Long paragraphs break between sentences, so no block runs past about three lines. */
export function blocks(text: string): string[] {
  return text.split('\n').flatMap(line => {
    const out: string[] = []
    for (const s of line.split(/(?<=[.!?]) (?=[A-Z])/)) {
      const last = out.length - 1
      if (last >= 0 && out[last].length + s.length < 130) out[last] += ' ' + s; else out.push(s)
    }
    return out
  }).filter(Boolean)
}

const Row = ({ label, by }: { label: string; by: string }) => <span className="tl"><span>{label}</span><b>{by}</b></span>

/** "Radius: 1200" becomes a row, the rest becomes paragraphs. */
const Text = ({ text, tiers }: { text: string; tiers?: boolean }) => blocks(text).map((t, i) => {
  const row = t.match(/^([A-Z][^:.]{1,30}): ([+-]?\d[^.]{0,22}|[A-Z][\w ]{2,20})$/)
  return row ? <Row key={i} label={row[1]} by={row[2]} /> : <p key={i}><Numbers text={t} tiers={tiers} /></p>
})

const Parts = ({ parts = [], line, tiers }: { parts?: Part[]; line?: boolean; tiers?: boolean }) => parts.map(([head, text], i) => {
  const [, kind, name] = head.match(/^(\w+): (.+)$/) ?? [null, '', head.replace(/:$/, '')]
  return (
    <div key={i} className={line || i || head ? 'ts cut' : 'ts'}>
      {head && <span className="th"><b>{name}</b>{kind && <span>{kind}</span>}</span>}
      <Text text={text} tiers={tiers} />
    </div>
  )
})

function PlainInfo({ title, parts = [] }: { title: string; parts?: Part[] }) {
  return (
    <>
      <span className="tt">{title}</span>
      <Parts parts={parts} />
    </>
  )
}

function AugmentInfo({ title, lines, text }: { title: string; lines: { label: string; by: string }[]; text: string }) {
  // augments for souvenirs start at Rare
  const most = Math.max(0, ...[...lines.map(l => l.by), text.match(/\d[\d.]*(?: \/ [\d.]+)+/)?.[0] ?? ''].map(t => t.split(' / ').length))
  return (
    <>
      <span className="tt">{title}</span>
      {lines.length > 0 && <div className="ts" style={{ gap: '3px' }}>{lines.map((l, i) => <span key={i} className="tl"><span>{l.label}</span><span style={{ whiteSpace: 'nowrap' }}><Tiers text={l.by} /></span></span>)}</div>}
      {text && <Parts parts={[['', text]]} tiers />}
      {most > 1 && <span className="tr">{RARITY.slice(4 - most).map(([name, color]) => <span key={name} style={{ color }}>{name}</span>)}</span>}
    </>
  )
}

function ItemInfo({ info, id }: { info: Info; id: string }) {
  const [stats, parts] = info.items[id] ?? [[], []]
  return (
    <>
      <span className="tt">{DATA.items[id][0]}</span>
      {stats.length > 0 && <div className="ts" style={{ gap: '2px' }}>{stats.map(t => <span key={t}><Numbers text={t} /></span>)}</div>}
      <Parts parts={parts} line={stats.length > 0} />
    </>
  )
}

/** The items something is built from. */
export function BuildUp({ id }: { id: string }) {
  const parts = DATA.items[id][3].filter(p => typeof p === 'string')
  return (
    <>
      <span className="tt">{DATA.items[id][0]}</span>
      <span>Built from</span>
      {parts.map((p, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, color: '#FFFFFF' }}>
          <span className="si" style={{ flex: 'none', width: '46px', height: '34px', borderRadius: '2px', backgroundPosition: itemAt(p) }} />{DATA.items[p][0]}
        </span>
      ))}
    </>
  )
}

const EDGE = 8

/**
 * One floating card for everything on the page with a data-tip. It opens on hover, on keyboard focus,
 * and on a tap unless the thing is a button, where a tap already does something.
 */
export function HoverCard({ render }: { render: (tip: string) => ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let timer = 0
    const find = (t: EventTarget | null) => t instanceof Element ? t.closest<HTMLElement>('[data-tip]') : null
    const show = (next: HTMLElement | null, wait = 0) => { clearTimeout(timer); if (wait) timer = window.setTimeout(setEl, wait, next); else setEl(next) }
    const over = (e: PointerEvent) => { if (e.pointerType !== 'touch') { const t = find(e.target); show(t, t ? 120 : 0) } }
    const blur = () => show(null)
    // lifting a finger also counts as leaving
    const leave = (e: PointerEvent) => { if (e.pointerType !== 'touch') show(null) }
    const focus = (e: FocusEvent) => { const t = find(e.target); if (t?.matches(':focus-visible')) show(t) }
    const tap = (e: PointerEvent) => { if (e.pointerType === 'touch') { const t = find(e.target); clearTimeout(timer); setEl(q => t === q || t?.matches('button') ? null : t) } }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') show(null) }
    document.addEventListener('pointerover', over)
    document.documentElement.addEventListener('pointerleave', leave)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', blur)
    document.addEventListener('click', tap)
    document.addEventListener('keydown', key)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerover', over)
      document.documentElement.removeEventListener('pointerleave', leave)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', blur)
      document.removeEventListener('click', tap)
      document.removeEventListener('keydown', key)
    }
  }, [])

  const tip = el?.dataset.tip, body = tip ? render(tip) : null
  // below the thing, above it, or beside it: wherever it fits first
  useLayoutEffect(() => {
    const c = card.current
    if (!c || !el) return
    const place = () => {
      const r = el.getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight, right = document.documentElement.clientWidth - w - EDGE, bottom = innerHeight - h - EDGE
      let x = r.left, y = r.bottom + EDGE
      if (y > bottom) y = r.top - EDGE - h
      if (y < EDGE) {
        // too tall for either: beside it, if there is room
        y = Math.min(r.top, bottom)
        if (r.right + EDGE <= right) x = r.right + EDGE; else if (r.left - EDGE - w >= EDGE) x = r.left - EDGE - w
      }
      c.style.left = Math.max(EDGE, Math.min(x, right)) + 'px'
      c.style.top = Math.max(EDGE, y) + 'px'
    }
    place()
    el.setAttribute('aria-describedby', 'tip')
    addEventListener('scroll', place, { passive: true })
    addEventListener('resize', place)
    return () => { el.removeAttribute('aria-describedby'); removeEventListener('scroll', place); removeEventListener('resize', place) }
  }, [el, body])

  return body && <div ref={card} id="tip" role="tooltip" className="tip">{body}</div>
}

/** What a thing does, for its hover card. */
function about(info: Info | null, tip: string) {
  if (!info) return null
  const id = tip.slice(2)
  switch (tip[0]) {
    case 'i': return <ItemInfo info={info} id={id} />
    case 's': return <PlainInfo title={DATA.souvenirs[id][0]} parts={info.souvenirs[id]} />
    case 'a': {
      // several can share a card when they change the same ability. The ability itself is not explained here
      const all = id.split('\n').map(k => ({ name: k.split('|')[0], lines: info.augments[k]?.[0] ?? [], text: info.augments[k]?.[1] ?? '' }))
      return <AugmentInfo title={all.map(a => a.name).join(', ')} lines={all.flatMap(a => a.lines.map(([label, by, unit]) => ({ label, by: by + unit })))} text={all[0].text} />
    }
    default: return <PlainInfo title="Pick one" parts={id.split('|').map(k => [k, info.events[k] ?? ''])} />
  }
}

/** The hover card for pages whose tips say what kind of thing they are: i: item, s: souvenir, a: augment, e: event pick. */
export function InfoCard() {
  const [info, setInfo] = useState<Info | null>(null)
  useEffect(() => { loadInfo().then(setInfo, () => { /* the page works without it */ }) }, [])
  return <HoverCard render={tip => about(info, tip)} />
}
