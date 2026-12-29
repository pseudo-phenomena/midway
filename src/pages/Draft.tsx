import { useEffect, useRef, useState, type UIEvent } from 'react'
import { cutoutAt, estimate, heroOrder, HEROES, INDEX, pair, pct, portraitAt, ROLE, ROLE_KEYS, roles, tabLook } from '../data.ts'
import { Slants } from '../parts.tsx'
import type { Go } from '../route.ts'
import type { Pool, State, Update } from '../store.ts'

const slots = (s: State) => [0, 1, 2].map(n => s.team[n] ?? null)

/** Adds a teammate to the first gap, or takes them out again. Nothing happens when the team is full. */
export function pickTeammate(s: State, id: string) {
  let team = slots(s), just = -1
  if (team.includes(id)) team = team.map(x => x === id ? null : x)
  else {
    just = team.indexOf(null)
    if (just < 0) return null
    team[just] = id
  }
  return { team, just, you: s.you && team.includes(s.you) ? null : s.you }
}

/** Every hero you could play with this team, best estimate first. The last of several is the wildcard. */
export function suggest(s: State) {
  const team = slots(s).filter(k => k !== null).map(k => INDEX[k]), you = s.you ? INDEX[s.you] : -1
  const covered = (r: string) => team.some(i => HEROES[i].roles.includes(r))
  const why = (i: number) => {
    const adds = (['H', 'F', 'D', 'C'] as const).filter(r => HEROES[i].roles.includes(r) && !covered(r)).map(r => ROLE[r].label.toLowerCase()), out: string[] = []
    if (team.length && adds.length) out.push('Adds ' + adds.join(' and '))
    const best = team.map(t => [pair(i, t), t]).sort((a, b) => b[0] - a[0])[0]
    if (best && best[0] >= 0.8) out.push((out.length ? 'good' : 'Good') + ' with ' + HEROES[best[1]].name)
    return out.join(', ') || roles(HEROES[i].roles).map(r => r.label).join(' and ')
  }
  const rows = HEROES.map((_, i) => i)
    .filter(i => !team.includes(i) && i !== you && (s.pool === 'all' || s.have.includes(HEROES[i].id)) && (s.pool !== 'new' || !s.beat.includes(HEROES[i].id)))
    .map(i => ({ i, e: estimate([...team, i]) }))
    .sort((a, b) => b.e - a.e)
    .map(({ i, e }, n, all) => {
      const wild = n > 0 && n === all.length - 1
      return { id: HEROES[i].id, name: HEROES[i].name, wild, est: pct(e), pos: portraitAt(i), cut: cutoutAt(i), whyFg: wild ? '#FF6046' : '#A6B0B8', why: (wild ? 'Wildcard. Worst odds, best story' : why(i)) + (s.have.includes(HEROES[i].id) ? '' : '. Not unlocked') }
    })
  return { team, you, covered, why, rows }
}

const POOLS: [Pool, string][] = [['all', 'All'], ['own', 'Owned'], ['new', 'Challenge']]

function draftView(s: State, update: Update, go: Go, toggle: (i: number) => void, just: number) {
  const { team, you, covered, why, rows: found } = suggest(s)
  const rows = found.map(r => ({ ...r, play: () => { update({ hero: r.id, you: r.id }); go('sheet') } }))
  const full = team.length === 3, first = rows[0]
  const empty = s.pool === 'new' && s.have.length
    ? { name: 'All beaten', why: 'Everyone you own has beaten Puppet King or is already picked', btn: 'See wins', play: () => go('progress', 'beat') }
    : { name: 'No heroes marked', why: 'Mark the ones you have on Progress', btn: 'Mark heroes', play: () => go('progress', 'have') }
  const top = you >= 0
    ? { name: HEROES[you].name, why: why(you), est: pct(estimate([...team, you])), cut: cutoutAt(you), o: 1, btn: 'Change', play: () => update({ you: null }) }
    : first ? { ...first, o: 1, btn: 'Lock in' } : { ...empty, est: '', cut: '0 0', o: 0 }
  const rest = you >= 0 ? rows : rows.slice(1)
  return {
    top, rest: rest.filter(r => !r.wild), last: rest.filter(r => r.wild), norest: !rest.length, listBox: rest.length > 5 ? 'long' : '',
    bestTitle: you >= 0 ? 'You, locked in' : s.pool === 'new' ? 'You, unfinished business' : 'You, big brain pick',
    pools: POOLS.map(([k, label]) => ({ ...tabLook(s.pool === k), label, tap: () => update({ pool: k }) })),
    sorts: ([['wr', 'Win rate'], ['az', 'A to Z']] as const).map(([k, label]) => ({ ...tabLook(s.sort === k), label, tap: () => update({ sort: k }) })),
    slots: slots(s).map((id, n) => {
      if (!id) return { box: 'open', off: true, x: false, pic: '', pos: '0 0', bar: 'transparent', name: 'Teammate ' + (n + 1), sub: 'Tap a hero below', aria: 'Empty teammate slot', clear: () => {} }
      const i = INDEX[id], h = HEROES[i]
      return { box: just === n ? 'beam just' : 'beam', off: false, x: true, pic: 'sc', pos: cutoutAt(i), bar: '#0A0C0E', name: h.name, sub: roles(h.roles).map(r => r.label).join(', '), aria: 'Remove ' + h.name, clear: () => toggle(i) }
    }),
    // a role glows until someone on the team covers it
    roleBtns: ROLE_KEYS.map(k => {
      const { label, d, c } = ROLE[k], on = s.role === k, miss = !covered(k)
      return { label, d, on, aria: label + (miss ? ', still missing' : ', covered'), bg: on ? c : '#2B343B', fg: on ? '#0A0C0E' : miss ? '#fff' : '#A6B0B8', ic: on || miss ? '#0A0C0E' : '#8A959E', disc: miss && !on ? c : 'transparent', lit: miss && !on ? '0 0 9px 1px ' + c + '99' : 'none', tap: () => update({ role: on ? '' : k }) }
    }),
    grid: heroOrder(s.sort).map(i => {
      const h = HEROES[i], on = team.includes(i), shut = full && !on
      return { full: shut || undefined, cls: shut ? 'full' : '', name: h.name, wr: pct(h.winRate), on, pos: portraitAt(i), roles: roles(h.roles), bg: on ? '#E9EEF2' : '#0B0D0F', fg: on ? '#0A0C0E' : '#FFFFFF', op: s.role && !h.roles.includes(s.role) ? 0.28 : 1, pick: () => toggle(i) }
    })
  }
}
type Row = ReturnType<typeof draftView>['rest'][number]

function Suggestion({ r }: { r: Row }) {
  return (
    <button className="up" onClick={r.play} style={{ flex: '1', minHeight: '54px', maxHeight: '84px', padding: '5px 18px 5px 12px', borderRadius: '2px', display: 'grid', gridTemplateColumns: '78px minmax(0, 1fr) auto', alignItems: 'center', gap: '16px' }}>
      <span className="sh" aria-hidden="true" style={{ width: '78px', height: '44px', borderRadius: '2px', backgroundPosition: r.pos }} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <span style={{ fontSize: '19px', fontWeight: '700' }}>{r.name}</span>
        <span style={{ fontSize: '15px', color: r.whyFg }}>{r.why}</span>
      </span>
      <span style={{ fontSize: '29px', fontWeight: '800' }}>{r.est}</span>
    </button>
  )
}

export function Draft({ s, update, go }: { s: State; update: Update; go: Go }) {
  const [just, setJust] = useState(-1)
  const [end, setEnd] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const toggle = (i: number) => {
    const next = pickTeammate(s, HEROES[i].id)
    if (!next) return
    setJust(next.just)
    update({ team: next.team, you: next.you })
  }
  const v = draftView(s, update, go, toggle, just)

  // the slot only pops once
  useEffect(() => {
    if (just < 0) return
    const t = setTimeout(() => setJust(-1), 500)
    return () => clearTimeout(t)
  }, [just])
  // new suggestions start from the top of the list
  useEffect(() => { list.current?.scrollTo(0, 0) }, [s.team, s.pool])
  // the big pick slides in when it changes, but not when the page opens
  const [opened] = useState(v.top.name)
  const [moved, setMoved] = useState(false)
  if (!moved && v.top.name !== opened) setMoved(true)

  const onList = (e: UIEvent<HTMLDivElement>) => {
    const l = e.currentTarget
    setEnd(l.scrollHeight - l.scrollTop - l.clientHeight < 12)
  }

  return (
    <>
      <section aria-label="Your team" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <h2 className="teamh" style={{ margin: '0', fontSize: '23px', fontWeight: '800', lineHeight: '1.1' }}>Your team</h2>
      <div className="up2">
        <h2 style={{ flex: '3 1 628px', margin: '0', fontSize: '23px', fontWeight: '800', lineHeight: '1.1' }}>Your team</h2>
        <div style={{ flex: '2.15 1 470px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ margin: '0', fontSize: '23px', fontWeight: '800', lineHeight: '1.1' }}>Your pick</h2>
          <div aria-label="Which heroes to suggest" style={{ display: 'flex', fontSize: '15px', fontWeight: '700' }}>
            <Slants list={v.pools} />
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px' }}>
        {v.slots.map((s, i) => (
          <button key={i} className={`slot ${s.box}`} disabled={s.off} onClick={s.clear} aria-label={s.aria} style={{ position: 'relative', overflow: 'hidden', flex: '1 1 200px', height: '212px', padding: '0' }}>
            <span className={`m-spic ${s.pic}`} aria-hidden="true" style={{ position: 'absolute', left: '50%', bottom: '52px', width: '176px', height: '154px', marginLeft: '-88px', backgroundPosition: s.pos }} />
            <span className="m-sbar" style={{ position: 'absolute', left: '0', right: '0', bottom: '0', height: '52px', boxSizing: 'border-box', padding: '0 14px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '2px', background: s.bar }}>
              <span style={{ fontWeight: '700', fontSize: '18px', lineHeight: '1.1', whiteSpace: 'nowrap' }}>{s.name}</span>
              <span style={{ fontSize: '14px', lineHeight: '1.1', whiteSpace: 'nowrap', color: '#A6B0B8' }}>{s.sub}</span>
            </span>
            {s.x && (<span className="x" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg></span>)}
          </button>
        ))}
        <div className="m-you beam" style={{ position: 'relative', overflow: 'hidden', flex: '2.15 1 470px', height: '212px', boxSizing: 'border-box', padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: '4px', boxShadow: '0 0 0 2px #FF6046 inset' }}>
          <span key={v.top.name} className="sc" aria-hidden="true" style={{ animation: moved ? 'fromR .3s ease-out' : 'none', position: 'absolute', right: '6px', bottom: '2px', width: '233px', height: '204px', backgroundPosition: v.top.cut, opacity: v.top.o }} />
          <span style={{ position: 'relative', fontSize: '15px', fontWeight: '700', color: '#FF8A75', textShadow: '0 1px 4px #000' }}>{v.bestTitle}</span>
          <span className="caps" style={{ position: 'relative', maxWidth: '300px', fontSize: '29px', fontWeight: '800', lineHeight: '.98', letterSpacing: '.02em', textShadow: '0 2px 8px rgba(0,0,0,.8)' }}>{v.top.name}</span>
          <span style={{ position: 'relative', maxWidth: '290px', fontSize: '16px', fontWeight: '700', lineHeight: '1.15', color: '#8FD1E8', textShadow: '0 1px 4px #000' }}>{v.top.why}</span>
          <span style={{ position: 'relative', marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '18px' }}>
            <span style={{ width: '108px', fontSize: '52px', fontWeight: '800', lineHeight: '.85', textShadow: '0 2px 10px rgba(0,0,0,.7)' }}>{v.top.est}</span>
            <button className="line caps" onClick={v.top.play} style={{ minHeight: '44px', padding: '0 22px', fontWeight: '700', fontSize: '16px', background: 'rgba(10,12,14,.72)' }}>{v.top.btn}</button>
          </span>
          <span className="caps" style={{ position: 'relative', fontSize: '13px', fontWeight: '700', letterSpacing: '.03em', lineHeight: '1.1', color: '#C2CAD1', textShadow: '0 1px 4px #000', opacity: v.top.o }}>Team win rate, all difficulties</span>
        </div>
      </div>
    </section>
      <div className="low" style={{ display: 'flex', flexWrap: 'wrap', gap: '30px', flex: '1' }}>
      <section style={{ flex: '1.9 1 600px', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <h2 style={{ margin: '0', fontSize: '23px', fontWeight: '800', lineHeight: '1.1', whiteSpace: 'nowrap' }}>Who did they pick?</h2>
          <div className="m-ctl" style={{ display: 'flex', flexWrap: 'wrap', gap: '14px' }}>
            <div className="m-roles" aria-label="Highlight a role" style={{ display: 'flex', gap: '0' }}>
              {v.roleBtns.map(r => (
                <button key={r.label} className="slant" onClick={r.tap} aria-pressed={r.on} aria-label={r.aria} title={r.aria} style={{ minHeight: '40px', padding: '0 clamp(8px, .68vw, 14px)', borderRadius: '2px', display: 'flex', alignItems: 'center', gap: '7px', fontSize: '15px', fontWeight: '700', background: r.bg, color: r.fg }}>
                  <span aria-hidden="true" style={{ width: '24px', height: '24px', borderRadius: '50%', display: 'grid', placeItems: 'center', background: r.disc, boxShadow: r.lit, transition: 'background .25s, box-shadow .25s' }}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={r.ic} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={r.d} /></svg></span>
                  {r.label}
                </button>
              ))}
            </div>
            <div aria-label="Sort heroes" style={{ display: 'flex', borderRadius: '2px', fontSize: '15px', fontWeight: '700' }}>
              <Slants list={v.sorts} padding="0 clamp(14px, 1.1vw, 20px)" />
            </div>
          </div>
        </div>
        <div className="tiles" style={{ flex: '1', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(max(86px, 11%), 1fr))', gap: '10px', gridAutoRows: '1fr' }}>
          {v.grid.map(h => (
            <button key={h.name} className={`tile ${h.cls}`} aria-disabled={h.full} onClick={h.pick} aria-pressed={h.on} style={{ padding: '0', borderRadius: '2px', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'stretch', background: h.bg, color: h.fg, opacity: h.op, boxShadow: '5px 5px 12px rgba(12,15,30,.55)' }}>
              <span style={{ position: 'relative', overflow: 'hidden', flex: '1 0 auto', aspectRatio: '16 / 9' }}>
                <span className="sh" aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '0', height: '100%', minWidth: '100%', aspectRatio: '16 / 9', transform: 'translateX(-50%)', backgroundPosition: h.pos }} />
                <span style={{ position: 'absolute', left: '0', top: '0', padding: '3px 7px', borderRadius: '0', background: '#0A0C0E', color: '#FFFFFF', fontSize: '15px', fontWeight: '800' }}>{h.wr}</span>
                <span style={{ position: 'absolute', right: '4px', bottom: '4px', display: 'flex', gap: '3px' }}>
                  {h.roles.map(r => (
                    <span key={r.label} style={{ width: '21px', height: '21px', borderRadius: '50%', background: '#0A0C0E', display: 'grid', placeItems: 'center' }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={r.c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={r.label}><path d={r.d} /></svg></span>
                  ))}
                </span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', minHeight: '36px', padding: '3px 7px', boxSizing: 'border-box', fontSize: '13px', fontWeight: '700', lineHeight: '1.15' }}>{h.name}</span>
            </button>
          ))}
        </div>
      </section>
      <section style={{ flex: '1 1 400px', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', minHeight: '40px' }}>
          <h2 style={{ margin: '0', fontSize: '23px', fontWeight: '800', lineHeight: '1.1' }}>Or play</h2>
          <div className="up1" aria-label="Which heroes to suggest" style={{ display: 'flex', borderRadius: '2px', fontSize: '15px', fontWeight: '700' }}>
            <Slants list={v.pools} />
          </div>
        </div>
        <div className={`orplay ${v.listBox}`} style={{ flex: '1', display: 'flex', flexDirection: 'column' }}>
          {v.norest && (<div className="up" style={{ padding: '18px 20px', fontSize: '17px', lineHeight: '1.4', color: '#C2CAD1' }}>Nobody else left here. Switch to All to see everyone.</div>)}
          <div className="scin" ref={list} onScroll={onList}>
            {v.rest.map(r => <Suggestion key={r.name} r={r} />)}
            {v.last.map(r => <div key={r.name} className={end ? 'wild joined' : 'wild'}><Suggestion r={r} /></div>)}
          </div>
        </div>
      </section>
    </div>
    </>
  )
}
