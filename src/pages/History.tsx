import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { gold, heroOf, INDEX, itemCell, pct, portraitAt } from '../data.ts'
import { friendId, type History as Saved, type HistoryStore, itemOf, type Person, type Run } from '../history.ts'
import { Face } from '../parts.tsx'

const SHARD_CELL = 68
const PER_PAGE = 10

const nameOf = (p?: Person) => p ? p.nick || 'ID ' + p.id : 'Nobody yet'
const whose = (n: string) => n + (/s$/i.test(n) ? '’' : '’s')
const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many)

/** "Today, 9:05 AM", "Yesterday, 11:30 PM" or "Sat, Dec 26". */
export function when(seconds: number, now = new Date()): string {
  const d = new Date(seconds * 1000), midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((midnight(now) - midnight(d)) / 86_400_000)
  if (days <= 1) return (days < 1 ? 'Today, ' : 'Yesterday, ') + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

interface Form { old: string; nick: string; fid: string; me: boolean; err: string; sure: boolean }
const blank = (me: boolean): Form => ({ old: '', nick: '', fid: '', me, err: '', sure: false })

function cards(runs: Run[]) {
  const won = runs.filter(r => r.win), min = (r: Run) => Math.round(r.seconds / 60)
  const best = [...new Set(runs.map(r => r.hero))].map(k => ({ k, w: won.filter(r => r.hero === k).length, n: runs.filter(r => r.hero === k).length })).sort((a, b) => b.w - a.w || a.n - b.n)[0]
  const none = { n: 'None yet', sub: 'Win one first' }
  return [
    { label: 'Runs', n: runs.length, sub: won.length + ' won' },
    { label: 'Win rate', n: pct(won.length / runs.length * 100), sub: 'All difficulties' },
    { label: 'Best hero', ...(won.length ? { n: best.w + ' of ' + best.n, sub: heroOf(best.k).name } : none) },
    { label: 'Average win', ...(won.length ? { n: Math.round(won.reduce((a, r) => a + min(r), 0) / won.length) + ' min', sub: 'Fastest ' + Math.min(...won.map(min)) + ' min' } : none) }
  ]
}

function rowView(r: Run, isNew: boolean, set?: () => void) {
  const waiting = r.gold === undefined
  return {
    id: r.id, run: r, set, name: heroOf(r.hero).name, pos: portraitAt(INDEX[r.hero]), when: when(r.at), res: r.win ? 'Won' : 'Lost', fg: r.win ? '#7ED957' : '#C2CAD1',
    a: Math.round(r.seconds / 60) + ' min, ' + plural(r.deaths, 'death', 'deaths'), b: r.gold ? gold(r.gold) + ' net worth' : '\u00a0',
    items: r.items.flatMap(k => { const i = itemOf(k); return i ? [{ name: i[0], pos: itemCell(i[1]) }] : [] }), mates: r.mates.map(k => ({ name: heroOf(k).name, pos: portraitAt(INDEX[k]) })),
    shardT: waiting ? 'Checking for Aghanim’s Shard' : r.shard ? 'Aghanim’s Shard' : 'No Aghanim’s Shard', shardP: itemCell(SHARD_CELL), shardO: waiting ? 0 : r.shard ? 1 : 0.3, shardF: r.shard ? 'none' : 'grayscale(1)',
    nu: isNew ? 'up new' : 'up'
  }
}

function RunRow({ r: { seen, gone, ...r } }: { r: ReturnType<typeof rowView> & { seen: () => void; gone: () => void } }) {
  const ref = useRef<HTMLDivElement>(null), calls = useRef({ seen, gone }), done = r.run.gold !== undefined
  useEffect(() => { calls.current = { seen, gone } })
  useEffect(() => {
    if (done || !ref.current) return
    const o = new IntersectionObserver(([e]) => e.isIntersecting ? calls.current.seen() : calls.current.gone())
    o.observe(ref.current)
    return () => o.disconnect()
  }, [done])
  return (
    <div ref={ref} className={r.nu} style={{ minHeight: '72px', boxSizing: 'border-box', borderRadius: '2px', padding: '9px 16px 9px 10px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 16px' }}>
      <span className="sh" aria-hidden="true" style={{ width: '96px', height: '54px', borderRadius: '2px', backgroundPosition: r.pos }} />
      <span style={{ flex: '1 1 130px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <span style={{ fontSize: '19px', fontWeight: '700' }}>{r.name}</span>
        <span style={{ fontSize: '15px', color: '#A6B0B8' }}>{r.when}</span>
      </span>
      <span style={{ width: '62px', fontSize: '19px', fontWeight: '800', color: r.fg }}>{r.res}</span>
      <span style={{ width: '146px', fontSize: '15px', lineHeight: '1.45', color: '#C2CAD1' }}>{r.a}<br />{r.b}</span>
      <span className="m-kit" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span className="m-kit6" style={{ width: '325px', display: 'flex', gap: '5px' }}>
          {r.items.map((i, n) => (
            <span key={n} className="si" role="img" aria-label={i.name} title={i.name} style={{ width: '50px', height: '37px', borderRadius: '2px', backgroundPosition: i.pos }} />
          ))}
        </span>
        <span className="in" role="img" aria-label={r.shardT} title={r.shardT} style={{ flex: 'none', width: '37px', height: '37px', borderRadius: '50%', overflow: 'hidden', display: 'flex', justifyContent: 'center' }}><span className="si" style={{ width: '50px', height: '37px', opacity: r.shardO, filter: r.shardF, backgroundPosition: r.shardP }} /></span>
      </span>
      <span className="m-mates" style={{ display: 'flex', gap: '5px' }}>
        {r.mates.map((m, n) => (
          <span key={n} className="sh" role="img" aria-label={m.name} title={m.name} style={{ width: '60px', height: '34px', borderRadius: '2px', backgroundPosition: m.pos }} />
        ))}
      </span>
      {r.set && (r.run.win
        ? <button className="in" onClick={r.set} aria-pressed={r.run.hard} style={{ width: '154px', minHeight: '44px', padding: '0 12px', borderRadius: '2px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '16px', fontWeight: '700', color: r.run.hard ? '#FFFFFF' : '#A6B0B8' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={r.run.hard ? '#7ED957' : '#75808A'} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}><circle cx="12" cy="12" r="10" />{r.run.hard && <path d="M7 12.5l3.5 3.5 6.5-7.5" />}</svg>
            5 or higher
          </button>
        : <span className="m-gap" style={{ width: '154px' }} />)}
    </div>
  )
}

interface FormView extends Form { title: string; can: boolean; warn: string; removeT: string; set: (u: Partial<Form>) => void; key: (e: KeyboardEvent) => void; save: () => void; cancel: () => void; remove: () => void }

function PersonForm({ f }: { f: FormView }) {
  return (
    <div className="form" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <h3 style={{ margin: '0', fontSize: '18px', fontWeight: '800', lineHeight: '1.1' }}>{f.title}</h3>
      <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '15px', fontWeight: '700', color: '#C2CAD1' }}>Nickname<input className="in" maxLength={24} value={f.nick} onChange={e => f.set({ nick: e.target.value })} onKeyDown={f.key} placeholder="Anything you like" /></label>
      <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '15px', fontWeight: '700', color: '#C2CAD1' }}>Steam friend ID<input className="in" inputMode="numeric" value={f.fid} onChange={e => f.set({ fid: e.target.value.replace(/\D/g, '') })} onKeyDown={f.key} placeholder="12345678" /></label>
      {f.err && (<span role="alert" style={{ fontSize: '15px', fontWeight: '700', color: '#FF8A75' }}>{f.err}</span>)}
      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '40px', fontSize: '16px', fontWeight: '700', cursor: 'pointer' }}><input type="checkbox" checked={f.me} onChange={e => f.set({ me: e.target.checked })} style={{ width: '20px', height: '20px', margin: '0', accentColor: '#FF6046' }} />This is me</label>
      {f.warn && (<span style={{ fontSize: '15px', lineHeight: '1.35', color: '#C2CAD1' }}>{f.warn}</span>)}
      <span style={{ display: 'flex', gap: '8px' }}>
        <button className="hot" onClick={f.save} style={{ minHeight: '44px', padding: '0 22px', fontSize: '16px', fontWeight: '700' }}>Save</button>
        {f.can && (<button onClick={f.cancel} style={{ minHeight: '44px', padding: '0 14px', background: 'transparent', fontSize: '16px', fontWeight: '700', color: '#C2CAD1' }}>Cancel</button>)}
        {f.old && (<button onClick={f.remove} style={{ minHeight: '44px', padding: '0 6px', marginLeft: 'auto', background: 'transparent', fontSize: '16px', fontWeight: '700', color: '#C2CAD1', textDecoration: 'underline', textUnderlineOffset: '3px' }}>{f.removeT}</button>)}
      </span>
    </div>
  )
}

export function History({ store }: { store: HistoryStore }) {
  const { h, setH, loading, status, setStatus, refresh, want, skip } = store
  const [list, setList] = useState(false)
  const [draft, setForm] = useState<Form | null>(null)
  const form = draft ?? (h.people.length ? null : blank(true))
  const cur = h.people.find(p => p.id === h.view), me = h.people.find(p => p.id === h.me), mine = !!cur && h.me === h.view
  const runs = h.runs[h.view] ?? [], wins = runs.filter(r => r.win), left = wins.filter(r => !r.hard).map(r => r.id), here = status.id === h.view ? status : null
  // what the last "mark every win" changed
  const [undo, setUndo] = useState<number[]>([]), undone = undo.filter(id => runs.some(r => r.id === id && r.hard))
  const box = useRef<HTMLElement>(null), runList = useRef<HTMLElement>(null)
  // a new person, or new runs at the top, starts on the first page again
  const from = h.view + ':' + (runs[0]?.id ?? ''), [at, setAt] = useState({ from, page: 0 })
  const pages = Math.max(1, Math.ceil(runs.length / PER_PAGE)), page = at.from === from ? Math.min(at.page, pages - 1) : 0
  const turn = (n: number) => { setAt({ from, page: page + n }); runList.current?.scrollIntoView() }

  // someone saved while OpenDota was down still loads the next time you look
  const never = !!cur && !h.runs[cur.id], busy = loading === h.view && !!cur
  useEffect(() => {
    if (never) void refresh(h.view, [])
  }, [never, h.view, refresh])
  useEffect(() => {
    if (draft && matchMedia('(hover:hover)').matches) box.current?.querySelector<HTMLInputElement>('.pop .form input')?.focus()
    // only when the form opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft === null])

  const put = (u: Partial<Saved>) => setH(q => ({ ...q, ...u }))
  const set = (u: Partial<Form>) => form && setForm({ ...form, err: '', ...u })
  const shut = () => { setList(false); setForm(null) }
  const edit = (p: Person | null) => setForm(p ? { old: p.id, nick: p.nick, fid: p.id, me: h.me === p.id, err: '', sure: false } : blank(!h.me))
  const drop = (id: string) => { const { [id]: _, ...rest } = h.runs; return rest }

  const save = () => {
    if (!form) return
    const nick = form.nick.trim(), typed = form.fid.trim(), id = friendId(typed), same = h.people.find(p => p.id === id && p.id !== form.old)
    if (!typed) return set({ err: 'Enter a friend ID.' })
    if (!id) return set({ err: 'That is not a friend ID. It is the number on your Dota profile.' })
    if (same) return set({ err: 'You already saved that ID as ' + nameOf(same) + '.' })
    const people = form.old ? h.people.map(p => p.id === form.old ? { ...p, id, nick, avatar: p.id === id ? p.avatar : '' } : p) : [...h.people, { id, nick, avatar: '' }]
    put({ people, runs: form.old && form.old !== id ? drop(form.old) : h.runs, me: form.me ? id : h.me === form.old ? '' : h.me, view: form.old && h.view !== form.old ? h.view : id })
    if (!form.old) setList(false)
    setForm(null)
  }
  const remove = () => {
    if (!form) return
    if (!form.sure) return set({ sure: true })
    const people = h.people.filter(p => p.id !== form.old), left = h.me === form.old ? '' : h.me
    put({ people, runs: drop(form.old), me: left, view: h.view === form.old ? left || people[0]?.id || '' : h.view })
    setForm(null)
    setList(people.length > 0)
  }
  // only your own runs can be marked
  const mark = (ids: number[], hard: boolean) => setH(q => ({ ...q, runs: { ...q.runs, [q.me]: (q.runs[q.me] ?? []).map(r => ids.includes(r.id) ? { ...r, hard } : r) } }))

  const formView: FormView | null = form && {
    ...form, can: h.people.length > 0, title: form.old ? 'Edit ' + nameOf(h.people.find(p => p.id === form.old)) : h.people.length ? 'Add someone' : 'Who are you?',
    warn: form.me && form.old !== h.me ? (me ? 'Progress will follow these runs instead of ' + whose(nameOf(me)) + '. Marks you made by hand stay.' : 'Progress will fill in from these runs.') : '',
    removeT: form.sure ? 'Really remove?' : 'Remove', set, key: e => { if (e.key === 'Enter') save() }, save, cancel: () => setForm(null), remove
  }
  const empty = busy ? 'Loading runs from OpenDota.'
    : here?.trouble === 'unknown' ? 'OpenDota does not know that ID. Check the number on the Dota profile.'
    : never ? here?.text + '.'
    : here && !here.trouble && !here.text ? 'No Midway runs yet.'
    : (mine ? 'No public runs to show. Turn' : 'No public runs to show. ' + nameOf(cur) + ' has to turn') + ' on Expose Public Match Data in Dota’s options.'
  const v = {
    arrow: cur ? 'block' : 'none', cur: { id: cur?.id ?? '', avatar: cur?.avatar ?? '' }, open: h.people.length > 0 && (list || !!form), showList: !form, form: formView, nobody: !h.people.length,
    private: !!cur && !runs.length && (!never || busy || !!here), some: runs.length > 0, privateT: empty,
    title: !cur || mine ? 'Your runs' : cur.nick ? whose(cur.nick) + ' runs' : 'Runs for ' + cur.id,
    note: !cur ? 'Add yourself to load them' : mine ? 'These fill in your Progress. Mark the wins on difficulty 5 or higher' : me ? 'Just looking. Your Progress stays as it is' : 'Just looking. Nobody is marked as you yet',
    sync: here?.text ?? '', pull: () => { if (cur && !loading) void refresh(cur.id, runs) }, pullO: loading ? 0.55 : 1,
    openList: () => { if (h.people.length) { setList(!list); setForm(null) } }, close: shut, esc: (e: KeyboardEvent) => { if (e.key === 'Escape') shut() }, add: () => edit(null),
    people: [...h.people].sort((a, b) => +(b.id === h.me) - +(a.id === h.me)).map(p => {
      const on = p.id === h.view, isMe = p.id === h.me
      return { id: p.id, name: nameOf(p), avatar: p.avatar, on, box: on ? 'hot' : 'up', sub: isMe ? 'You' : p.nick ? p.id : 'No nickname', subFg: isMe ? '#FF8A75' : '#A6B0B8', editT: 'Edit ' + nameOf(p), see: () => { put({ view: p.id }); shut(); if (!loading) setStatus({ id: '', text: '', trouble: '', added: [] }) }, edit: () => edit(p) }
    }),
    cards: runs.length ? cards(runs) : [],
    bulk: !mine || !wins.length ? null : left.length ? () => { setUndo(left); mark(left, true) } : undone.length ? () => { setUndo([]); mark(undone, false) } : null,
    bulkText: left.length ? 'Mark every win 5 or higher' : 'Undo',
    rows: runs.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map(r => ({ ...rowView(r, !!here?.added.includes(r.id), mine ? () => { setUndo([]); mark([r.id], !r.hard) } : undefined), seen: () => want(h.view, r), gone: () => skip(r) }))
  }
  return (
    <>
      {v.open && (<button onClick={v.close} aria-label="Close" tabIndex={-1} style={{ position: 'fixed', inset: '0', zIndex: '5', background: 'transparent', cursor: 'default' }} />)}
      <section ref={box} className="beam who band" aria-label="Whose runs" onKeyDown={v.esc}>
      <Face src={v.cur.avatar} />
      <div className="bt">
        <h1>
          <button onClick={v.openList} aria-expanded={v.open} style={{ padding: '0', background: 'transparent', display: 'flex', alignItems: 'center', gap: '12px', textTransform: 'uppercase', letterSpacing: '.05em' }}>
            {v.title}
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#C2CAD1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', display: v.arrow }}><path d="M5 9l7 7 7-7" /></svg>
          </button>
        </h1>
        <span className="bn">{v.note}</span>
        {v.open && (<div className="pop" style={{ position: 'absolute', left: '0', top: 'calc(100% + 14px)', width: '400px' }}>
            {v.showList && (<div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {v.people.map(p => (
                  <div key={p.id} className={`prow ${p.box}`} style={{ display: 'flex', alignItems: 'stretch', minHeight: '54px' }}>
                    <button onClick={p.see} aria-pressed={p.on} style={{ flex: '1', minWidth: '0', padding: '6px 4px 6px 10px', background: 'transparent', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <Face src={p.avatar} size="42px" />
                      <span style={{ minWidth: '0', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontSize: '17px', fontWeight: '700', lineHeight: '1.1' }}>{p.name}</span>
                        <span style={{ fontSize: '14px', lineHeight: '1.1', color: p.subFg }}>{p.sub}</span>
                      </span>
                    </button>
                    <button onClick={p.edit} aria-label={p.editT} title={p.editT} style={{ flex: 'none', width: '44px', display: 'grid', placeItems: 'center', background: 'transparent', color: '#C2CAD1' }}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5l3 3L8 19z" /></svg></button>
                  </div>
                ))}
                <button onClick={v.add} style={{ minHeight: '48px', padding: '0 14px', background: 'transparent', fontSize: '16px', fontWeight: '700', outline: '2px dashed #56616A', outlineOffset: '-2px', textAlign: 'center' }}>+ Add someone</button>
              </div>)}
            {v.form && <PersonForm f={v.form} />}
          </div>)}
      </div>
      {v.cur.id && (<span style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <span role="status" style={{ fontSize: '16px', fontWeight: '700', color: '#C2CAD1' }}>{v.sync}</span>
          <button className="line" onClick={v.pull} style={{ minHeight: '46px', padding: '0 22px', fontSize: '16px', fontWeight: '700', opacity: v.pullO }}>Refresh</button>
        </span>)}
    </section>
      {v.nobody && (<div className="up" style={{ maxWidth: '420px', boxSizing: 'border-box', padding: '20px 22px' }}>
        <PersonForm f={v.form!} />
      </div>)}
      {v.private && (<div className="up" style={{ padding: '26px 24px', fontSize: '17px', lineHeight: '1.4', color: '#C2CAD1' }}>{v.privateT}</div>)}
      {v.some && (<div className="m-two c4" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '20px' }}>
        {v.cards.map(c => (
          <div key={c.label} className="up" style={{ minHeight: '100px', boxSizing: 'border-box', borderRadius: '2px', padding: '14px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '6px' }}>
            <span style={{ fontSize: '16px', fontWeight: '700' }}>{c.label}</span>
            <span style={{ fontSize: '32px', fontWeight: '800', lineHeight: '1.05' }}>{c.n}</span>
            <span style={{ fontSize: '15px', color: '#A6B0B8' }}>{c.sub}</span>
          </div>
        ))}
      </div>)}
      {v.some && (<section ref={runList} style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <h2 style={{ margin: '0', fontSize: '24px', fontWeight: '700' }}>Runs</h2>
          {v.bulk && <button className="line" onClick={v.bulk} style={{ minHeight: '44px', padding: '0 18px', fontSize: '16px', fontWeight: '700' }}>{v.bulkText}</button>}
        </div>
        {v.rows.map(r => <RunRow key={r.id} r={r} />)}
        {pages > 1 && (
          <nav aria-label="Pages of runs" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '18px', paddingTop: '6px', fontSize: '16px', fontWeight: '700' }}>
            <button className="line" disabled={!page} onClick={() => turn(-1)} style={{ minHeight: '46px', width: '116px', textAlign: 'center', fontSize: '16px', fontWeight: '700' }}>Newer</button>
            <span role="status" style={{ minWidth: '110px', textAlign: 'center', color: '#C2CAD1' }}>Page {page + 1} of {pages}</span>
            <button className="line" disabled={page === pages - 1} onClick={() => turn(1)} style={{ minHeight: '46px', width: '116px', textAlign: 'center', fontSize: '16px', fontWeight: '700' }}>Older</button>
          </nav>
        )}
      </section>)}
    </>
  )
}
