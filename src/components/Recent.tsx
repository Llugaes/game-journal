import { useEffect, useState } from 'react'

type Activity = { platform: string; id: string; minutes: number; partial: boolean; stale: boolean }
type Feed = { version: number; day: string; recent: Activity[] }
const feed = 'https://raw.githubusercontent.com/Llugaes/Llugaes/main/docs/now.json'
let request: Promise<Feed | null> | undefined
async function activity(): Promise<Feed | null> {
  const response = await fetch(feed, { credentials: 'omit', signal: AbortSignal.timeout(6000) })
  if (!response.ok) return null
  const data: Feed = await response.json()
  if (data.version !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(data.day) || !Array.isArray(data.recent)) return null
  return data
}

export function Recent({ id }: { id: string }) {
  const [data, setData] = useState<Feed | null>(null)
  useEffect(() => {
    let active = true
    request ??= activity()
      .catch(() => null)
      .then((result) => {
        if (!result) request = undefined
        return result
      })
    void request.then((result) => {
      if (active) setData(result)
    })
    return () => {
      active = false
    }
  }, [])
  if (!data) return null
  const row = data.recent.find((item) => {
    if (!item || !['steam', 'switch', 'psn'].includes(item.platform) || typeof item.id !== 'string') return false
    const key = item.platform === 'psn' ? item.id.toLowerCase().replaceAll('_', '-') : item.id.toLowerCase()
    return !item.stale && item.platform + '-' + key === id
  })
  if (!row || !Number.isSafeInteger(row.minutes) || row.minutes <= 0) return null
  return (
    <a href="../#playing" className="recent-note">
      截至 {data.day}，近 14 天已记录 {(row.minutes / 60).toFixed(1)} 小时{row.partial && '（部分记录）'} ↗
    </a>
  )
}
