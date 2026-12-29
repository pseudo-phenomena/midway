import { DATA, HEROES, iconAt, INDEX, itemAt, portraitAt, roles } from '../data.ts'
import { InfoCard } from '../hover.tsx'
import { HeroPicker, RoleTags } from '../parts.tsx'
import type { State, Update } from '../store.ts'

const SHADE = 'linear-gradient(rgba(0,0,0,.45), rgba(0,0,0,.45))'
const RING = '0 0 0 1px rgba(190,210,225,.16) inset, 0 3px 10px rgba(0,0,0,.45)'
// items are wide, souvenirs are round and augments are square
const ITEM = { pic: 'si', ar: '11 / 8', rad: '9px' }, SOUVENIR = { pic: 'sq', ar: '1 / 1', rad: '50%' }, AUGMENT = { pic: 'sq', ar: '1 / 1', rad: '3px' }
const WITH_PICTURE = { show: 'block', pad: '8px' }

export function sheetView(id: string) {
  const i = INDEX[id], h = HEROES[i]
  const item = ([k]: [string, ...unknown[]]) => ({ tip: 'i:' + k, ...ITEM, pos: itemAt(k), name: DATA.items[k][0], sub: '' })
  const souvenir = ([k]: [string, ...unknown[]]) => ({ tip: 's:' + k, ...SOUVENIR, pos: iconAt(DATA.souvenirs[k][1]), name: DATA.souvenirs[k][0], sub: '' })
  const extra = <T extends object>(x: T) => ({ ...x, ...WITH_PICTURE })
  // one card per ability, with the two upgrades winners took most
  const abilities = new Map<string, { icon: number; tops: string[] }>()
  for (const [name, ability, icon, , kind] of h.augments) {
    if (kind !== 0) continue
    const g = abilities.get(ability) ?? { icon, tops: [] }
    if (g.tops.length < 2 && !g.tops.includes(name)) g.tops.push(name)
    abilities.set(ability, g)
  }
  const cards = [...abilities].slice(0, 4), souvenirs = h.souvenirs.concat(h.moreSouvenirs)
  // the most taken upgrades that are not in a card above, whatever kind
  const left = h.augments
    .filter(([name, ability, , , kind]) => kind < 2 && name !== '+1 level' && !cards.some(([k, g]) => k === ability && g.tops.includes(name)))
    .sort((a, b) => b[3] - a[3]).slice(0, 4)
    .map(([name, ability, icon, , kind]) => kind
      ? { tip: 'a:' + [name, ability, kind].join('|'), name, sub: '', pic: '', show: 'none', pad: '14px', ar: '1 / 1', rad: '0', pos: '0 0' }
      : extra({ tip: 'a:' + [name, ability, kind].join('|'), ...AUGMENT, pos: iconAt(icon), name: name.replace(' and ', ', '), sub: ability.replace(/ \(.*\)/, '') }))
  return {
    name: h.name, roles: roles(h.roles), face: portraitAt(i),
    build: h.common.map(item),
    cols: [
      { title: 'Yoink if offered', rows: h.best.slice(0, 4).map(item), more: h.best.slice(4, 8).map(item).map(extra) },
      { title: 'Souvenirs', rows: souvenirs.slice(0, 4).map(souvenir), more: souvenirs.slice(4, 8).map(souvenir).map(extra) },
      { title: 'Augments', rows: cards.map(([name, g]) => ({ tip: 'a:' + g.tops.map(t => t + '|' + name + '|0').join('\n'), ...AUGMENT, pos: iconAt(g.icon), name: g.tops.join(', '), sub: name })), more: left }
    ]
  }
}

export function Sheet({ s, update }: { s: State; update: Update }) {
  const v = sheetView(s.hero)
  // with a hero locked in, changing it here changes your pick too
  const pick = (id: string) => update(q => q.you ? { hero: id, you: id, team: q.team.map(x => x === id ? null : x) } : { hero: id })
  return (
    <>
    <div style={{ flex: '1', containerType: 'inline-size', display: 'flex', flexDirection: 'column' }}>
    <div className="cstack" style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <section className="beam band sband" aria-label="Your hero">
        <span className="sh bp" aria-hidden="true" style={{ backgroundPosition: v.face }} />
        <div className="bt">
          <h1>
            <HeroPicker label="Hero" value={s.hero} name={v.name} onPick={pick} />
          </h1>
        </div>
        <RoleTags roles={v.roles} />
      </section>
      <section className="build" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h2 style={{ margin: '0', fontSize: '25px', fontWeight: '800', lineHeight: '1.1' }} className="keep">Normie build</h2>
        <div className="bgrid" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '10px' }}>
          {v.build.map((r, i) => (
            <div key={i} className="m-item up" style={{ backgroundImage: SHADE, position: 'relative', overflow: 'hidden', boxShadow: RING, minHeight: '66px', boxSizing: 'border-box', borderRadius: '2px', padding: '7px 8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span data-tip={r.tip} tabIndex={0} className="si" role="img" aria-label={r.name} style={{ position: 'relative', flex: 'none', height: 'clamp(44px, 3.4cqw, 62px)', aspectRatio: '11 / 8', borderRadius: '2px', backgroundPosition: r.pos }} />
              <span style={{ position: 'relative', minWidth: '0', fontSize: 'clamp(16px, 1.2cqw, 22px)', fontWeight: '700', lineHeight: '1.1' }}>{r.name}</span>
            </div>
          ))}
        </div>
      </section>
      <div className="cols" style={{ flex: '1', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '26px 32px' }}>
        {v.cols.map(c => (
          <section key={c.title} className="col" style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: '0' }}>
            <h2 style={{ margin: '0', fontSize: '25px', fontWeight: '800', lineHeight: '1.1' }} className="keep">{c.title}</h2>
            <div className="crows" style={{ flex: '1', display: 'grid', gridTemplateRows: 'repeat(4, 1fr)', gap: '10px' }}>
              {c.rows.map((r, i) => (
                <div key={i} className="crow up" style={{ backgroundImage: SHADE, position: 'relative', overflow: 'hidden', boxShadow: RING, minHeight: '74px', boxSizing: 'border-box', borderRadius: '2px', padding: '8px 18px 8px 12px', display: 'flex', alignItems: 'center', gap: '18px' }}>
                  <span data-tip={r.tip} tabIndex={0} className={r.pic} role="img" aria-label={r.name} style={{ position: 'relative', flex: 'none', height: 'clamp(58px, 4.3cqw, 72px)', aspectRatio: r.ar, borderRadius: r.rad, backgroundPosition: r.pos }} />
                  <span style={{ position: 'relative', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span style={{ fontSize: 'clamp(19px, 1.35cqw, 24px)', fontWeight: '700', lineHeight: '1.12' }}>{r.name}</span>
                    <span style={{ fontSize: 'clamp(14px, 1.05cqw, 19px)', fontWeight: '700', lineHeight: '1.15', color: '#A6B0B8' }}>{r.sub}</span>
                  </span>
                </div>
              ))}
            </div>
            <h3 style={{ margin: '2px 0 -4px', fontSize: '18px', fontWeight: '700', lineHeight: '1.1', color: '#C2CAD1' }}>As a treat</h3>
            <div className="chips" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
              {c.more.map((m, i) => (
                <span key={i} data-tip={m.tip} tabIndex={0} className="chip in" style={{ minHeight: 'clamp(44px, 3.2cqw, 50px)', boxSizing: 'border-box', borderRadius: '2px', padding: `5px 14px 5px ${m.pad}`, display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className={m.pic} aria-hidden="true" style={{ flex: 'none', display: m.show, height: 'clamp(34px, 2.5cqw, 40px)', aspectRatio: m.ar, borderRadius: m.rad, backgroundPosition: m.pos }} />
                  <span style={{ minWidth: '0', fontSize: 'clamp(15px, 1.12cqw, 20px)', fontWeight: '700', lineHeight: '1.1' }}>{m.name}{m.sub && (<span style={{ display: 'block', marginTop: '1px', fontSize: '13px', color: '#A6B0B8' }}>{m.sub}</span>)}</span>
                </span>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  </div>
    <InfoCard />
    </>
  )
}
