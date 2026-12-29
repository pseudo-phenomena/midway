import { useEffect, useState } from 'react'
import { DATA, estimate, gold, HEROES, heroOf, iconAt, INDEX, itemAt, num, pair, pct, portraitAt, roles, tabLook } from '../data.ts'
import { HoverCard, ItemInfo, loadInfo, PlainInfo, type Info } from '../hover.tsx'
import { HeroPicker, RoleTags } from '../parts.tsx'
import type { State, Update } from '../store.ts'

type Tab = 'souv' | 'aug' | 'team'
interface Line { pic: string; pos: string; name: string; sub: string; wr: string; num: string; w: string; withs: { name: string; pos: string; tip: string }[]; tip?: string }

const line = (pic: string, pos: string, name: string, sub: string, wr: string, n = ''): Line => ({ pic, pos, name, sub, wr, num: n, withs: [], w: pic === 'sh' ? '85px' : '48px' })

function lists(id: string, tab: Tab): { tip: string; lists: { title: string; note: string; rows: Line[] }[] } {
  const h = heroOf(id), i = INDEX[id]
  if (tab === 'souv') {
    const row = ([k, share]: [string, number, number?]) => ({
      ...line('sq rnd', iconAt(DATA.souvenirs[k][1]), DATA.souvenirs[k][0], '', pct(share)),
      tip: 's:' + k,
      withs: (h.souvenirItems[k] ?? []).slice(0, 2).map(x => ({ name: DATA.items[x][0], pos: itemAt(x), tip: 'i:' + x }))
    })
    return {
      tip: 'Out of ' + num(h.builds) + ' winning builds at Puppet King or harder. This is what winners took, not how often it wins. A low number can just mean the game rarely offers it.',
      lists: [{ title: 'Most taken', note: 'and what it goes with', rows: h.souvenirs.map(row) }, { title: 'Also taken', note: 'and what it goes with', rows: h.moreSouvenirs.slice(0, 8).map(row) }]
    }
  }
  if (tab === 'aug') {
    const rows = h.augments.filter(a => a[4] !== 1).map(([name, ability, icon, share, kind]) => ({ ...line('sq', iconAt(icon), name, ability, pct(share)), tip: 'a:' + [name, ability, kind].join('|') }))
    return {
      tip: 'How many winners had each one by the end, at Puppet King or harder. This is what they took, not how often it wins.',
      lists: [{ title: 'Most taken', note: '', rows: rows.slice(0, 8) }, { title: 'Then these', note: '', rows: rows.slice(8, 16) }]
    }
  }
  const mates = HEROES.map((_, j) => j).filter(j => j !== i).map(j => ({ j, e: estimate([i, j]), p: pair(i, j) })).sort((a, b) => b.e - a.e).slice(0, 8)
  return {
    tip: 'Event picks are from winners at Puppet King or harder. Teammate numbers are win rates across every difficulty.',
    lists: [
      { title: 'Best teammates, win rate', note: '', rows: mates.map(m => line('sh', portraitAt(m.j), HEROES[m.j].name, roles(HEROES[m.j].roles).map(r => r.label).join(', '), pct(m.e))) },
      { title: 'Event picks, winners who chose it', note: '', rows: h.events.map(([round, [first, second]]) => ({ ...line('in', '0 0', first[0], round + '. The rest took ' + second[0], pct(first[1]), round[0]), tip: 'e:' + first[0] + '|' + second[0] })) }
    ]
  }
}

const TABS: [Tab, string][] = [['souv', 'Souvenirs'], ['aug', 'Augments'], ['team', 'Team and events']]

export function guideView(s: State, tab: Tab) {
  const h = heroOf(s.hero)
  return {
    name: h.name, roles: roles(h.roles), face: portraitAt(INDEX[h.id]),
    note: s.you && s.you !== h.id ? 'Just looking. Your pick stays ' + heroOf(s.you).name : 'All the numbers behind the cheat sheet',
    // cheapest first, since the source does not say when each one was bought
    steps: [...h.common].sort((a, b) => DATA.items[a[0]][1] - DATA.items[b[0]][1]).map(([k, share]) => {
      const [name, price, , parts] = DATA.items[k]
      return {
        tip: 'i:' + k, pos: itemAt(k), name, wr: pct(share), note: gold(price),
        parts: parts.map(c => typeof c === 'number' ? { tip: undefined, name: 'Recipe ' + gold(-c), cost: 'Recipe', pic: 'pad', w: '2px', pos: '0 0' } : { tip: 'i:' + c, name: DATA.items[c][0], cost: gold(DATA.items[c][1]), pic: 'si', w: '46px', pos: itemAt(c) })
      }
    }),
    also: h.best.slice(0, 7).map(([k, rate]) => ({ tip: 'i:' + k, name: DATA.items[k][0], pos: itemAt(k), wr: pct(rate) })),
    ...lists(h.id, tab)
  }
}

/** What a thing does, for its hover card. */
function about(info: Info | null, tip: string) {
  if (!info) return null
  const id = tip.slice(2)
  switch (tip[0]) {
    case 'i': return <ItemInfo info={info} id={id} />
    case 's': return <PlainInfo title={DATA.souvenirs[id][0]} parts={info.souvenirs[id]} />
    case 'a': {
      const [name, ability] = id.split('|'), [lines, target] = info.augments[id] ?? [[], '']
      return <PlainInfo title={name} sub={ability} lines={lines.map(([label, by, unit]) => ({ label, by: by + unit }))} parts={info.abilities[target]} />
    }
    default: return <PlainInfo title="Pick one" parts={id.split('|').map(k => [k, info.events[k] ?? ''])} />
  }
}

export function Guide({ s, update }: { s: State; update: Update }) {
  const [tab, setTab] = useState<Tab>('souv')
  const v = { ...guideView(s, tab), tabs: TABS.map(([k, label]) => ({ ...tabLook(tab === k), label, tap: () => setTab(k) })) }
  const [info, setInfo] = useState<Info | null>(null)
  useEffect(() => { loadInfo().then(setInfo, () => { /* the page works without it */ }) }, [])
  // looking someone up never changes your pick
  const pick = (id: string) => update({ hero: id })

  return (
    <>
      <section className="beam band" aria-label="Hero to look up">
      <span className="sh bp" aria-hidden="true" style={{ backgroundPosition: v.face }} />
      <div className="bt">
        <h1>
          <HeroPicker label="Hero to look up" value={s.hero} name={v.name} onPick={pick} />
        </h1>
        <span className="bn">{v.note}</span>
      </div>
      <RoleTags roles={v.roles} />
    </section>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '32px', flex: '1' }}>
      <section style={{ flex: '1 1 560px', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="m-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', minHeight: '30px' }}>
          <h2 style={{ margin: '0', fontSize: '22px', fontWeight: '700' }}>What the tryhards finish with</h2>
          <span style={{ fontSize: '15px', color: '#A6B0B8' }}>% of winners</span>
        </div>
        {v.steps.map((r, i) => (
          <div key={i} data-tip={r.tip} tabIndex={0} className="m-step up" style={{ flex: '1', minHeight: '92px', boxSizing: 'border-box', padding: '10px 18px 10px 12px', borderRadius: '2px', display: 'grid', gridTemplateColumns: '88px minmax(0, 1fr) auto', alignItems: 'center', gap: '16px' }}>
            <span className="si" aria-hidden="true" style={{ width: '88px', height: '64px', borderRadius: '2px', backgroundPosition: r.pos }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '0' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '2px 12px' }}>
                <span style={{ fontSize: '20px', fontWeight: '700' }}>{r.name}</span>
                <span style={{ fontSize: '15px', color: '#A6B0B8' }}>{r.note}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                {r.parts.map((p, i) => (
                  <span key={i} data-tip={p.tip} tabIndex={p.tip ? 0 : undefined} className="part" title={p.tip ? undefined : p.name} style={{ height: '34px', display: 'flex', alignItems: 'center', gap: '6px', paddingRight: '6px', fontSize: '14px', fontWeight: '700', color: '#C2CAD1' }}><span className={p.pic} role="img" aria-label={p.name} style={{ width: p.w, height: '34px', borderRadius: '2px', backgroundPosition: p.pos }} />{p.cost}</span>
                ))}
              </div>
            </div>
            <span style={{ fontSize: '28px', fontWeight: '800' }}>{r.wr}</span>
          </div>
        ))}
        <h3 style={{ margin: '6px 0 0', fontSize: '18px', fontWeight: '700' }}>Broken if you can get it<span style={{ marginLeft: '14px', fontSize: '15px', fontWeight: '500', letterSpacing: '0', textTransform: 'none', color: '#A6B0B8' }}>{DATA.itemRuns ? '% win rate with it, at equal gold' : '% of runs won with it'}</span></h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: '12px' }}>
          {v.also.map((a, i) => (
            <span key={i} data-tip={a.tip} tabIndex={0} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' }}>
              <span className="si" role="img" aria-label={a.name} style={{ width: '72px', height: '52px', borderRadius: '2px', backgroundPosition: a.pos }} />
              <span style={{ fontSize: '17px', fontWeight: '800' }}>{a.wr}</span>
              <span aria-hidden="true" style={{ fontSize: '14px', fontWeight: '700', lineHeight: '1.1', textAlign: 'center', color: '#C2CAD1' }}>{a.name}</span>
            </span>
          ))}
        </div>
      </section>
      <section style={{ flex: '1.1 1 600px', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="m-tabs" style={{ alignSelf: 'flex-start', display: 'flex', flexWrap: 'wrap', borderRadius: '2px', fontSize: '16px', fontWeight: '700' }}>
          {v.tabs.map((t, i) => (
            <button key={i} className="slant" onClick={t.tap} aria-pressed={t.on} style={{ minHeight: '42px', padding: '0 24px', borderRadius: '2px', background: t.bg, color: t.fg }}>{t.label}</button>
          ))}
        </div>
        <p style={{ margin: '0', fontSize: '16px', lineHeight: '1.45', color: '#C2CAD1' }}>{v.tip}</p>
        <div style={{ flex: '1', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', alignContent: 'start' }}>
          {v.lists.map((l, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '0' }}>
              <h3 style={{ margin: '0', fontSize: '18px', fontWeight: '700' }}>{l.title}<span className="wl">{l.note}</span></h3>
              {l.rows.map((r, i) => (
                <div key={i} data-tip={r.tip} tabIndex={r.tip ? 0 : undefined} className="up" style={{ minHeight: '64px', boxSizing: 'border-box', padding: '7px 14px 7px 9px', borderRadius: '2px', display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', alignItems: 'center', gap: '12px' }}>
                  <span className={r.pic} aria-hidden="true" style={{ width: r.w, height: '48px', borderRadius: '2px', display: 'grid', placeItems: 'center', fontWeight: '800', backgroundPosition: r.pos }}>{r.num}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: '0' }}>
                    <span style={{ fontSize: '17px', fontWeight: '700', lineHeight: '1.2' }}>{r.name}</span>
                    <span className="gsub">{r.sub}</span>
                    <span className="withs">
                      {r.withs.map((i, i11) => (
                        <span key={i11} data-tip={i.tip} tabIndex={0} className="wchip"><span className="si" aria-hidden="true" style={{ backgroundPosition: i.pos }} />{i.name}</span>
                      ))}
                    </span>
                  </span>
                  <span style={{ fontSize: '22px', fontWeight: '800' }}>{r.wr}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
      <HoverCard render={tip => about(info, tip)} />
    </>
  )
}
