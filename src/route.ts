import { useCallback, useEffect, useState } from 'react'

export type Page = 'draft' | 'sheet' | 'guide' | 'meta' | 'progress' | 'history' | 'credits'
export type ProgressTab = 'have' | 'beat' | 'ant' | 'sou' | 'pts' | 'ach'
export type Go = (page: Page, tab?: ProgressTab) => void

// The page lives in the address, so Back and reload work without a server.
const PAGES: Record<Page, string> = { draft: '', sheet: 'cheat-sheet', guide: 'guide', meta: 'meta', progress: 'progress', history: 'history', credits: 'credits' }
const TABS: Record<ProgressTab, string> = { have: 'heroes', beat: 'wins', ant: 'antiques', sou: 'souvenirs', pts: 'points', ach: 'achievements' }
const find = <K extends string>(names: Record<K, string>, name: string | undefined, other: K) => (Object.keys(names) as K[]).find(k => names[k] === name) ?? other

export function parseHash(hash: string): { page: Page; tab: ProgressTab } {
  const [page, tab] = hash.replace(/^#\/?/, '').split('/')
  return { page: find(PAGES, page, 'draft'), tab: find(TABS, tab, 'beat') }
}

export function useRoute() {
  const [route, setRoute] = useState(() => parseHash(location.hash))
  useEffect(() => {
    const read = () => setRoute(parseHash(location.hash))
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [])
  const go = useCallback<Go>((page, tab) => {
    const hash = '#/' + PAGES[page] + (tab ? '/' + TABS[tab] : '')
    if (tab && parseHash(location.hash).page === page) { history.replaceState(null, '', hash); setRoute(parseHash(hash)); return }
    location.hash = hash
    setRoute(parseHash(hash))
    scrollTo(0, 0)
  }, [])
  return { ...route, go }
}
