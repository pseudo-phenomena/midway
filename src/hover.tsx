import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { DATA, itemAt } from './data.ts'

/** [heading or '', text] */
type Part = [string, string]
interface Info {
  /** [stat lines, what it does] */
  items: Record<string, [string[], Part[]]>
  souvenirs: Record<string, Part[]>
  /** "name|ability|kind" to [[what changes, by how much at each rarity, unit], ability id] */
  augments: Record<string, [[string, string, string][], string]>
  abilities: Record<string, Part[]>
  events: Record<string, string>
}
/** Loads on its own, so the pages do not wait for it. */
const loadInfo = () => import('./data/info.json').then(m => m.default as unknown as Info)

const Parts = ({ parts = [] }: { parts?: Part[] }) => parts.map(([head, text], i) => <p key={i}>{head && <b>{head}{text && '\n'}</b>}{text}</p>)

function PlainInfo({ title, sub, lines = [], parts }: { title: string; sub?: string; lines?: { label: string; by: string }[]; parts?: Part[] }) {
  return (
    <>
      <span className="tt">{title}</span>
      {lines.length > 0 && (
        <div>
          {lines.map((l, i) => <span key={i} className="tl"><span>{l.label}</span><b>{l.by}</b></span>)}
          {lines.some(l => l.by.includes('/')) && <span style={{ fontSize: '14px', color: '#A6B0B8' }}>Goes up with rarity</span>}
        </div>
      )}
      {sub && <b>{sub}</b>}
      <Parts parts={parts} />
    </>
  )
}

function ItemInfo({ info, id }: { info: Info; id: string }) {
  const [stats, parts] = info.items[id] ?? [[], []]
  return (
    <>
      <span className="tt">{DATA.items[id][0]}</span>
      {stats.length > 0 && <p>{stats.join('\n')}</p>}
      <Parts parts={parts} />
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
      // several can share a card when they change the same ability
      const all = id.split('\n').map(k => ({ name: k.split('|')[0], ability: k.split('|')[1], lines: info.augments[k]?.[0] ?? [], target: info.augments[k]?.[1] ?? '' }))
      return <PlainInfo title={all.map(a => a.name).join(', ')} sub={all[0].lines.length ? all[0].ability : ''} lines={all.flatMap(a => a.lines.map(([label, by, unit]) => ({ label, by: by + unit })))} parts={info.abilities[all[0].target]} />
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
