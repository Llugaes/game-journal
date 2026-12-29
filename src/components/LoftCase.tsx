import { useCallback, useEffect, useLayoutEffect } from 'react'
import { useJournal } from '../lib/useJournal'
import { CaseArrival, CaseInspector, type ReportCaseEvent } from './CaseInspector'

// Only the same-origin room knows whether the visitor explicitly enabled
// motion with a reduced-motion OS preference, including when storage is blocked.
function followRoomMotion() {
  let room: HTMLElement
  try {
    if (parent === window || parent.location.origin !== location.origin) return
    room = parent.document.documentElement
  } catch {
    return
  }
  const root = document.documentElement
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const sync = () => {
    const motion = room.dataset.motion
    if (!room.hasAttribute('data-apartment') || (motion !== 'on' && motion !== 'off')) {
      delete root.dataset.loftMotion
      return
    }
    const play = motion === 'on' && (!reduce.matches || room.hasAttribute('data-motion-opt-in'))
    root.dataset.loftMotion = play ? 'on' : 'off'
  }
  const observer = new MutationObserver(sync)
  const start = () => {
    observer.observe(room, { attributeFilter: ['data-apartment', 'data-motion', 'data-motion-opt-in'] })
    reduce.addEventListener('change', sync)
    sync()
  }
  // Removing an iframe does not unmount its React tree. Detach from the
  // longer-lived parent on pagehide, and reconnect on a back/forward restore.
  const stop = () => {
    observer.disconnect()
    reduce.removeEventListener('change', sync)
    delete root.dataset.loftMotion
  }
  start()
  window.addEventListener('pageshow', start)
  window.addEventListener('pagehide', stop)
  return () => {
    window.removeEventListener('pageshow', start)
    window.removeEventListener('pagehide', stop)
    stop()
  }
}

export function LoftCase() {
  useLayoutEffect(followRoomMotion, [])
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
