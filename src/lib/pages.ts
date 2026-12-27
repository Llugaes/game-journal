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
export const normal = (value: string) =>
  value.normalize('NFKC').replaceAll('亰', '京').trim().toLocaleLowerCase()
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
export type Keepsake = { game: JournalGame } & (
  | { kind: '游戏盒' }
  | { kind: '评测'; index: number; review: JournalReview }
  | { kind: '截图'; shot: JournalScreenshot }
)

// Use the public address even during a preview. Never forward search terms, filters,
// scroll offsets, open spoiler sections or other state from the reader's visit.
export function postcardUrl(item: Keepsake) {
  const base = 'https://llugaes.github.io/game-journal/'
  const game = item.game.id
  if (item.kind === '截图') return base + hrefFor('album', { for: game, photo: item.shot.id })
  if (item.kind === '评测')
    return base + hrefFor('detail', { game, read: String(item.index), post: item.review.id || '' })
  return base + hrefFor('detail', { game })
}
export function articleIndex(game: JournalGame | undefined, route: URLSearchParams) {
  if (!game) return -1
  const list = reviewsOf(game)
  const post = route.get('post')
  if (post) return list.findIndex((r) => r.id === post)
  const read = route.get('read')
  if (!read || !/^\d+$/.test(read) || Number(read) >= list.length) return -1
  return Number(read)
}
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
