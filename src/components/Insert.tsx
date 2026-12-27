import { useState } from 'react'
import { assetUrl } from '../lib/journal'
import type { JournalGame } from '../types'
import discArt from '../../data/ps5-disc-artwork.json'

// A local printed insert, distinct from an official box scan. Use the existing
// disc art binding, without looking up another edition by title.
const logos: Readonly<Record<string, { name: string; tone?: string }>> = discArt
export function Insert({ game, disc = false }: { game: JournalGame; disc?: boolean }) {
  const [failed, setFailed] = useState(false)
  const spec = Object.hasOwn(logos, game.id) ? logos[game.id] : null
  const colors = ['indigo', 'amber', 'ruby', 'forest', 'lilac', 'blue']
  const stock =
    spec?.tone === 'light' ? 'ivory' : colors[[...game.id].reduce((n, c) => n + c.charCodeAt(0), 0) % colors.length]
  if (disc)
    return (
      <span className="insert record" data-paper={stock}>
        <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth=".65" aria-hidden="true">
          <circle cx="100" cy="100" r="96" />
          <circle cx="100" cy="100" r="93" opacity=".45" />
          <circle cx="100" cy="100" r="24" />
          <circle cx="100" cy="100" r="26" opacity=".45" />
          <path d="M75 29H92M108 29H125M100 20l2 7 6 2-6 2-2 7-2-7-6-2 6-2Z" />
          <path
            d="M0 140 25 108 35 116 49 112 84 140 103 118 128 135 146 106 151 111 170 86 199 123V200H0Z"
            fill="currentColor"
            fillOpacity=".12"
          />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d={`M0 ${82 + i * 6} Q55 ${156 + i * 2} 110 ${140 + i * 3} T210 ${133 + i}`}
              opacity={0.72 - i * 0.04}
            />
          ))}
        </svg>
        <b>{game.title}</b>
        <small>{game.id.replace(/^psn-/, '').toUpperCase()}</small>
      </span>
    )
  return (
    <span className="insert" data-paper={stock}>
      <svg
        className="insert-press"
        viewBox="0 0 180 270"
        preserveAspectRatio="none"
        fill="none"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path d="M9 9H171V261H9Z" strokeWidth=".75" />
        <path d="M90 17v25m-5-6h10M76 30h28" opacity=".66" strokeWidth=".7" />
        <circle cx="90" cy="30" r="8" strokeWidth=".8" />
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d={`M-5 ${182 + i * 7} C54 ${207 + i * 6},132 ${186 + i * 7},187 ${145 + i * 10}`}
            strokeWidth=".8"
            opacity={0.55 - i * 0.03}
          />
        ))}
        <path
          d="M-3 207 42 177 55 182 93 150 112 168 121 164 190 205V270H-3Z"
          fill="currentColor"
          fillOpacity=".1"
          strokeWidth=".9"
        />
        <path
          d="m2 224 64-43 8 6 20-12 34 26 23-5 33 20v55H2Z"
          fill="currentColor"
          fillOpacity=".11"
          strokeWidth=".6"
        />
      </svg>
      {spec && !failed ? (
        <img
          className="insert-logo"
          alt=""
          src={assetUrl('media/ps5-discs/' + spec.name + '.webp')}
          onError={() => setFailed(true)}
        />
      ) : (
        <b>{game.title}</b>
      )}
      <small>{game.id.replace(/^psn-/, '').toUpperCase()}</small>
    </span>
  )
}
