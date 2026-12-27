import { reviewsOf } from './journal'
import type { JournalGame, JournalReview, JournalScreenshot, JournalNote } from '../types'

export const labels = { shelf: '游戏柜', journey: '游历', album: '相册' } as const
export type IndexPage = keyof typeof labels
export type Page = IndexPage | 'detail'
export const pageOf = (params: URLSearchParams): Page =>
  params.has('game') ? 'detail' : params.has('journey') ? 'journey' : params.has('album') ? 'album' : 'shelf'
export type Filters = Record<string, string>
export type ChangeFilters = (filters: Filters) => void
export function hrefFor(page: Page, changes: Filters = {}) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(changes)) if (v) params.set(k, v)
  if (page === 'detail') return '#' + params
  return `#${page}${params.size ? '&' + params : ''}`
}
export const normal = (value: string) => value.normalize('NFKC').replaceAll('亰', '京').trim().toLocaleLowerCase()
export const searchIndex = (game: JournalGame) =>
  normal(
    [
      game.id,
      game.title,
      game.originalTitle,
      game.summary,
      ...game.categories,
      ...reviewsOf(game).flatMap((r) => [r.content, r.title]),
      ...game.notes.flatMap((n) => [n.title, n.feeling, n.moment]),
      ...(game.screenshots || []).flatMap((s) => [s.caption, s.title]),
    ].join(' ')
  )
export function uniqueYears(dates: string[]) {
  return [...new Set(dates.map((date) => date.slice(0, 4)).filter(Boolean))].sort().reverse()
}
export type Photo = { game: JournalGame; shot: JournalScreenshot }
export type Entry = { game: JournalGame; date: string } & (
  | { kind: '评测'; review: JournalReview; index: number }
  | { kind: '截图'; shots: JournalScreenshot[] }
  | { kind: '随笔'; note: JournalNote }
)

export function collect(games: JournalGame[]) {
  const entries: Entry[] = []
  const photos: Photo[] = []
  for (const game of games) {
    reviewsOf(game).forEach((review, index) => {
      if (review.content.trim())
        entries.push({ kind: '评测', game, date: review.postedAt?.slice(0, 10) || '', review, index })
    })
    game.notes.forEach((note) => entries.push({ kind: '随笔', game, date: note.date.slice(0, 10), note }))
    const days = new Map<string, JournalScreenshot[]>()
    for (const shot of game.screenshots || []) {
      photos.push({ game, shot })
      const date = shot.date.slice(0, 10)
      if (!days.has(date)) days.set(date, [])
      days.get(date)!.push(shot)
    }
    days.forEach((shots, date) => entries.push({ kind: '截图', game, date, shots }))
  }
  entries.sort((a, b) => b.date.localeCompare(a.date))
  photos.sort((a, b) => b.shot.date.localeCompare(a.shot.date))
  return { entries, photos }
}
