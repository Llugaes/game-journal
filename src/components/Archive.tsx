import { useMemo } from 'react'
import { JourneyReel } from './JourneyReel'
import { gameHref, assetUrl } from '../lib/journal'
import { hrefFor, normal, uniqueYears, type Photo, type Entry } from '../lib/pages'
import { Choice, Finder, Heading, NoMatches, Switcher, type IndexProps } from './Controls'
import { Icon } from './JournalHeader'
import { Cover } from './Jacket'
import { ScreenshotViewer } from './ScreenshotViewer'

function entryKey(item: Entry) {
  return (
    item.game.id +
    '-' +
    item.kind +
    '-' +
    (item.kind === '评测' ? item.index : item.kind === '截图' ? item.date : item.note.id)
  )
}

function Log({ entry }: { entry: Entry }) {
  const { game, date } = entry
  const imageEntry = entry.kind === '截图'
  const url = gameHref(game.id)
  const copy =
    entry.kind === '评测'
      ? game.summary || entry.review.title
      : entry.kind === '随笔'
        ? entry.note.title || entry.note.feeling
        : entry.shots.find((s) => s.caption)?.caption
  const href =
    entry.kind === '评测'
      ? url + '&read=' + entry.index
      : imageEntry
        ? hrefFor('album', { for: game.id, day: date, photo: entry.shots[0].id })
        : url
  return (
    <article className={`log-line${imageEntry ? ' log-photo' : ''}`}>
      <time className="date-stamp" dateTime={date}>
        {date ? date.slice(5, 10).replace('-', '.') : '—'}
      </time>
      <div className="log-inner">
        <div className="log-body">
          <div className="byline">
            <Icon name={imageEntry ? 'camera' : 'book'} />
            {entry.kind === '评测'
              ? entry.review.format === 'markdown'
                ? '长文'
                : entry.review.source?.platform === 'steam'
                  ? 'Steam 评测'
                  : '评测'
              : imageEntry
                ? '截图 · ' + entry.shots.length + ' 张'
                : entry.kind}
          </div>
          <h3>
            <a href={url}>{game.title}</a>
          </h3>
          {copy && <p>{copy}</p>}
          <a className="text-link" href={href}>
            {imageEntry ? '看这组图' : entry.kind === '评测' ? '读评测' : '读随笔'} <Icon name="arrow" />
          </a>
        </div>
        {imageEntry ? (
          <div className="film-strip">
            {entry.shots.slice(0, 3).map((shot, index) => (
              <a
                key={shot.id}
                href={hrefFor('album', { for: game.id, day: date, photo: shot.id })}
                aria-label={shot.caption || '查看截图 ' + (index + 1)}
              >
                <img loading="lazy" src={assetUrl(shot.src)} alt="" width={shot.width} height={shot.height} />
                {index === 2 && entry.shots.length > 3 && <span>+{entry.shots.length - 3}</span>}
              </a>
            ))}
          </div>
        ) : (
          <a className="log-box" aria-label={'打开' + game.title} href={url}>
            <Cover game={game} />
          </a>
        )}
      </div>
    </article>
  )
}

export function Journey({ games, route, filter, entries }: IndexProps & { entries: Entry[] }) {
  const { q = '', type = '', year = '', for: id = '' } = Object.fromEntries(route)
  const needle = normal(q)
  const byYear = new Map<string, Entry[]>()
  let count = 0
  for (const entry of entries) {
    if (
      (type && entry.kind !== type) ||
      (id && entry.game.id !== id) ||
      (year && !entry.date.startsWith(year))
    )
      continue
    const body =
      entry.kind === '评测'
        ? entry.review.content
        : entry.kind === '随笔'
          ? [entry.note.feeling, entry.note.title, entry.note.moment].join(' ')
          : entry.shots.map((s) => [s.caption, s.title].join(' ')).join(' ')
    if (needle && !normal([entry.game.title, entry.game.originalTitle, body].join(' ')).includes(needle))
      continue
    const key = entry.date.slice(0, 4)
    if (!byYear.has(key)) byYear.set(key, [])
    byYear.get(key)!.push(entry)
    count++
  }
  const game = games.find((g) => g.id === id)
  const clear = () => filter({ year: '', type: '', q: '', for: '' })
  const tabs: [string, string][] = [
    ['', '全部'],
    ['评测', '评测'],
    ['截图', '截图'],
  ]
  if (entries.some((e) => e.kind === '随笔')) tabs.push(['随笔', '随笔'])
  return (
    <section className="journey">
      <Heading title="游戏游历" type="journey">
        <span>按发表和截图日期排列</span>
      </Heading>
      <div className="wrap">
        <div className="filters">
          <Switcher label="记录类型" value={type} items={tabs} onChange={(type) => filter({ type })} />
          <div className="filter-row">
            <Finder value={q} hint="搜游戏、评测或图说" onChange={(q) => filter({ q })} />
            <Choice
              label="全部年份"
              value={year}
              options={uniqueYears(entries.map((e) => e.date))}
              onChange={(year) => filter({ year })}
            />
          </div>
        </div>
        <div className="journey-status">
          <div className="active-filter">
            {!!game && <a href={gameHref(game.id)}>{game.title} ↗</a>}
            {(!!id || !!q || !!year || !!type) && (
              <>
                <span role="status">{count} 条记录</span>
                <button onClick={clear}>清除筛选 ×</button>
              </>
            )}
          </div>
          <JourneyReel entries={[...byYear.values()].flat()} />
        </div>
        {!count && <NoMatches clear={clear} />}
        <div className="logs">
          {[...byYear].map(([year, items]) => (
            <section className="log-year" key={year}>
              <header>
                <h2>{year || '未标日期'}</h2>
                <span>{items.length} 条</span>
              </header>
              <div className="log-list">
                {items.map((entry) => (
                  <Log entry={entry} key={entryKey(entry)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Album({ route, filter, photos }: IndexProps & { photos: Photo[] }) {
  const { for: id = '', year = '', photo = '', caption = '', day = '' } = Object.fromEntries(route)
  const clear = () => filter({ for: '', year: '', photo: '', caption: '', day: '' })
  const games = useMemo(() => [...new Map(photos.map(({ game }) => [game.id, game.title]))], [photos])
  const matches = photos.filter(
    ({ game, shot }) =>
      (!day || shot.date.slice(0, 10) === day) &&
      (!id || game.id === id) &&
      (!year || shot.date.startsWith(year)) &&
      (!caption || shot.title || shot.caption)
  )
  const selected = photo ? matches.findIndex(({ shot }) => shot.id === photo) : -1
  return (
    <section className="album">
      <Heading title="游戏相册" type="album">
        <span>{photos.length} 张截图</span>
        <span>{games.length} 款游戏</span>
      </Heading>
      <div className="wrap">
        <div className="filters">
          <Switcher
            label="图片类型"
            value={caption}
            items={[
              ['', '全部'],
              ['yes', '有图说'],
            ]}
            onChange={(caption) => filter({ caption })}
          />
          <div className="filter-row">
            <Choice
              label="全部游戏"
              value={id}
              options={games}
              onChange={(id) => filter({ for: id, day: '' })}
            />
            <Choice
              label="全部年份"
              value={year}
              options={uniqueYears(photos.map((s) => s.shot.date))}
              onChange={(year) => filter({ year, day: '' })}
            />
          </div>
        </div>
        <div className="active-filter">
          <span role="status">
            {day && day + ' · '}
            {matches.length} 张 · 部分画面涉及剧情
          </span>
          {day && !!id && <button onClick={() => filter({ day: '' })}>这款游戏的全部截图</button>}
          {(!!id || !!year || !!caption || !!day) && <button onClick={clear}>清除筛选 ×</button>}
          {photo && selected < 0 && <button onClick={clear}>这张图不在当前相册，查看全部</button>}
        </div>
        {!matches.length && <NoMatches clear={clear} />}
        <div className="album-grid">
          {matches.map(({ game, shot }, i) => (
            <figure key={shot.id}>
              <button
                className="print"
                onClick={() => filter({ photo: shot.id })}
                aria-label={`查看 ${game.title} 第 ${i + 1} 张截图大图`}
              >
                <img
                  src={assetUrl(shot.src)}
                  alt={shot.caption || shot.title || game.title}
                  loading={i < 3 ? 'eager' : 'lazy'}
                  width={shot.width}
                  height={shot.height}
                />
              </button>
              <figcaption>
                <a href={gameHref(game.id)}>{game.title}</a>
                <time>{shot.date.replaceAll('-', '.')}</time>
              </figcaption>
              {(shot.caption || shot.title) && <p>{shot.caption || shot.title}</p>}
            </figure>
          ))}
        </div>
      </div>
      {selected >= 0 && (
        <ScreenshotViewer
          photos={matches}
          initialIndex={selected}
          onChange={(shot) => filter({ photo: shot })}
          onClose={() => filter({ photo: '' })}
        />
      )}
    </section>
  )
}
