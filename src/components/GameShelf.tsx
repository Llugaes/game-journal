import { useLayoutEffect, useMemo, useState, useRef, type MouseEvent } from 'react'
import type { JournalGame } from '../types'
import { assetUrl, gameHref, platformOf, platforms, recordedDate, scoresOf, reviewsOf } from '../lib/journal'
import { studioOf } from '../lib/box-branding'
import { spineTitle, spineTitleParts } from '../lib/spine-title'
import { useCaseArtwork } from '../lib/useCaseArtwork'
import spineFinishes from '../../data/spine-finishes.json'
import { PlatformBrand } from './PlatformBrand'
import { caseOverallScore, ShelfScore } from './ScorePanel'

import { normal, searchIndex, uniqueYears } from '../lib/pages'
import { Icon } from './JournalHeader'
import { Choice, Finder, Heading, NoMatches, Switcher, type IndexProps } from './Controls'
import { CaseLink } from './Jacket'

type ShelfProps = IndexProps & { onOpen: (game: JournalGame) => void }
const finishes = ['slate', 'moss', 'bone', 'wine', 'carbon', 'sky', 'olive', 'brick']
const arrangedFinishes: Readonly<Record<string, string>> = spineFinishes
const studioShortNames = new Map([
  ['S-GAME Studio', 'S-GAME'],
  ['Wube Software LTD.', 'Wube'],
  ['Insomniac Games', 'Insomniac'],
  ['Sucker Punch Productions', 'Sucker Punch'],
  ['Blizzard Entertainment, Inc.', 'Blizzard'],
  ['Obsidian Entertainment', 'Obsidian'],
  ['Ghost Ship Games', 'Ghost Ship'],
  ['CampFire Studio', 'CampFire'],
  ['SHIFT UP Corporation', 'SHIFT UP'],
  ['NeoBards Entertainment Ltd.', 'NeoBards'],
  ['Arrowhead Game Studios', 'Arrowhead'],
  ['BlueTwelve Studio', 'BlueTwelve'],
])

function titleText(text: string) {
  return spineTitleParts(text).map((part, index) => {
    if (part.kind === 'text') return part.text
    if (part.kind === 'colon')
      return (
        <svg className="spine-colon" key={index} viewBox="0 0 16 12" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="6" r="1.4" />
          <circle cx="11" cy="6" r="1.4" />
        </svg>
      )
    return (
      <span className="spine-number" data-stacked={part.kind === 'stacked' || undefined} key={index}>
        {part.text}
      </span>
    )
  })
}

function fitSpineText(shelf: HTMLElement) {
  let remaining = Array.from(shelf.querySelectorAll<HTMLElement>('.spine-title'))
  const range = document.createRange()
  for (const title of remaining) title.removeAttribute('data-wrap')

  for (let size = 16; size >= 7 && remaining.length; size--) {
    // Batch writes before reading layout. Keep a single column while it is still readable.
    for (const title of remaining) {
      if (size === 12) title.dataset.wrap = ''
      title.style.fontSize = `${size}px`
    }
    remaining = remaining.filter((title) => {
      range.selectNodeContents(title)
      const text = range.getBoundingClientRect()
      const face = title.parentElement!.getBoundingClientRect()
      return text.left < face.left || text.right > face.right || text.bottom > face.bottom - 2
    })
  }

  let studios = Array.from(shelf.querySelectorAll<HTMLElement>('.spine-studio > span'))
  for (const studio of studios) studio.removeAttribute('data-ellipsis')
  for (let size = 7; size >= 6 && studios.length; size -= 0.5) {
    for (const studio of studios) studio.style.fontSize = `${size}px`
    studios = studios.filter((studio) => studio.scrollWidth > studio.clientWidth)
  }
  for (const studio of studios) studio.dataset.ellipsis = ''
}

function GameSpine({ game, onOpen }: Pick<ShelfProps, 'onOpen'> & { game: JournalGame }) {
  const platform = platformOf(game)
  const date = recordedDate(game)
  const finish =
    arrangedFinishes[game.id] ??
    finishes[[...game.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % finishes.length]
  const studio = studioOf(game)
  const studioName = studio && (studioShortNames.get(studio.name) ?? studio.name)
  const scores = scoresOf(game)
  const score = caseOverallScore(scores)
  const scoreLabel = score
    ? `${score.label} ${score.value}${score.scale ? `/${score.scale}` : ' 分'}${score.qualifier || ''}`
    : scores.length
      ? '有分项评分'
      : ''
  const { name, version, qualifier, edition } = spineTitle(game.title, platform)
  const ordinal = /\s+the (?:1st|2nd|3rd)$/i.exec(name)
  const artwork = useCaseArtwork(game, 'spine')
  function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    onOpen(game)
  }
  return (
    <li className="cabinet-slot">
      <a
        className="game-spine"
        href={gameHref(game.id)}
        data-case={platform}
        data-finish={finish}
        title={[game.title, platforms[platform], studio?.name, date, scoreLabel].filter(Boolean).join(' / ')}
        aria-label={scoreLabel ? `${game.title}，${scoreLabel}` : game.title}
        onClick={open}
      >
        <span className="spine-shell">
          <PlatformBrand platform={platform} className="spine-cap" spine />
          <span className="spine-label">
            <span className="spine-face">
              {artwork.src && (
                <img
                  className="spine-artwork"
                  key={artwork.src}
                  src={artwork.src}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  onError={artwork.onError}
                />
              )}
              <span className="spine-title">
                {titleText(ordinal ? name.slice(0, ordinal.index) : name)}
                {ordinal && (
                  <>
                    {' '}
                    <small>{titleText(ordinal[0].trimStart())}</small>
                  </>
                )}
              </span>
            </span>
            <span className="spine-edition" aria-hidden="true">
              {version ? (
                <span className="spine-edition-tag">
                  {qualifier && <small>{qualifier}</small>}
                  <span>{version}</span>
                </span>
              ) : (
                edition && <span className="spine-edition-note">{edition}</span>
              )}
            </span>
            <span className="spine-studio" aria-hidden="true">
              {studio?.logo ? (
                <img src={assetUrl(`media/marks/${studio.logo}`)} alt="" loading="lazy" />
              ) : (
                studioName && <span>{studioName}</span>
              )}
            </span>
            <span className="spine-rating" aria-hidden="true">
              {scores.length > 0 && <ShelfScore score={score} />}
            </span>
          </span>
        </span>
      </a>
    </li>
  )
}

const styles = [
  ['grid', '封面'],
  ['spines', '盒脊'],
  ['list', '列表'],
]
function lastStyle() {
  try {
    return localStorage.getItem('loft-shelf-style') || 'grid'
  } catch {
    return 'grid'
  }
}

export function GameShelf({ games, route, filter, onOpen }: ShelfProps) {
  const cabinet = useRef<HTMLDivElement>(null)
  const [style, setStyle] = useState(lastStyle)
  const display = styles.some(([v]) => v === style) ? style : 'grid'
  const { q = '', platform = '', year = '', category = '', has = '' } = Object.fromEntries(route)
  const filtered = !!(q || platform || year || category || has)
  const clear = () => filter({ q: '', platform: '', category: '', year: '', has: '' })
  const catalog = useMemo(() => {
    const records = games.map((game) => ({
      game,
      date: recordedDate(game),
      text: searchIndex(game),
      plat: platformOf(game),
    }))
    return records.sort((a, b) => b.date.localeCompare(a.date))
  }, [games])
  const results = useMemo(() => {
    const years = new Map<string, JournalGame[]>()
    const needle = normal(q)
    const matches = catalog.filter(
      ({ game, date, text, plat }) =>
        (!year || date.startsWith(year)) &&
        (!platform || plat === platform) &&
        (!category || game.categories.includes(category)) &&
        (!needle || text.includes(needle)) &&
        (has !== 'reviews' || reviewsOf(game).length) &&
        (has !== 'screenshots' || game.screenshots?.length)
    )
    for (const { game, date } of matches) {
      const year = date.slice(0, 4)
      if (!years.has(year)) years.set(year, [])
      years.get(year)!.push(game)
    }
    return { years, matches }
  }, [catalog, year, platform, category, q, has])
  const available = Array.from(new Set(catalog.map((x) => x.plat)))
  const categories = [...new Set(games.flatMap((g) => g.categories))].filter(
    (c) => !available.some((k) => platforms[k] === c)
  )
  const years = uniqueYears(catalog.map((x) => x.date))
  const total = results.matches.length
  const reviewCount = games.reduce((sum, g) => sum + reviewsOf(g).length, 0)
  const shotCount = games.reduce((sum, g) => sum + (g.screenshots?.length || 0), 0)

  useLayoutEffect(() => {
    const shelf = cabinet.current
    if (!shelf || display !== 'spines') return
    fitSpineText(shelf)
    let active = true
    if (document.fonts.status === 'loading')
      void document.fonts.ready.then(() => {
        if (active) fitSpineText(shelf)
      })
    return () => {
      active = false
    }
  }, [results, display])

  return (
    <section className="shelf-page">
      <Heading title="我的游戏柜" type="shelf">
        <span>{games.length} 盒游戏</span>
        <a href="#journey&type=评测">{reviewCount} 篇评测</a>
        <a href="#album">{shotCount} 张截图</a>
      </Heading>
      <div className="wrap">
        <div className="filters">
          <Switcher
            label="收录内容"
            value={has}
            onChange={(has) => filter({ has })}
            items={[
              ['', '全部'],
              ['reviews', '有评测'],
              ['screenshots', '有截图'],
            ]}
          />
          <div className="filter-row">
            <Finder value={q} hint="搜游戏名或评测里的话" onChange={(q) => filter({ q })} />
            <Choice
              value={platform}
              label="全部平台"
              options={available.sort().map((k) => [k, platforms[k]] as [string, string])}
              onChange={(platform) => filter({ platform })}
            />
            <Choice value={year} label="全部年份" options={years} onChange={(year) => filter({ year })} />
            {!!categories.length && (
              <Choice
                value={category}
                label="全部分类"
                options={categories}
                onChange={(category) => filter({ category })}
              />
            )}
          </div>
          <div className="style-switch" role="group" aria-label="陈列方式">
            {styles.map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={display === key}
                title={label}
                aria-label={label}
                onClick={() => {
                  setStyle(key)
                  try {
                    localStorage.setItem('loft-shelf-style', key)
                  } catch {}
                }}
              >
                <Icon name={key} />
              </button>
            ))}
          </div>
        </div>
        <div className="shelf-info">
          <span role="status">{filtered ? `找到 ${total} 盒` : '按最近记录排列'}</span>
          {filtered && <button onClick={clear}>清除筛选 ×</button>}
          <button
            className="draw-one"
            disabled={!total}
            onClick={() => onOpen(results.matches[Math.floor(Math.random() * total)].game)}
          >
            <Icon name="shuffle" /> 随机抽一盒
          </button>
        </div>
        {!total && <NoMatches clear={clear} />}
        <div ref={cabinet} className={display === 'spines' && total ? 'game-cabinet' : 'cases mode-' + display}>
          {[...results.years].map(([year, items], index) => (
            <section
              key={year}
              className={display === 'spines' ? 'cabinet-year' : 'case-year'}
              aria-labelledby={'year-' + year}
            >
              <header className={display === 'spines' ? 'shelf-plaque' : 'year-head'}>
                <h2 id={'year-' + year}>{year || '未标日期'}</h2>
                <span>{items.length} 盒</span>
              </header>
              {display === 'spines' ? (
                <ul className="cabinet-row">
                  {items.map((game) => (
                    <GameSpine key={game.id} game={game} onOpen={onOpen} />
                  ))}
                </ul>
              ) : (
                <ul className="case-grid">
                  {items.map((game, i) => (
                    <CaseLink key={game.id} game={game} compact={display === 'list'} eager={!index && i < 6} />
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </section>
  )
}
