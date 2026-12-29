import { useEffect, useState } from 'react'
import { assetUrl } from './journal'
import type { JournalData } from '../types'

export function useJournal() {
  const [journal, setJournal] = useState<JournalData>({ games: [] })
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')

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
    return () => {
      clearTimeout(timer)
      ctl.abort('unmounted')
    }
  }, [])

  return { journal, state }
}
