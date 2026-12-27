import { Insert } from './Insert'
import { useState } from 'react'
import { gameHref, platformOf, platforms, recordedDate, reviewsOf } from '../lib/journal'
import type { JournalGame } from '../types'
import { useCaseArtwork } from '../lib/useCaseArtwork'
import { PlatformBrand } from './PlatformBrand'
import { Icon } from './JournalHeader'

export function Cover({ game, eager = false }: { game: JournalGame; eager?: boolean }) {
  const art = useCaseArtwork(game, 'jacket')
  const platform = platformOf(game)
  const [shape, setShape] = useState('')
  return (
    <span className="jacket" data-case={platform} data-printed={art.printed || undefined} data-shape={shape}>
      {!art.printed && <PlatformBrand className="jacket-top" platform={platform} />}
      <span className="jacket-art">
        {art.src ? <span className="jacket-fallback">{game.title}</span> : <Insert game={game} />}
        {art.src && (
          <img
            src={art.src}
            alt=""
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            key={art.src}
            onLoad={(e) => {
              const img = e.currentTarget
              setShape(img.naturalWidth / img.naturalHeight > 0.84 && !art.printed ? 'wide' : 'portrait')
            }}
            onError={() => {
              setShape('')
              art.onError()
            }}
          />
        )}
      </span>
    </span>
  )
}

export function CaseLink({ game, compact, eager }: { game: JournalGame; compact: boolean; eager: boolean }) {
  const reviews = reviewsOf(game).length,
    count = game.screenshots?.length || 0
  const platform = platforms[platformOf(game)]
  const label = [game.title, platform, game.playtime, reviews && '有评测', count && count + ' 张截图']
    .filter(Boolean)
    .join(' · ')
  return (
    <li>
      <a className="case-link" href={gameHref(game.id)} aria-label={label} title={label}>
        <Cover game={game} eager={eager} />
        <div className="case-name">
          <strong>{game.title}</strong>
          {compact && <small>{game.originalTitle !== game.title ? game.originalTitle : ''}</small>}
        </div>
        {compact && (
          <>
            <span>{platform}</span>
            <time>{recordedDate(game)}</time>
            <span className="hours">{game.playtime}</span>
          </>
        )}
        {(!!reviews || !!count) && (
          <span className="case-flags" aria-hidden="true">
            {!!reviews && <Icon name="book" />}
            {!!count && <Icon name="camera" />}
          </span>
        )}
        {compact && <Icon name="right" />}
      </a>
    </li>
  )
}
