import { useCallback, useEffect } from 'react'
import { useJournal } from '../lib/useJournal'
import { CaseArrival, CaseInspector, type ReportCaseEvent } from './CaseInspector'

export function LoftCase() {
  const route = new URLSearchParams(location.hash.slice(1))
  const gameId = route.get('game') || ''
  const inspect = route.get('inspect')
  const initial = inspect === 'media' || inspect === 'leaf' ? inspect : 'open'
  const { journal, state } = useJournal()
  const game = journal.games.find((item) => item.id === gameId)
  const report = useCallback<ReportCaseEvent>(
    (...[action, href]) => {
      parent.postMessage({ type: 'loft:case', action, gameId, ...(href ? { href } : {}) }, location.origin)
    },
    [gameId]
  )
  const close = useCallback(() => report('close'), [report])

  useEffect(() => {
    if (state === 'error' || (state === 'ready' && !game)) report('error')
  }, [game, report, state])

  useEffect(() => {
    if (game) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close, game])

  if (state === 'loading') {
    return <div className="loft-case-loading" onClick={close}><CaseArrival /></div>
  }
  if (!game) return null
  return <CaseInspector game={game} initial={initial} close={close} embed={report} />
}
