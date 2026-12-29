import { useEffect, useState, type ChangeEvent, type CSSProperties } from 'react'
import { DATA, gold, heroOrder, HEROES, heroOf, iconAt, INDEX, itemAt, pct, portraitAt, tabLook } from '../data.ts'
import { BuildUp, HoverCard, loadInfo, PlainInfo, type Info } from '../hover.tsx'
import { Face, Slants } from '../parts.tsx'
import { points } from '../points.ts'
import type { Go, ProgressTab } from '../route.ts'
import { flip, type Mark, type Proof, type State, type Update } from '../store.ts'
import { TASKS } from '../tasks.ts'

const TITLES: Record<ProgressTab, [string, string]> = {
  have: ['Which heroes do you have?', 'Your runs fill this in. Tap to change. Draft only suggests these.'],
  beat: ['Who have you beaten Puppet King with?', 'Your wins on difficulty 5 or higher fill this in. All 31 earns the Cosmic Chaos Baby Roshan.'],
  ant: ['Which antiques have you built?', 'Your runs fill this in. 22 earns 10 Dark Carnival Sacks. All 26 earns 10 more.'],
  sou: ['Which souvenirs have you collected?', 'They count once you beat the first boss. All of them earns 10 Dark Carnival Sacks.'],
  pts: ['How many upgrade points have you earned?', 'Slide to your total to see where to spend them. 40 earns a chat wheel line, 80 earns the Dark Carnival Ward.'],
  ach: ['Everything else', 'Tap what you have finished. Difficulty wins fill in from your runs.']
}

export function progressView(s: State, t: ProgressTab, update: Update, go: Go, proved: Proof = {}) {
  const tap = (k: Mark, id: string) => () => update(q => flip(q, k, id, proved))
  const card = (k: ProgressTab, label: string, n: number, of: number) => {
    const on = t === k
    return { label, n, of, on, box: on ? 'hot' : 'up', pct: Math.min(100, n / of * 100) + '%', track: '#4A5259', fill: '#FFFFFF', tap: () => go('progress', k) }
  }
  const tile = (k: Mark, id: string, name: string, sub: string, pic: string, pos: string, ar: string, fixed = false) => {
    const on = s[k].includes(id)
    return { tip: k === 'ant' ? id : undefined, on, name, sub, pic, pos, ar, tb: '#7ED957', box: (on ? 'up' : 'in') + (fixed ? ' full' : ''), fil: on ? 'none' : 'grayscale(1) brightness(.62)', fg: '#FFFFFF', tap: tap(k, id) }
  }
  const setPoints = (n: number) => update({ pts: Math.max(0, Math.min(80, n)) })
  const isHeroes = t === 'have' || t === 'beat'
  return {
    title: TITLES[t][0], note: TITLES[t][1], isHeroes, isTiles: isHeroes || t === 'ant', isSouv: t === 'sou', isPts: t === 'pts', isAch: t === 'ach',
    sorts: ([['wr', 'Win rate'], ['az', 'A to Z']] as const).map(([k, label]) => ({ ...tabLook(s.sort === k), label, tap: () => update({ sort: k }) })),
    cards: [
      card('have', 'Heroes you have', s.have.length, HEROES.length), card('beat', 'Beat Puppet King', s.beat.length, HEROES.length), card('ant', 'Antiques built', s.ant.length, DATA.antiques.length),
      card('sou', 'Souvenirs', s.sou.length, Object.keys(DATA.souvenirs).length), card('pts', 'Upgrade points', s.pts, 80), card('ach', 'Achievements', s.ach.length, TASKS.length)
    ],
    tiles: isHeroes
      ? heroOrder(s.sort).map(i => { const h = HEROES[i]; return tile(t, h.id, h.name, pct(h.winRate) + (t === 'have' ? (h.free ? ', free' : ', 100 cogs') : s.have.includes(h.id) ? '' : ', not unlocked'), 'sh', portraitAt(i), '16 / 9', t === 'have' && !!h.free) })
      : t === 'ant' ? DATA.antiques.map(k => tile('ant', k, DATA.items[k][0], gold(DATA.items[k][1]), 'si', itemAt(k), '11 / 8')).sort((a, b) => a.name.localeCompare(b.name)) : [],
    groups: t !== 'sou' ? [] : Object.keys(DATA.souvenirGroups).sort((a, b) => a === '*' ? 1 : b === '*' ? -1 : heroOf(a).name.localeCompare(heroOf(b).name)).map(k => {
      const list = DATA.souvenirGroups[k], n = list.filter(x => s.sou.includes(x)).length, shared = k === '*'
      return {
        name: shared ? 'Shared by several heroes' : heroOf(k).name, pic: shared ? 'in' : 'sh', pos: shared ? '0 0' : portraitAt(INDEX[k]), span: shared ? '1 / -1' : 'auto', count: n + ' / ' + list.length, fg: n === list.length ? '#7ED957' : '#C2CAD1',
        items: list.map(x => { const on = s.sou.includes(x); return { tip: x, on, name: DATA.souvenirs[x][0], pos: iconAt(DATA.souvenirs[x][1]), fil: on ? 'none' : 'grayscale(1) brightness(.6)', ring: on ? '3px solid #7ED957' : '0 solid transparent', tap: tap('sou', x) } })
      }
    }),
    pts: s.pts, lo: s.pts <= 0, hi: s.pts >= 80, fin: s.pts >= 80 ? 'fin' : '', pp: s.pts / 80 * 100 + '%',
    minus: () => setPoints(s.pts - 1), plus: () => setPoints(s.pts + 1), slide: (e: ChangeEvent<HTMLInputElement>) => setPoints(+e.target.value),
    ...points(s.pts),
    ach: TASKS.map(([id, name, sub]) => { const on = s.ach.includes(id); return { on, name, sub, box: on ? 'in' : 'up', ring: on ? '#7ED957' : '#75808A', d: on ? 'M7 12.5l3.5 3.5 6.5-7.5' : 'M0 0', tap: tap('ach', id) } })
  }
}

export function Progress({ s, tab, update, go, proved, avatar, linked }: { s: State; tab: ProgressTab; update: Update; go: Go; proved: Proof; avatar: string; linked: boolean }) {
  const [info, setInfo] = useState<Info | null>(null), souvenirs = tab === 'sou'
  useEffect(() => { if (souvenirs) loadInfo().then(setInfo, () => { /* names still show */ }) }, [souvenirs])
  const v = progressView(s, tab, update, go, proved)

  return (
    <>
      <section className="beam band" aria-label="Your progress">
      <Face src={avatar} />
      <div className="bt">
        <h1>Your progress</h1>
        <span className="bn">{linked ? 'Your runs fill in most of this. Tap to fix the rest' : 'Tap what you have, or add yourself on History'}</span>
      </div>
    </section>
      <div className="m-two c6" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '20px' }}>
      {v.cards.map((c, i) => (
        <button key={i} className={c.box} onClick={c.tap} aria-pressed={c.on} style={{ minHeight: '116px', padding: '16px 18px', borderRadius: '2px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ fontSize: '17px', fontWeight: '700' }}>{c.label}</span>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
            <span style={{ fontSize: '36px', fontWeight: '800', lineHeight: '1' }}>{c.n}</span>
            <span style={{ fontSize: '18px', fontWeight: '700' }}>/ {c.of}</span>
          </span>
          <span aria-hidden="true" style={{ display: 'block', height: '7px', borderRadius: '2px', background: c.track, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: c.pct, borderRadius: '2px', background: c.fill }} /></span>
        </button>
      ))}
    </div>
      <section style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <h2 style={{ margin: '0', fontSize: '24px', fontWeight: '700' }}>{v.title}</h2>
          <span style={{ fontSize: '16px', color: '#C2CAD1' }}>{v.note}</span>
        </div>
        {v.isHeroes && (<div aria-label="Sort heroes" style={{ display: 'flex', borderRadius: '2px', fontSize: '16px', fontWeight: '700' }}>
            <Slants list={v.sorts} />
          </div>)}
      </div>
      {v.isTiles && (<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(146px, 1fr))', gap: '16px' }}>
          {v.tiles.map((t, i) => (
            <button key={i} data-tip={t.tip} className={t.box} onClick={t.tap} aria-pressed={t.on} style={{ padding: '0', borderRadius: '2px', overflow: 'hidden' }}>
              <span className={t.pic} style={{ position: 'relative', aspectRatio: t.ar, backgroundPosition: t.pos, filter: t.fil }}>{t.on && (<span style={{ position: 'absolute', right: '6px', top: '6px', width: '26px', height: '26px', borderRadius: '50%', background: t.tb, display: 'grid', placeItems: 'center' }}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#0A0C0E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg></span>)}</span>
              <span style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '2px', minHeight: '44px', padding: '4px 10px', boxSizing: 'border-box', color: t.fg }}>
                <span style={{ fontSize: '16px', fontWeight: '700', lineHeight: '1.15' }}>{t.name}</span>
                <span style={{ fontSize: '13px', fontWeight: '700' }}>{t.sub}</span>
              </span>
            </button>
          ))}
        </div>)}
      {v.isSouv && (<div className="m-one" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {v.groups.map((g, i) => (
            <div key={i} className="up" style={{ gridColumn: g.span, borderRadius: '2px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '17px', fontWeight: '700' }}>
                <span className={g.pic} aria-hidden="true" style={{ width: '57px', height: '32px', borderRadius: '2px', backgroundPosition: g.pos }} />
                <span style={{ flex: '1' }}>{g.name}</span>
                <span style={{ color: g.fg }}>{g.count}</span>
              </span>
              <span style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {g.items.map((s, i) => (
                  <button key={i} className="sq" onClick={s.tap} aria-pressed={s.on} aria-label={s.name} data-tip={s.tip} style={{ width: '50px', height: '50px', borderRadius: '50%', backgroundPosition: s.pos, filter: s.fil, outline: s.ring, outlineOffset: '-1px' }} />
                ))}
              </span>
            </div>
          ))}
        </div>)}
      {v.isPts && (<div style={{ display: 'flex', flexWrap: 'wrap', gap: '28px' }}>
          <div style={{ flex: '1 1 330px', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div className="up" style={{ borderRadius: '2px', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px' }}>
                <button className="step" disabled={v.lo} onClick={v.minus} aria-label="One point less" style={{ width: '60px', height: '60px', borderRadius: '2px', fontSize: '30px', fontWeight: '800', textAlign: 'center' }}>−</button>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '68px', fontWeight: '800', lineHeight: '1' }}>{v.pts}</span>
                  <span style={{ fontSize: '16px', fontWeight: '700', color: '#A6B0B8' }}>points</span>
                </span>
                <button className="step" disabled={v.hi} onClick={v.plus} aria-label="One point more" style={{ width: '60px', height: '60px', borderRadius: '2px', fontSize: '30px', fontWeight: '800', textAlign: 'center' }}>+</button>
              </div>
              <input className="rng" type="range" min="0" max="80" value={v.pts} onChange={v.slide} aria-label="Upgrade points" style={{ width: '100%', height: '28px', margin: '0', accentColor: '#FF6046', '--p': v.pp } as CSSProperties} />
            </div>
            <div className={`hot next ${v.fin}`} style={{ borderRadius: '2px', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '17px', fontWeight: '700' }}>{v.nextK}</span>
              <span style={{ fontSize: '28px', fontWeight: '800', lineHeight: '1.1' }}>{v.nextT}</span>
              <span style={{ fontSize: '17px', fontWeight: '700', lineHeight: '1.35' }}>{v.nextS}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: '0', fontSize: '18px', fontWeight: '700' }}>What this gives you</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {v.gives.map((g, i) => (
                  <span key={i} style={{ padding: '7px 12px', background: '#0B0D0F', border: '1px solid #3A444C', fontSize: '16px', fontWeight: '700' }}>{g}</span>
                ))}
              </div>
            </div>
          </div>
          <div style={{ flex: '2 1 560px', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="in" style={{ borderRadius: '2px', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '2px', overflowX: 'auto' }}>
              {v.tree.map((t, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '520px' }}>
                  <span style={{ width: '96px', fontSize: '17px', fontWeight: '700', color: t.fg }}>{t.name}</span>
                  <span style={{ flex: '1', display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', background: 'linear-gradient(#2C343B, #2C343B) center / 88% 3px no-repeat' }}>
                    {t.nodes.map((n, i) => (
                      <span key={i} title={n.aria} style={{ height: '50px', display: 'grid', placeItems: 'center' }}>
                        <svg width={n.w} height={n.w} viewBox="0 0 48 48" role="img" aria-label={n.aria} style={{ filter: n.gl }}>
                          <path d={n.d} fill={n.bg} stroke={n.st} strokeWidth={n.sw} strokeDasharray={n.da} strokeLinejoin="round" />
                          <text x="24" y={n.y} textAnchor="middle" fill={n.fg} fontSize="21" fontWeight="800" fontFamily="Alegreya Sans, sans-serif">{n.c}</text>
                        </svg>
                      </span>
                    ))}
                  </span>
                  <span style={{ width: '30px', fontSize: '17px', fontWeight: '800', textAlign: 'right', color: t.fg }}>{t.sum}</span>
                </div>
              ))}
            </div>
            <div className="in" style={{ borderRadius: '2px', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 style={{ margin: '0', fontSize: '18px', fontWeight: '700' }}>Spend them in this order</h3>
              <ol style={{ margin: '0', padding: '0', listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '8px 22px' }}>
                {v.plan.map((p, i) => (
                  <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '16px', fontWeight: '700', color: p.fc }}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke={p.tc} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p.td} /></svg>{p.label}<span style={{ fontWeight: '500', color: '#A6B0B8' }}>at {p.at}</span></li>
                ))}
              </ol>
              <p style={{ margin: '0', fontSize: '16px', lineHeight: '1.45', color: '#C2CAD1' }}>Order up to 50 points is from TheWonderCow’s analysis. After 32 the choices matter little. Past 50 is a suggestion. An outlined circle is a spare point parked while you save for the next step.</p>
            </div>
          </div>
        </div>)}
      {v.isAch && (<div className="m-one" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '14px' }}>
          {v.ach.map((a, i) => (
            <button key={i} className={a.box} onClick={a.tap} aria-pressed={a.on} style={{ minHeight: '66px', padding: '10px 18px', borderRadius: '2px', display: 'flex', alignItems: 'center', gap: '14px' }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={a.ring} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
                <circle cx="12" cy="12" r="10" />
                <path d={a.d} />
              </svg>
              <span style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <span style={{ fontSize: '17px', fontWeight: '700', lineHeight: '1.2' }}>{a.name}</span>
                <span style={{ fontSize: '15px', color: '#A6B0B8' }}>{a.sub}</span>
              </span>
            </button>
          ))}
        </div>)}
    </section>
      {v.isTiles && <HoverCard render={id => <BuildUp id={id} />} />}
      {v.isSouv && <HoverCard render={id => <PlainInfo title={DATA.souvenirs[id][0]} parts={info?.souvenirs[id]} />} />}
    </>
  )
}
