import { useModal } from '../lib/useModal'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import '../postprint.css'
import type { Photo } from '../lib/pages'
import { assetUrl, gameHref, platforms, platformOf } from '../lib/journal'
import { Icon } from './JournalHeader'
import { Share } from './Share'

type Viewer = {
  photos: Photo[]
  initialIndex: number
  onClose: () => void
  onChange: (id: string) => void
  inCase?: boolean
}

export function ScreenshotViewer({ photos, initialIndex: index, onClose, onChange, inCase }: Viewer) {
  const closeButton = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const { game, shot } = photos[index]
  const [reversed, reverse] = useState('')
  const back = reversed === shot.id
  const lines = [
    ...new Set([shot.title, shot.caption, ...shot.comments.map((c) => c.content)].filter(Boolean)),
  ]
  const flip = () => {
    if (back && (document.activeElement as Element | null)?.closest('.memory-back'))
      dialog.current?.querySelector<HTMLButtonElement>('.print-flip')?.focus({ preventScroll: true })
    reverse(back ? '' : shot.id)
  }
  useLayoutEffect(() => {
    // On a key press the focused caption, share entry or note may be replaced.
    const node = dialog.current
    if (node?.open && !node.contains(document.activeElement)) node.focus({ preventScroll: true })
  }, [shot.id])
  const stamp = platforms[platformOf(game)]
  const move = (offset: number) => {
    const next = (index + offset + photos.length) % photos.length
    reverse('')
    onChange(photos[next].shot.id)
    dialog.current?.scrollTo(0, 0)
  }
  // Mobile browsers can suppress a synthetic click right after a fling.
  // Handle a single stationary tap and cancel only its synthetic click.
  useEffect(() => {
    const button = closeButton.current!
    let first: Touch | undefined
    function start(event: TouchEvent) {
      first = event.touches.length === 1 ? event.touches[0] : undefined
    }
    function end(event: TouchEvent) {
      const last = event.changedTouches[0]
      if (
        first &&
        last &&
        event.cancelable &&
        !event.touches.length &&
        Math.hypot(last.clientX - first.clientX, last.clientY - first.clientY) < 9
      ) {
        event.preventDefault()
        onClose()
      }
      first = undefined
    }
    button.addEventListener('touchstart', start, { passive: true })
    button.addEventListener('touchend', end, { passive: false })
    return () => {
      button.removeEventListener('touchstart', start)
      button.removeEventListener('touchend', end)
    }
  }, [onClose])
  useModal(dialog, closeButton)
  return (
    <dialog
      ref={dialog}
      className="photo-viewer"
      aria-label={`${game.title} · 截图浏览`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      onKeyDown={(event) => {
        if (event.defaultPrevented || (event.target as Element).closest('dialog') !== dialog.current) return
        if ((event.key === 'f' || event.key === 'F') && !event.metaKey && !event.ctrlKey && !event.altKey) {
          if (!event.repeat) flip()
          return
        }
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault()
          move(event.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <div className="viewer-shell">
        <header className="viewer-toolbar">
          <span>{game.title}</span>
          <span aria-live="polite">
            {index + 1} / {photos.length}
          </span>
          <button ref={closeButton} onClick={onClose} autoFocus aria-label="关闭截图预览">
            关闭　×
          </button>
        </header>
        <div
          className="viewer-image"
          data-side={back ? 'back' : 'front'}
          onTouchStart={(e) => {
            const t = e.touches[0]
            touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
          }}
          onTouchCancel={() => {
            touch.current = null
          }}
          onTouchEnd={(e) => {
            if (!touch.current || e.touches.length || (window.visualViewport?.scale ?? 1) > 1) return
            const t = e.changedTouches[0],
              dx = t.clientX - touch.current.x
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(t.clientY - touch.current.y) * 1.5)
              move(dx < 0 ? 1 : -1)
            touch.current = null
          }}
        >
          <div key={shot.src} className="memory-print">
            <img
              aria-hidden={back}
              key={shot.src}
              src={assetUrl(shot.src)}
              width={shot.width}
              height={shot.height}
              alt={shot.caption || shot.title || `${game.title} 的截图 ${index + 1}`}
            />
            <div className="memory-back" inert={!back} aria-hidden={!back}>
              <div className="print-letter">
                <div className="print-kicker">
                  Llugaes <i>✦</i> 游戏相册
                </div>
                <div className="print-message" tabIndex={back ? 0 : -1}>
                  <h3>{game.title}</h3>
                  {lines.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
                <div className="print-origin">
                  <time>{shot.date.replaceAll('-', '.')}</time>
                  <b>·</b>
                  {stamp}
                  {!inCase && <a href={gameHref(game.id)}>打开游戏盒 ↗</a>}
                </div>
              </div>
              <div className="print-mail" aria-hidden="true">
                <div className="stamp-pic">
                  <span style={{ backgroundImage: 'url("' + assetUrl(shot.src) + '")' }} />
                </div>
                <div className="stamp-seal">
                  <span style={{ backgroundImage: 'url("' + assetUrl('loft/danbai.svg') + '")' }} />
                </div>
                <div className="print-serial">{shot.id.toUpperCase()}</div>
                <span className="print-sign">蛋白的游戏快乐屋</span>
              </div>
            </div>
          </div>
        </div>
        <div className="viewer-controls">
          <button onClick={() => move(-1)} disabled={photos.length < 2}>
            <Icon name="left" />
            上一张
          </button>
          <div className="viewer-middle">
            <button className="print-flip" aria-pressed={back} onClick={flip} title="翻转照片（F）">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M10 3 3 5v14l7 2V3Zm4 0 7 2v14l-7 2M3 14c4 3 14 3 18 0m-3 0 3-1 1 3" />
              </svg>
              {back ? '看正面' : '翻到背面'}
            </button>
            <a href={assetUrl(shot.src)} target="_blank" rel="noreferrer">
              打开原图 ↗
            </a>
          </div>
          <button onClick={() => move(1)} disabled={photos.length < 2}>
            下一张
            <Icon name="right" />
          </button>
        </div>
        <div className="viewer-caption" key={shot.id}>
          <div className="source-meta">
            <time>{shot.date}</time>
            <Share key={shot.id} item={{ kind: '截图', game, shot }} />
            {!inCase && <a href={gameHref(game.id)}>打开游戏盒</a>}
            {shot.source && (
              <a href={shot.source.url} target="_blank" rel="noreferrer">
                Steam 原图 ↗
              </a>
            )}
          </div>
          {!back && shot.title && <h3>{shot.title}</h3>}
          {!back && shot.caption && shot.title !== shot.caption && <p>{shot.caption}</p>}
          {!back &&
            shot.comments.map((comment) => (
              <blockquote key={comment.id}>
                {comment.content}
                {comment.createdAt && <time> · {comment.createdAt.slice(0, 10)}</time>}
              </blockquote>
            ))}
        </div>
      </div>
    </dialog>
  )
}
