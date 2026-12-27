import type { JournalGame } from '../types'
import { gameHref, platformOf, platforms, reviewsOf } from '../lib/journal'
import type { Entry } from '../lib/pages'
import { spineTitle } from '../lib/spine-title'
import editions from '../../data/editions.json'
import { Icon } from './JournalHeader'
import { Cover } from './Jacket'

function editionName(item: JournalGame, others: JournalGame[]) {
  const platform = platformOf(item)
  const { version, qualifier } = spineTitle(item.title, platform)
  const suffix = version
    ? (qualifier || '') + version
    : item.title.match(/(?:Complete Edition|GOTY Edition)$/i)?.[0] ||
      (others.some((g) => g.id !== item.id && platformOf(g) === platform && spineTitle(g.title).version)
        ? '正式版'
        : '')
  const number =
    item.id.startsWith('psn-') && others.some((g) => g.id !== item.id && platformOf(g) === platform)
      ? item.id.slice(4).toUpperCase()
      : ''
  return [platforms[platform], suffix, number].filter(Boolean).join(' · ')
}

export function OtherEditions({ game, games }: { game: JournalGame; games: JournalGame[] }) {
  const ids = editions.find((group) => group.includes(game.id))
  if (!ids) return null
  const group = games.filter((g) => ids.includes(g.id))
  if (group.length < 2) return null
  return (
    <nav className="editions" aria-label="同一作品的其他游戏盒">
      <span>{group.length === 2 ? '另一盒' : '同作收藏'}</span>
      <div>
        {group
          .filter((g) => g.id !== game.id)
          .map((item) => (
            <a
              href={gameHref(item.id)}
              key={item.id}
              title={[item.title, item.playtime].filter(Boolean).join(' · ')}
            >
              {editionName(item, group)}
              {reviewsOf(item).length > 0 && <Icon name="book" />}
              <Icon name="arrow" />
            </a>
          ))}
      </div>
    </nav>
  )
}

export function MoreReading({ game, entries }: { game: JournalGame; entries: Entry[] }) {
  const written = entries.filter((e): e is Extract<Entry, { kind: '评测' }> => e.kind === '评测' && !!e.date)
  const index = written.findIndex((e) => e.game.id === game.id)
  if (index < 0) return null
  const previous = written.slice(index + 1).find((e) => e.game.id !== game.id)
  const next = written
    .slice(0, index)
    .reverse()
    .find((e) => e.game.id !== game.id)
  if (!previous && !next) return null
  return (
    <nav className="more-reading" aria-label="按发表时间继续读评测">
      {[previous, next].map(
        (entry, i) =>
          entry && (
            <a key={entry.game.id + '-' + i} href={gameHref(entry.game.id) + '&read=' + entry.index}>
              <Cover game={entry.game} />
              <div>
                <small>
                  {i ? '后一篇' : '前一篇'}　<time>{entry.date.replaceAll('-', '.')}</time>
                </small>
                <strong>{entry.game.title}</strong>
              </div>
              <Icon name="arrow" />
            </a>
          )
      )}
    </nav>
  )
}
