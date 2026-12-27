import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { JournalHeader, Footer } from './components/JournalHeader'
import { GameDetail } from './components/GameDetail'
import { GameShelf } from './components/GameShelf'
import { Journey, Album } from './components/Archive'
import { gameHref, assetUrl } from './lib/journal'
import { CaseArrival } from './components/CaseInspector'
import { articleIndex, collect, pageOf, hrefFor, labels, type Filters, type Page } from './lib/pages'
import type { JournalData, JournalGame } from './types'

type ReturnPlace = { inspectButton?: boolean; y: number; href?: string; anchor?: number; opened?: number[] }
type Navigation = { from?: Page; place?: ReturnPlace; photo?: boolean; inspect?: boolean }
const place = (): ReturnPlace => {
  const link = document.activeElement?.closest('a')
  const href = link?.getAttribute('href') ?? undefined
  const anchor = href && link ? [...document.links].indexOf(link as HTMLAnchorElement) : undefined
  const opened = [...document.querySelectorAll<HTMLDetailsElement>('.review-copy details')].flatMap(
    (item, i) => (item.open ? [i] : [])
  )
  return { y: window.scrollY, href, anchor, opened }
}
function restore({ inspectButton, y, href, anchor, opened = [] }: ReturnPlace) {
  // Expanded passages belong to this visit, never to a copied URL.
  document.querySelectorAll<HTMLDetailsElement>('.review-copy details').forEach((item, i) => {
    item.open = opened.includes(i)
  })
  let link = anchor != null ? document.links[anchor] : undefined
  if (href && link?.getAttribute('href') !== href)
    link = Array.from(document.links).find((item) => item.getAttribute('href') === href)
  if (inspectButton)
    document.querySelector<HTMLButtonElement>('.case-inspect')?.focus({ preventScroll: true })
  else link?.focus({ preventScroll: true })
  window.scrollTo({ top: y, behavior: 'instant' })
}
const getRoute = () => new URLSearchParams(location.hash.slice(1))
const stateOf = (): Navigation => history.state || {}

export default function App() {
  const [journal, setJournal] = useState<JournalData>({ games: [] })
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [route, setRoute] = useState(getRoute)
  const position = useRef<'open' | 'back' | 'stay'>('open')
  const view = pageOf(route)
  const selected = journal.games.find((game) => game.id === route.get('game'))
  const archive = useMemo(() => collect(journal.games), [journal])

  useEffect(() => {
    const ctl = new AbortController()
    const timer = window.setTimeout(() => ctl.abort('timeout'), 12000)
    fetch(assetUrl('journal-data.json'), { signal: ctl.signal })
      .then((response) => {
        if (!response.ok) throw new Error('加载失败')
        return response.json()
      })
      .then((payload: JournalData) => {
        if (
          !Array.isArray(payload.games) ||
          payload.games.some(
            (g) => !g.id || !g.title || !Array.isArray(g.notes) || !Array.isArray(g.categories)
          )
        )
          throw new Error('数据格式错误')
        setJournal(payload)
        setState('ready')
      })
      .catch(() => {
        if (ctl.signal.reason !== 'unmounted') setState('error')
      })
      .finally(() => clearTimeout(timer))
    const original = history.scrollRestoration
    history.scrollRestoration = 'manual'
    const onPop = () => {
      const next = stateOf()
      position.current = next.place ? 'back' : next.photo || next.inspect ? 'stay' : 'open'
      setRoute(getRoute())
    }
    window.addEventListener('popstate', onPop)
    return () => {
      clearTimeout(timer)
      ctl.abort('unmounted')
      history.scrollRestoration = original
      window.removeEventListener('popstate', onPop)
    }
  }, [])

  useLayoutEffect(() => {
    if (state !== 'ready') return
    document.title =
      (view === 'detail' ? selected?.title || '未找到游戏' : labels[view]) + ' · 蛋白的游戏快乐屋'
    const saved = stateOf().place
    if (position.current === 'back' && saved) restore(saved)
    else if (position.current === 'open') {
      window.scrollTo({ top: 0, behavior: 'instant' })
      const section = articleIndex(selected, route)
      const target = section >= 0 ? document.getElementById('review-' + section) : null
      if (target) {
        target.focus({ preventScroll: true })
        target.scrollIntoView()
      } else document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
    }
    position.current = 'stay'
  }, [route, view, state, selected])

  function go(href: string) {
    const previous = stateOf()
    const next = new URLSearchParams(href.slice(1))
    const from = pageOf(next) === 'detail' ? view : undefined
    const current = location.hash || '#shelf'
    if (href !== current) {
      const holding = document.querySelector<HTMLElement>('.case-inspector[open] .bench')?.dataset.holding
      const returnTo = getRoute()
      if (holding && returnTo.has('inspect')) returnTo.set('inspect', holding)
      const returnHref = holding ? '#' + returnTo : location.href
      history.replaceState({ ...previous, place: place() }, '', returnHref)
      history.pushState({ from }, '', href)
    }
    position.current = 'open'
    setRoute(next)
  }
  function follow(event: MouseEvent<HTMLElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    const anchor = (event.target as Element).closest('a')
    const href = anchor?.getAttribute('href')
    if (!href || !/^#(?:shelf|journey|album|game=)/.test(href) || anchor?.target) return
    event.preventDefault()
    anchor?.focus({ preventScroll: true })
    go(href)
  }
  function filter(changes: Filters) {
    const values = { ...Object.fromEntries(route), ...changes }
    delete values[view]
    const href = hrefFor(view, values)
    // A photo opened from the grid is one history step. Swiping between
    // photos replaces that step. Incoming links have no grid to pop back to.
    if (values.inspect && !route.has('inspect')) {
      history.replaceState({ ...stateOf(), place: { ...place(), inspectButton: true } }, '')
      history.pushState({ inspect: true, from: stateOf().from }, '', href)
    } else if (route.has('inspect') && !values.inspect && stateOf().inspect) {
      history.back()
      return
    } else if (values.photo && !route.has('photo')) {
      history.replaceState({ ...stateOf(), place: place() }, '')
      history.pushState({ photo: true, from: stateOf().from }, '', href)
    } else if (route.has('photo') && !values.photo && stateOf().photo) {
      history.back()
      return
    } else {
      history.replaceState({ ...stateOf(), place: undefined }, '', href)
    }
    position.current = 'stay'
    setRoute(getRoute())
  }
  const openGame = (game: JournalGame) => go(gameHref(game.id))
  const from = stateOf().from
  const back = () => (from ? history.back() : go('#shelf'))
  const indexed = { games: journal.games, route, filter }
  return (
    <div className="site-shell" onClick={follow}>
      <JournalHeader view={view} />
      <main>
        {state === 'loading' &&
          (route.has('inspect') && view === 'detail' ? (
            <CaseArrival />
          ) : (
            <div className="message" role="status">
              正在翻看游戏记录…
            </div>
          ))}
        {state === 'error' && (
          <div className="message" role="alert">
            游戏记录暂时没加载出来。<button onClick={() => location.reload()}>重新加载</button>
          </div>
        )}
        {state === 'ready' && (
          <>
            {view === 'shelf' && <GameShelf {...indexed} onOpen={openGame} />}
            {view === 'detail' && selected && (
              <GameDetail
                key={selected.id}
                game={selected}
                onBack={back}
                backTitle={from === 'detail' ? '上一盒' : labels[from || 'shelf']}
                games={journal.games}
                entries={archive.entries}
                inspecting={route.has('photo') ? null : route.get('inspect')}
                onInspect={(inspect) => filter({ inspect })}
                photo={route.get('photo')}
                onPhoto={(photo) => filter({ photo })}
              />
            )}
            {view === 'detail' && !selected && (
              <div className="message">
                <h1 tabIndex={-1}>没有找到这款游戏</h1>
                <a href="#shelf">返回游戏柜</a>
              </div>
            )}
            {view === 'journey' && <Journey {...indexed} entries={archive.entries} />}
            {view === 'album' && <Album {...indexed} photos={archive.photos} />}
          </>
        )}
      </main>
      <ReturnTop view={view} />
      <Footer />
    </div>
  )
}

function ReturnTop({ view }: { view: string }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const footer = document.querySelector('.foot')
    const update = () =>
      setVisible(
        window.scrollY > Math.max(innerHeight * 0.9, 630) &&
          (!footer || footer.getBoundingClientRect().top > innerHeight - 10)
      )
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [view])
  if (!visible) return null
  return (
    <button
      className="return-top"
      aria-label={view === 'detail' ? '回游戏盒' : '回到筛选'}
      onClick={() => {
        const filters = document.querySelector<HTMLElement>('.filters')
        if (filters) {
          filters.scrollIntoView()
          filters.querySelector<HTMLElement>('.tabs [aria-pressed=true]')?.focus({ preventScroll: true })
        } else {
          window.scrollTo(0, 0)
          document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
        }
      }}
    >
      ↑
    </button>
  )
}
