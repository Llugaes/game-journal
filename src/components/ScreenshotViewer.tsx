import { useEffect, useRef } from 'react'
import type { Photo } from '../lib/pages'
import { assetUrl, gameHref } from '../lib/journal'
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
  const move = (offset: number) => {
    const next = (index + offset + photos.length) % photos.length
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
  useEffect(() => {
    const element = dialog.current!
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    element.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = overflow
      previous?.focus({ preventScroll: true })
    }
  }, [])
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
          <img
            key={shot.src}
            src={assetUrl(shot.src)}
            width={shot.width}
            height={shot.height}
            alt={shot.caption || shot.title || `${game.title} 的截图 ${index + 1}`}
          />
        </div>
        <div className="viewer-controls">
          <button onClick={() => move(-1)} disabled={photos.length < 2}>
            <Icon name="left" />
            上一张
          </button>
          <a href={assetUrl(shot.src)} target="_blank" rel="noreferrer">
            打开原图 ↗
          </a>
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
          {shot.title && <h3>{shot.title}</h3>}
          {shot.caption && shot.title !== shot.caption && <p>{shot.caption}</p>}
          {shot.comments.map((comment) => (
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
