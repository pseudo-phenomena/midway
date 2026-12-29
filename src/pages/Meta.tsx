import { type PointerEvent, useState } from 'react'
import { BASE, DATA, heroOf, HEROES, INDEX, itemAt, mean, META as M, NOW, portraitAt } from '../data.ts'
import { InfoCard } from '../hover.tsx'
import { HeroPicker } from '../parts.tsx'
import type { Go } from '../route.ts'
import type { State, Update } from '../store.ts'

/** Smaller changes than this many points are mostly luck, so they are left out. */
const SURE = 2
const one = (n: number) => n.toFixed(1)
const date = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** Best win rate of the last few days first, with how far it moved since the days before those. */
export const ranked = () => HEROES.map(h => {
  const now = h.winRate, before = M.heroes[h.id].slice(-NOW - 7, -NOW)
  return { id: h.id, name: h.name, now, by: before.length ? now - mean(before) : 0 }
}).sort((a, b) => b.now - a.now)

/** Builds that moved first, then the ones of the strongest heroes. */
export function builds(n: number) {
  const order = ranked().map(h => h.id)
  return [...M.builds].sort((a, b) => (b[2].length ? 1 : 0) - (a[2].length ? 1 : 0) || (a[2].length ? 0 : order.indexOf(a[0]) - order.indexOf(b[0]))).slice(0, n)
}

// every hero shares one scale, so lines can be compared and nothing jumps
const ALL = Object.values(M.heroes).flat(), LOW = Math.floor(Math.min(...ALL, 100) / 5) * 5, HIGH = Math.ceil(Math.max(...ALL, 0) / 5) * 5
const TICKS = Array.from({ length: Math.max(0, (HIGH - LOW) / 5 + 1) }, (_, i) => LOW + i * 5).filter((_, i, l) => l.length < 8 || i % 2 === 0)
const x = (i: number) => i / Math.max(1, M.days.length - 1) * 100
const y = (v: number) => (HIGH - v) / (HIGH - LOW) * 100
const path = (l: number[]) => l.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(v).toFixed(2)).join('')

function Chart({ id, average }: { id: string; average: boolean }) {
  const [at, setAt] = useState<number | null>(null)
  const line = M.heroes[id], last = M.days.length - 1, i = at ?? last, name = heroOf(id).name
  const step = Math.max(1, Math.ceil(M.days.length / 6))
  const point = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(last, Math.round((e.clientX - r.left) / r.width * last)))) }
  return (
    <div className="chart">
      <div className="plot" role="slider" tabIndex={0} aria-label={'Win rate of ' + name + ' by day'} aria-valuemin={0} aria-valuemax={last} aria-valuenow={i}
        aria-valuetext={`${date(M.days[i])}: ${name} ${one(line[i])}%, average ${one(M.average[i])}%`}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={e => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); setAt(Math.max(0, Math.min(last, i + by))) } }}>
        {TICKS.map(t => <span key={t} className="tick" style={{ top: y(t) + '%' }}><span>{t}%</span></span>)}
        {M.days.map((d, n) => (last - n) % step === 0 && <span key={d} className="day" style={{ left: x(n) + '%' }}>{date(d)}</span>)}
        {at !== null && <span className="cross" style={{ left: x(at) + '%' }} />}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {average && <path d={path(M.average)} stroke="#C2CAD1" strokeWidth="1.5" strokeDasharray="6 4" />}
          <path d={path(line)} stroke="#FF6046" strokeWidth="2.5" />
        </svg>
        {average && <span className="dot" style={{ left: x(i) + '%', top: y(M.average[i]) + '%', background: '#C2CAD1' }} />}
        <span className="dot" style={{ left: x(i) + '%', top: y(line[i]) + '%', background: '#FF6046' }} />
        {at !== null && (
          <div className="read" style={x(at) > 50 ? { right: `min(calc(${100 - x(at)}% + 14px), calc(100% - var(--rw)))` } : { left: `min(calc(${x(at)}% + 14px), calc(100% - var(--rw)))` }}>
            <span>{date(M.days[at])}</span>
            <span><i style={{ background: '#FF6046' }} /><b>{one(line[at])}%</b>{name}</span>
            {average && <span><i style={{ background: '#C2CAD1' }} /><b>{one(M.average[at])}%</b>Average</span>}
          </div>
        )}
      </div>
    </div>
  )
}

const Up = () => <svg className="rise" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.5 11 9H1z" fill="#7ED957" /></svg>

export function Meta({ s, update, go }: { s: State; update: Update; go: Go }) {
  const [average, setAverage] = useState(true)
  if (M.days.length < 2) return <section style={{ flex: '1' }}><h1 style={{ margin: 0, fontSize: '28px' }}>No daily numbers yet</h1><p>They come with the next update.</p></section>
  const list = ranked(), me = list.find(h => h.id === s.hero)!, over = me.now - BASE
  return (
    <>
      <div className="meta">
        <section className="mlist" aria-label="Heroes by win rate">
          <div className="mhead"><h2>Winning right now</h2><span>last {NOW} days, and the change from the week before</span></div>
          <div className="mrows">
            {list.map(h => (
              <button key={h.id} className={h.id === s.hero ? 'mrow hot' : 'mrow up'} aria-pressed={h.id === s.hero} onClick={() => update({ hero: h.id })}>
                <span className="sh" aria-hidden="true" style={{ backgroundPosition: portraitAt(INDEX[h.id]) }} />
                <span className="mn">{h.name}</span>
                <span className="mb" style={{ color: h.by > 0 ? '#7ED957' : '#FF9B85' }}>{Math.abs(h.by) >= SURE ? (h.by > 0 ? '+' : '−') + one(Math.abs(h.by)) : ''}</span>
                <b>{one(h.now)}%</b>
              </button>
            ))}
          </div>
        </section>
        <div className="mmain">
          <section className="mhero" aria-label={me.name}>
            <div className="beam band sband">
              <span className="sh bp" aria-hidden="true" style={{ backgroundPosition: portraitAt(INDEX[s.hero]) }} />
              <div className="bt">
                <h1><HeroPicker label="Hero" value={s.hero} name={me.name} onPick={id => update({ hero: id })} /></h1>
                <span className="bn">{one(me.now)}% of runs won, {one(Math.abs(over))} {over < 0 ? 'under' : 'over'} average</span>
              </div>
              <button className="line" style={{ position: 'relative', minHeight: '40px', padding: '0 18px', fontSize: '16px', fontWeight: 700 }} onClick={() => go('guide')}>Full build</button>
            </div>
            <div className="up mchart">
              <div className="mhead">
                <h2>Win rate by day</h2>
                <button className="avg" role="switch" aria-checked={average} onClick={() => setAverage(!average)}><svg width="26" height="4" aria-hidden="true"><path d="M0 2h26" stroke="#C2CAD1" strokeWidth="2" strokeDasharray="6 4" /></svg>Average<span className="sw" /></button>
              </div>
              <Chart id={s.hero} average={average} />
            </div>
          </section>
          <section className="mall" aria-label="All heroes">
            <div className="mhead"><h2>What everyone’s running</h2><span>all heroes, last 2 days</span></div>
            <div className="mnow">
              <div>
                <h3 className="sub">Trending items</h3>
                <div className="titems">
                  {M.items.slice(0, 5).map(([k, now, before]) => (
                    <div key={k} className="up trow">
                      <span className="si" data-tip={'i:' + k} tabIndex={0} role="img" aria-label={DATA.items[k][0]} style={{ backgroundPosition: itemAt(k) }} />
                      <span className="mn">{DATA.items[k][0]}</span>
                      <span className="tby"><Up />+{one(now - before)}</span>
                      <b>{Math.round(now)}%</b>
                    </div>
                  ))}
                  {!M.items.length && <p>Nothing is moving right now.</p>}
                </div>
              </div>
              <div>
                <h3 className="sub">Builds</h3>
                <div className="tbuilds">
                  {builds(5).map(([id, items, up]) => (
                    <div key={id} className="up trow">
                      <span className="sh" role="img" aria-label={heroOf(id).name} title={heroOf(id).name} style={{ backgroundPosition: portraitAt(INDEX[id]) }} />
                      <span className="mn">{heroOf(id).name}</span>
                      {items.map(k => <span key={k} className="ti"><span className="si" data-tip={'i:' + k} tabIndex={0} role="img" aria-label={DATA.items[k][0] + (up.includes(k) ? ', on the rise' : '')} style={{ backgroundPosition: itemAt(k) }} />{up.includes(k) && <Up />}</span>)}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
      <InfoCard />
    </>
  )
}
