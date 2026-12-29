import { useMemo } from 'react'
import { DATA_DATE } from './data.ts'
import { proof, useHistory } from './history.ts'
import { Logo } from './Logo.tsx'
import { Credits } from './pages/Credits.tsx'
import { Draft } from './pages/Draft.tsx'
import { Guide } from './pages/Guide.tsx'
import { History } from './pages/History.tsx'
import { Meta } from './pages/Meta.tsx'
import { Progress } from './pages/Progress.tsx'
import { Sheet } from './pages/Sheet.tsx'
import { type Page, useRoute } from './route.ts'
import { shown, useStore } from './store.ts'

const NAV: [Page, string][] = [['draft', 'Draft'], ['sheet', 'Cheat sheet'], ['guide', 'Guide'], ['meta', 'Meta'], ['progress', 'Progress'], ['history', 'History']]

export function App() {
  const [state, update] = useStore()
  const { page, tab, go } = useRoute()
  const history = useHistory(), { h } = history
  // only your own runs count. Friends' runs are never read here
  const mine = h.runs[h.me], proved = useMemo(() => proof(mine), [mine])
  const s = shown(state, proved)
  const open = (k: Page) => {
    // the Cheat sheet opens on your locked hero, whoever you looked up on the Guide
    if (k === 'sheet') update(q => ({ hero: q.you ?? q.hero }))
    go(k)
  }
  return (
    <div className="mw w2" style={{ minHeight: '900px', boxSizing: 'border-box', padding: '14px 40px 10px', background: 'radial-gradient(1000px 620px at 92% -4%, rgba(118,136,150,.62), rgba(60,72,82,0) 72%), linear-gradient(112deg, #0F1316 0%, #1A2025 48%, #2A333A 100%)', color: '#FFFFFF', fontFamily: "'Alegreya Sans', sans-serif", fontVariantNumeric: 'lining-nums', fontWeight: '500', display: 'flex', flexDirection: 'column', gap: '22px' }}>
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <defs>
          <symbol id="av0" viewBox="0 0 64 64">
          <rect width="64" height="64" fill="#3A464F" />
          <circle cx="32" cy="25" r="11" fill="#98A5AF" />
          <path d="M9 64c0-15 10-24 23-24s23 9 23 24z" fill="#98A5AF" />
        </symbol>
        </defs>
      </svg>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '14px' }}>
      <div className="m-brand" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 44px' }}>
        <Logo />
        <nav aria-label="Pages" className="m-nav caps" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 34px', fontWeight: '700', fontSize: '19px', letterSpacing: '.12em' }}>
          {NAV.map(([k, label]) => (
            <button key={k} onClick={() => open(k)} aria-current={k === page ? 'page' : undefined} style={{ minHeight: '44px', padding: '4px 2px', background: 'transparent', textTransform: 'uppercase', letterSpacing: '.12em', color: k === page ? '#FFFFFF' : '#B7C0C7', boxShadow: k === page ? 'inset 0 -3px 0 #FF6046' : 'none' }}>{label}</button>
          ))}
        </nav>
      </div>
      {page === 'draft' && (<button className="line caps" onClick={() => update({ team: [], role: '', you: null })} style={{ flex: 'none', whiteSpace: 'nowrap', minHeight: '46px', padding: '0 22px', fontWeight: '700', fontSize: '17px' }}>New run</button>)}
    </header>
      {page === 'draft' && <Draft s={s} update={update} go={go} />}
      {page === 'sheet' && <Sheet s={s} update={update} />}
      {page === 'guide' && <Guide s={s} update={update} />}
      {page === 'meta' && <Meta s={s} update={update} go={go} />}
      {page === 'progress' && <Progress s={s} tab={tab} update={update} go={go} proved={proved} linked={!!h.me} avatar={h.people.find(p => p.id === h.me)?.avatar ?? ''} />}
      {page === 'history' && <History store={history} />}
      {page === 'credits' && <Credits />}
      <footer style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '4px 20px', marginTop: '-8px', fontSize: '15px', color: '#A6B0B8' }}>
      <span>Fan-made. Not affiliated with Valve. Data from {DATA_DATE}.</span>
      <button onClick={() => go('credits')} style={{ minHeight: '36px', padding: '0 2px', background: 'transparent', fontWeight: '700', textDecoration: 'underline', textUnderlineOffset: '3px' }}>Credits and sources</button>
    </footer>
    </div>
  )
}
