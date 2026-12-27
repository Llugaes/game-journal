import Markdown from 'react-markdown'
import { assetUrl } from '../lib/journal'
import type { JournalGame, JournalReview } from '../types'
import { Share } from './Share'
import { RecommendationBadge } from './RecommendationBadge'
import sizes from '../../data/review-sizes.json'

const imageSizes: Readonly<Record<string, number[]>> = sizes

function MarkdownCopy({ content }: { content: string }) {
  return (
    <Markdown
      skipHtml
      components={{
        img: ({ src, alt }) => {
          if (
            !src ||
            (!src.startsWith('https://') &&
              (!/^\/?(?:media|covers)\/[a-zA-Z0-9_./-]+$/.test(src) ||
                src.includes('..') ||
                src.includes('//')))
          )
            return null
          const [width, height] = imageSizes[src] || []
          return <img src={assetUrl(src)} width={width} height={height} alt={alt || ''} loading="lazy" />
        },
        a: ({ href, children }) => (
          <a href={href} target="_blank" rel="noreferrer">
            {children}
          </a>
        ),
      }}
    >
      {content}
    </Markdown>
  )
}

function Body({ review }: { review: JournalReview }) {
  const copy =
    review.title && review.content.startsWith(review.title + '\n')
      ? review.content.slice(review.title.length).trimStart()
      : review.content
  if (review.format !== 'markdown') {
    return (
      <div className="plain-review">
        {copy.split(/(\[spoiler\][\s\S]*?\[\/spoiler\])/gi).map((part, i) =>
          i % 2 ? (
            <details key={i}>
              <summary>下文有剧透，展开阅读</summary>
              {part.slice(9, -10)}
            </details>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </div>
    )
  }
  return (
    <div className="review-markdown">
      {copy.split(/(?=^##\s+)/m).map((section, i) => {
        const heading = /^##\s+([^\n]+)/.exec(section)?.[1]
        return heading?.includes('剧透') ? (
          <details className="spoiler" key={i}>
            <summary>{heading}</summary>
            <MarkdownCopy content={section.slice(section.indexOf('\n') + 1)} />
          </details>
        ) : (
          <MarkdownCopy key={i} content={section} />
        )
      })}
    </div>
  )
}

export function Reading({
  game,
  review,
  index,
  multiple,
}: {
  game: JournalGame
  review: JournalReview
  index: number
  multiple: boolean
}) {
  return (
    <section className="review-copy" id={'review-' + index} tabIndex={-1}>
      <h2>{review.title || '游戏评测'}</h2>
      <div className="source-meta">
        {review.edited && <span>在游记修订</span>}
        {review.postedAt && <time dateTime={review.postedAt}>{review.postedAt}</time>}
        {review.updatedAt && review.updatedAt !== review.postedAt && <span>更新于 {review.updatedAt}</span>}
        {review.playtimeAtReview && <span>评测时 {review.playtimeAtReview} 小时</span>}
        {review.source && (
          <a href={review.source.url} target="_blank" rel="noreferrer">
            {review.source.authorName} · Steam 原文 ↗
          </a>
        )}
        {multiple && <RecommendationBadge verdict={review.verdict} compact />}
        <Share item={{ kind: '评测', game, review, index }} />
      </div>
      <Body review={review} />
    </section>
  )
}
