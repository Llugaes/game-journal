import type { JournalGame } from '../types'
import { assetUrl, platformOf, platforms, recordedDate, reviewsOf, scoresOf } from '../lib/journal'
import { hrefFor, type Entry } from '../lib/pages'
import { OtherEditions, MoreReading } from './Related'
import { studioOf } from '../lib/box-branding'
import { ScorePanel } from './ScorePanel'
import { GameCase } from './GameCase'
import { RecommendationBadge } from './RecommendationBadge'
import { ScreenshotViewer } from './ScreenshotViewer'
import { Icon } from './JournalHeader'
import { Reading } from './Reading'
import { Recent } from './Recent'
import { Share } from './Share'

function jump(id: string) {
  const target = document.getElementById(id)
  target?.focus({ preventScroll: true })
  target?.scrollIntoView({ block: 'start' })
}

type DetailProps = {
  game: JournalGame
  games: JournalGame[]
  entries: Entry[]
  onBack: () => void
  backTitle: string
  inspecting: string | null
  onInspect: (inspect: string) => void
  photo: string | null
  onPhoto: (id: string) => void
}
export function GameDetail({
  game,
  games,
  entries,
  onBack,
  backTitle,
  photo,
  onPhoto,
  inspecting,
  onInspect,
}: DetailProps) {
  const reviews = reviewsOf(game)
  const screenshots = game.screenshots || []
  const viewerIndex = screenshots.findIndex((shot) => shot.id === photo)
  const scores = scoresOf(game)
  const studio = studioOf(game)
  const platform = platformOf(game)
  const tags = game.categories.filter((tag) => tag !== platforms[platform])
  const hasPages = !!(reviews.length || screenshots.length || game.notes.length)
  const store =
    game.steamAppId && /^\d+$/.test(game.steamAppId)
      ? 'https://store.steampowered.com/app/' + game.steamAppId + '/'
      : ''
  // Already public on Steam. Keep only a link until imported and approved here.
  const external =
    !reviews.length &&
    ['steam-4115450', 'steam-2909400'].includes(game.id) &&
    game.steamAppId &&
    game.id === 'steam-' + game.steamAppId
      ? 'https://steamcommunity.com/profiles/76561198256716552/recommended/' + game.steamAppId + '/'
      : ''
  const headings = reviews.flatMap((review, i) =>
    review.format === 'markdown'
      ? Array.from(review.content.matchAll(/^##\s+([^\n]+)/gm), (match) => ({ title: match[1], i }))
      : []
  )
  return (
    <section className="game-detail">
      <div className="display-area">
        <div className="wrap">
          <div className="detail-ribbon">
            <button className="back-link" onClick={onBack}>
              <Icon name="left" />
              返回{backTitle}
            </button>
            {hasPages && (
              <a href={hrefFor('journey', { for: game.id })} className="text-link">
                这款游戏的游历 <Icon name="arrow" />
              </a>
            )}
          </div>
          <div className="case-display">
            <GameCase key={game.id} game={game} inspecting={inspecting} onInspect={onInspect} />
            <header className="detail-title">
              <div className="detail-kicker">
                {platforms[platform]}
                {studio && <span>{studio.name}</span>}
                {game.id.startsWith('psn-') && <span>{game.id.slice(4).toUpperCase()}</span>}
              </div>
              <h1 id="game-detail-title" tabIndex={-1}>
                {game.title}
              </h1>
              {game.originalTitle && game.originalTitle !== game.title && (
                <p className="original-title">{game.originalTitle}</p>
              )}
              {game.summary && <p className="detail-summary">{game.summary}</p>}
              <div className="detail-rating">
                {reviews[0]?.verdict && <RecommendationBadge verdict={reviews[0].verdict} compact />}
                {game.status && <span>{game.status}</span>}
                {tags.length > 0 && <span>{tags.join(' · ')}</span>}
              </div>
              <dl className="playtime">
                {game.playtime && (
                  <div>
                    <dt>入柜时长</dt>
                    <dd>{game.playtime}</dd>
                  </div>
                )}
                {recordedDate(game) && (
                  <div>
                    <dt>{game.lastPlayedAt ? '上次游玩记录' : '最近记录'}</dt>
                    <dd>{game.lastPlayedAt || recordedDate(game)}</dd>
                  </div>
                )}
              </dl>
              <Recent id={game.id} />
              <div className="detail-actions">
                {reviews.length > 0 && (
                  <button onClick={() => jump('review-0')}>
                    <Icon name="book" />
                    读评测
                  </button>
                )}
                {screenshots.length > 0 && (
                  <button className="gallery-jump" onClick={() => jump('screenshots')}>
                    <Icon name="camera" />
                    查看 {screenshots.length} 张截图
                  </button>
                )}
                {external && (
                  <a className="external-review" href={external} target="_blank" rel="noreferrer">
                    读我的 Steam 评测 <Icon name="out" />
                  </a>
                )}
                {store && (
                  <a href={store} target="_blank" rel="noreferrer">
                    Steam 商店 <Icon name="out" />
                  </a>
                )}
                <Share item={{ kind: '游戏盒', game }} />
              </div>
              <OtherEditions game={game} games={games} />
            </header>
          </div>
        </div>
      </div>
      {hasPages || scores.length ? (
        <div className={'wrap detail-layout' + (scores.length || headings.length ? '' : ' simple')}>
          <aside className="detail-aside">
            <ScorePanel scores={scores} />
            {headings.length > 1 && (
              <nav className="toc" aria-label="文章目录">
                <h3>文内目录</h3>
                {headings.map(({ title, i }, n) => (
                  <button
                    key={n}
                    onClick={() => {
                      const heading = [
                        ...document.querySelectorAll<HTMLElement>(
                          `#review-${i} .review-markdown :is(h2,summary)`
                        ),
                      ].find((el) => el.textContent === title)
                      heading?.scrollIntoView({ block: 'start' })
                    }}
                  >
                    {title}
                  </button>
                ))}
              </nav>
            )}
          </aside>
          <article>
            {reviews.map((review, index) => (
              <Reading
                key={review.id || index}
                game={game}
                review={review}
                index={index}
                multiple={reviews.length > 1}
              />
            ))}
            {screenshots.length > 0 && (
              <section className="screenshot-gallery" id="screenshots" tabIndex={-1}>
                <div className="section-top">
                  <h2>留下的画面</h2>
                  <a className="text-link" href={hrefFor('album', { for: game.id })}>
                    去相册 <Icon name="arrow" />
                  </a>
                </div>
                <div className="screenshot-grid">
                  {screenshots.map((shot, index) => (
                    <figure key={shot.id}>
                      <button
                        className="screenshot-open print"
                        onClick={() => onPhoto(shot.id)}
                        aria-label={`查看 ${game.title} 的第 ${index + 1} 张截图大图`}
                      >
                        <img
                          src={assetUrl(shot.src)}
                          alt={shot.caption || shot.title || game.title + ' 的游戏截图'}
                          width={shot.width}
                          height={shot.height}
                          loading="lazy"
                        />
                      </button>
                      <figcaption>
                        <div className="source-meta">
                          <time>{shot.date}</time>
                          {shot.source && (
                            <a href={shot.source.url} target="_blank" rel="noreferrer">
                              Steam 原图 ↗
                            </a>
                          )}
                        </div>
                        {shot.title && <h3>{shot.title}</h3>}
                        {shot.caption && shot.caption !== shot.title && <p>{shot.caption}</p>}
                        {shot.comments.map((comment) => (
                          <blockquote key={comment.id}>
                            <p>{comment.content}</p>
                            {comment.createdAt && <time>{comment.createdAt.slice(0, 10)}</time>}
                          </blockquote>
                        ))}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}
            {game.notes.length > 0 && (
              <section className="note-timeline">
                <h2>游玩随笔</h2>
                {game.notes
                  .slice()
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((note) => (
                    <article key={note.id}>
                      <time>{note.date}</time>
                      <h3>{note.title}</h3>
                      <p>{note.feeling}</p>
                      {note.moment && <blockquote>{note.moment}</blockquote>}
                    </article>
                  ))}
              </section>
            )}
            {reviews.length > 0 && <MoreReading game={game} entries={entries} />}
          </article>
        </div>
      ) : (
        <div className="wrap next-case">
          <a className="text-link" href={hrefFor('shelf', { platform })}>
            再看看 {platforms[platform]} 的游戏 <Icon name="arrow" />
          </a>
        </div>
      )}
      {viewerIndex >= 0 && (
        <ScreenshotViewer
          inCase
          photos={screenshots.map((shot) => ({ game, shot }))}
          initialIndex={viewerIndex}
          onChange={onPhoto}
          onClose={() => onPhoto('')}
        />
      )}
    </section>
  )
}
