import { useState } from 'react'
import type { JournalGame } from '../types'
import { assetUrl } from './journal'
import jackets from '../../data/jackets.json'
import others from '../../data/other-covers.json'

const extra: Readonly<Record<string, { src: string }>> = others

const paths: Readonly<Record<string, string>> = jackets
export function localCover(game: JournalGame) {
  if (!game.caseCover) return
  try {
    const url = new URL(game.caseCover)
    const portrait =
      url.hostname.endsWith('.steamstatic.com') && Object.hasOwn(paths, game.id) && paths[game.id] === url.pathname
    const local = Object.hasOwn(extra, game.id) && extra[game.id].src === url.origin + url.pathname
    if (url.protocol === 'https:' && (portrait || local)) {
      return `media/jackets/${game.id}.webp`
    }
  } catch {
    /* Non-URL covers already live with the journal. */
  }
}

export function useCaseArtwork(game: JournalGame, surface: 'case' | 'spine' | 'jacket' = 'case') {
  const [index, setIndex] = useState(0)
  const portrait = localCover(game)
  // Retain PlayStation source URLs for attribution and future cache refresh.
  // Use the local insert immediately if an edition has no verified local art.
  const original =
    game.id.startsWith('psn-') && game.caseCover?.startsWith('https://image.api.playstation.com/')
      ? undefined
      : game.caseCover
  const candidates =
    surface === 'spine'
      ? [game.boxCover, game.cover, portrait, original]
      : [surface === 'jacket' ? game.boxCover : undefined, portrait, original, game.cover]
  const images = [...new Set(candidates)].filter((value): value is string => !!value)
  const image = images[index]
  return {
    src: image ? assetUrl(image) : undefined,
    printed: !!image && image === game.boxCover,
    onError: () => setIndex(index + 1),
  }
}
