import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { DATA, gold, HEROES, iconAt, itemAt } from './data.ts'

/** [heading or '', text]. What the event changed is in { }. */
type Part = [string, string]
interface Info {
  /** [stat lines, what it does, how it is used, cooldown, mana] */
  items: Record<string, [string[], Part[], string, string, string]>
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
  // a change that is a sentence of its own gets its own paragraph
  return text.replace(/([.!?]) (\{[A-Z])/g, '$1\n$2').replace(/([.!?]\}) /g, '$1\n').split('\n').flatMap(line => {
    if (line.startsWith('{')) return [line]
    const out: string[] = []
    for (const s of line.split(/(?<=[.!?]) (?=[A-Z])/)) {
      const last = out.length - 1
      if (last >= 0 && out[last].length + s.length < 130) out[last] += ' ' + s; else out.push(s)
    }
    return out
  }).filter(Boolean)
}

const Row = ({ label, by }: { label: string; by: string }) => <span className="tl"><span>{label}</span><b>{by}</b></span>

/** What the event changed is purple, like in the game. */
const Words = ({ text, tiers }: { text: string; tiers?: boolean }) => text.split(/[{}]/).map((t, i) => i % 2 ? <em key={i}><Numbers text={t} tiers={tiers} /></em> : <Numbers key={i} text={t} tiers={tiers} />)

/** "Radius: 1200" becomes a row, the rest becomes paragraphs. */
const Text = ({ text, tiers }: { text: string; tiers?: boolean }) => blocks(text).map((t, i) => {
  const row = t.match(/^([A-Z][^:.]{1,30}): ([+-]?\d[^.]{0,22}|[A-Z][\w ]{2,20})$/)
  return row ? <Row key={i} label={row[1]} by={row[2]} /> : <p key={i}><Words text={t} tiers={tiers} /></p>
})

/** The game's dial for cooldown and square for mana, with the number next to it. */
const Cost = ({ what, by }: { what: 'cooldown' | 'mana'; by: string }) => <span className="tc" role="img" aria-label={by + ' ' + what}><i className={what} />{by}</span>

/** One box each. Things you press are blue, everything else is gray. */
function Boxes({ parts = [], cooldown, mana, tiers }: { parts?: Part[]; cooldown?: string; mana?: string; tiers?: boolean }) {
  const pressed = (head: string) => /^(Active|Toggle|Use): /.test(head)
  // the cost belongs to what you press, or to the first heading if there is nothing to press
  const at = Math.max(parts.findIndex(p => pressed(p[0])), 0)
  return parts.map(([head, text], i) => (
    <div key={i} className={pressed(head) ? 'ts on' : 'ts'}>
      {head && <span className="th"><b>{head.replace(/:$/, '')}</b>{i === at && <>{mana && <Cost what="mana" by={mana} />}{cooldown && <Cost what="cooldown" by={cooldown} />}</>}</span>}
      {text && <div className="tb"><Text text={text} tiers={tiers} /></div>}
    </div>
  ))
}

/** Picture, name and one line under it. */
const Top = ({ pic, pos, title, children }: { pic?: 'item' | 'souvenir' | 'spell'; pos?: string; title: string; children?: ReactNode }) => (
  <div className="tt">
    {pic && <span className={(pic === 'item' ? 'si ' : 'sq ') + pic} aria-hidden="true" style={{ backgroundPosition: pos }} />}
    <div><b>{title}</b>{children}</div>
  </div>
)

function AugmentInfo({ names, of, lines, text }: { names: string[]; of: string; lines: { label: string; by: string }[]; text: string }) {
  // augments for souvenirs start at Rare
  const most = Math.max(0, ...[...lines.map(l => l.by), text.match(/\d[\d.]*(?: \/ [\d.]+)+/)?.[0] ?? ''].map(t => t.split(' / ').length))
  const icon = AUGMENT_ICON.get(names[0] + '|' + of)
  return (
    <>
      <Top pic={icon === undefined ? undefined : 'spell'} pos={icon === undefined ? undefined : iconAt(icon)} title={names.join(', ')}><span>{of}</span></Top>
      {lines.length > 0 && <div className="ts"><div className="tb">{lines.map((l, i) => <span key={i} className="tl"><span><Words text={l.label} /></span><span style={{ whiteSpace: 'nowrap' }}><Tiers text={l.by} /></span></span>)}</div></div>}
      {text && <Boxes parts={text.split('\n').map(t => ['', t])} tiers />}
      {most > 1 && <span className="tr">{RARITY.slice(4 - most).map(([name, color]) => <span key={name} style={{ color }}>{name}</span>)}</span>}
    </>
  )
}
/** "name|ability" to its cell in icons.webp. The ones for any item have no picture. */
const AUGMENT_ICON = new Map(HEROES.flatMap(h => [...h.augments, ...h.augmentChanges].filter(a => a[2] >= 0).map(([name, of, icon]) => [name + '|' + of, icon] as const)))

/** What an item is built from, as pictures. The recipe has none, so it is its price. */
function Parts({ of }: { of: (string | number)[] }) {
  if (!of.length) return null
  const names = of.map(p => typeof p === 'number' ? 'Recipe ' + gold(-p) : DATA.items[p][0]).join(', ')
  return (
    <div className="tu tf">
      <span>Built from</span>
      <span className="tp" role="img" aria-label={names}>
        {of.map((p, i) => typeof p === 'number' ? <span key={i} className="tg"><i />{gold(-p)}</span> : <span key={i} className="si item" style={{ backgroundPosition: itemAt(p) }} />)}
      </span>
    </div>
  )
}

function ItemInfo({ info, id }: { info: Info; id: string }) {
  const [stats, parts, used, cooldown, mana] = info.items[id] ?? [[], [], '', '', '']
  return (
    <>
      <Top pic="item" pos={itemAt(id)} title={DATA.items[id][0]}><span className="tg"><i />{gold(DATA.items[id][1])}</span></Top>
      {used && <span className="tu">Ability: <b>{used}</b></span>}
      {stats.length > 0 && <div className="tq">{stats.map(t => <span key={t}><Numbers text={t} /></span>)}</div>}
      <Boxes parts={parts} cooldown={cooldown} mana={mana} />
      <Parts of={DATA.items[id][3]} />
    </>
  )
}

/** The items something is built from. */
export function BuildUp({ id }: { id: string }) {
  const parts = DATA.items[id][3].filter(p => typeof p === 'string')
  return (
    <>
      <Top pic="item" pos={itemAt(id)} title={DATA.items[id][0]}><span>Built from</span></Top>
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
    // a button holds its picture, so focusing the button counts for the picture
    const focus = (e: FocusEvent) => { const t = e.target; if (t instanceof Element && t.matches(':focus-visible')) show(find(t) ?? t.querySelector<HTMLElement>('[data-tip]')) }
    const tap = (e: PointerEvent) => { if (e.pointerType === 'touch') { const t = find(e.target); clearTimeout(timer); setEl(q => t === q || t?.closest('button') ? null : t) } }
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
    const owner = el.closest('button') ?? el
    owner.setAttribute('aria-describedby', 'tip')
    // lists that scroll on their own count too
    addEventListener('scroll', place, { passive: true, capture: true })
    addEventListener('resize', place)
    return () => { owner.removeAttribute('aria-describedby'); removeEventListener('scroll', place, { capture: true }); removeEventListener('resize', place) }
  }, [el, body])

  return body && <div ref={card} id="tip" role="tooltip" className="tip">{body}</div>
}

/** What a thing does, for its hover card. */
function about(info: Info | null, tip: string) {
  if (!info) return null
  const id = tip.slice(2)
  switch (tip[0]) {
    case 'i': return <ItemInfo info={info} id={id} />
    case 's': return <><Top pic="souvenir" pos={iconAt(DATA.souvenirs[id][1])} title={DATA.souvenirs[id][0]} /><Boxes parts={info.souvenirs[id]} /></>
    case 'a': {
      // several can share a card when they change the same ability. The ability itself is not explained here
      const all = id.split('\n').map(k => ({ name: k.split('|')[0], lines: info.augments[k]?.[0] ?? [], text: info.augments[k]?.[1] ?? '' }))
      return <AugmentInfo names={all.map(a => a.name)} of={id.split('\n')[0].split('|')[1]} lines={all.flatMap(a => a.lines.map(([label, by, unit]) => ({ label, by: by + unit })))} text={all[0].text} />
    }
    default: return <><Top title="Pick one" /><Boxes parts={id.split('|').map(k => [k, info.events[k] ?? ''])} /></>
  }
}

/** The hover card for pages whose tips say what kind of thing they are: i: item, s: souvenir, a: augment, e: event pick. */
export function InfoCard() {
  const [info, setInfo] = useState<Info | null>(null)
  useEffect(() => { loadInfo().then(setInfo, () => { /* the page works without it */ }) }, [])
  return <HoverCard render={tip => about(info, tip)} />
}
