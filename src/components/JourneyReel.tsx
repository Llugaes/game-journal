import { useModal } from '../lib/useModal'
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { Entry } from '../lib/pages'
import { hrefFor } from '../lib/pages'
import { assetUrl, gameHref } from '../lib/journal'
import { useCaseArtwork } from '../lib/useCaseArtwork'
import '../reel.css'

function destination(entry: Entry) {
  const { game } = entry
  if (entry.kind === '截图') {
    const shot = entry.shots[0]
    if (shot)
      return { href: hrefFor('album', { for: game.id, day: entry.date, photo: shot.id }), text: '看这组截图' }
  }
  if (entry.kind === '评测')
    return {
      href: hrefFor('detail', { game: game.id, read: String(entry.index), post: entry.review.id || '' }),
      text: '读这篇评测',
    }
  return { href: gameHref(game.id), text: '打开游戏盒' }
}

function Frame({ entry, side }: { entry: Entry; side: 'left' | 'center' | 'right' }) {
  const art = useCaseArtwork(entry.game, 'jacket')
  const [shotFailed, setShotFailed] = useState(false)
  const shot = entry.kind === '截图' && !shotFailed ? entry.shots[0] : undefined
  const source = shot ? assetUrl(shot.src) : art.src
  return (
    <div className={'journey-reel-frame is-' + side} aria-hidden="true">
      <div className="journey-reel-perforation" />
      <div className="journey-reel-picture">
        {source ? (
          <img
            src={source}
            alt=""
            draggable={false}
            onError={shot ? () => setShotFailed(true) : art.onError}
          />
        ) : (
          <span className="journey-reel-placeholder">{entry.game.title}</span>
        )}
        <span className="journey-reel-picture-shine" />
      </div>
      <div className="journey-reel-perforation" />
    </div>
  )
}

function ReelDialog({ entries, close }: { entries: Entry[]; close: () => void }) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const lastTouch = useRef(-Infinity)
  const length = entries.length
  const currentIndex = Math.min(index, length - 1)
  const entry = entries[currentIndex]
  const move = (offset: number) =>
    setIndex((value) => (Math.min(value, length - 1) + offset + length) % length)
  useModal(dialog, closeButton)
  useEffect(() => {
    if (!playing || length < 2) return
    const timer = window.setInterval(
      () => setIndex((value) => (Math.min(value, length - 1) + 1) % length),
      5000
    )
    return () => window.clearInterval(timer)
  }, [playing, length])
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const pause = () => {
      if (media.matches || document.hidden) setPlaying(false)
    }
    media.addEventListener('change', pause)
    document.addEventListener('visibilitychange', pause)
    return () => {
      media.removeEventListener('change', pause)
      document.removeEventListener('visibilitychange', pause)
    }
  }, [])
  if (!entry) return null
  const copy =
    entry.kind === '截图'
      ? entry.shots[0]?.caption || entry.shots[0]?.title
      : entry.kind === '评测'
        ? entry.review.title || entry.game.summary
        : entry.note.title || entry.note.feeling
  const dest = destination(entry)
  const neighbours =
    length > 1
      ? [
          { entry: entries[(currentIndex - 1 + length) % length], side: 'left' as const },
          { entry: entries[(currentIndex + 1) % length], side: 'right' as const },
        ]
      : []
  function stepSide(e: MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    if (x > 0.19 && x < 0.81) return
    setPlaying(false)
    move(x < 0.5 ? -1 : 1)
  }
  function startDrag(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || length < 2) return
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  // Some touch-capable browsers also deliver a mouse drag without preceding
  // pointer events. Keep the two paths exclusive, including synthetic clicks.
  function startMouse(e: MouseEvent<HTMLDivElement>) {
    if (e.button !== 0 || length < 2 || drag.current || performance.now() - lastTouch.current < 700) return
    drag.current = { x: e.clientX, y: e.clientY, id: -1 }
  }
  function endDrag(e: MouseEvent<HTMLDivElement>, id: number) {
    const start = drag.current
    if (!start || start.id !== id) return
    drag.current = null
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      setPlaying(false)
      move(dx < 0 ? 1 : -1)
    } else if (Math.hypot(dx, dy) < 8) stepSide(e)
  }
  return (
    <dialog
      ref={dialog}
      className="journey-reel-dialog"
      aria-labelledby="journey-reel-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || length < 2) return
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          setPlaying(false)
          move(e.key === 'ArrowLeft' ? -1 : 1)
        }
      }}
    >
      <div className="journey-reel-theatre">
        <header className="journey-reel-header">
          <div>
            <span className="journey-reel-eyebrow">LLUGAES　/　BAY REEL</span>
            <h2 id="journey-reel-title">海湾放映机</h2>
          </div>
          <button
            ref={closeButton}
            type="button"
            className="journey-reel-close"
            onClick={close}
            aria-label="关闭放映机"
          >
            ×
          </button>
        </header>
        <div
          className="journey-reel-stage"
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={startDrag}
          onPointerUp={(e) => {
            if (e.pointerType !== 'mouse') lastTouch.current = performance.now()
            endDrag(e, e.pointerId)
          }}
          onMouseDown={startMouse}
          onMouseUp={(e) => endDrag(e, -1)}
          onMouseLeave={() => {
            if (drag.current?.id === -1) drag.current = null
          }}
          onPointerCancel={() => {
            drag.current = null
          }}
          onLostPointerCapture={() => {
            drag.current = null
          }}
        >
          <div className="journey-reel-glow" />
          {[...neighbours, { entry, side: 'center' as const }].map(({ entry: item, side }) => (
            <Frame
              key={(length < 3 ? side : 'frame') + ':' + entries.indexOf(item)}
              entry={item}
              side={side}
            />
          ))}
          <span className="journey-reel-edge edge-left" />
          <span className="journey-reel-edge edge-right" />
        </div>
        <div className="journey-reel-caption" aria-live={playing ? 'off' : 'polite'}>
          <div className="journey-reel-meta">
            <span>{entry.date ? entry.date.replaceAll('-', '.') : '日期未记'}</span>
            <span>{entry.kind}</span>
            <span>
              {String(currentIndex + 1).padStart(2, '0')} / {String(length).padStart(2, '0')}
            </span>
          </div>
          <h3>{entry.game.title}</h3>
          <p>
            {copy ||
              (entry.kind === '截图' ? entry.shots.length + ' 张截图' : entry.game.originalTitle || '')}
          </p>
          <a href={dest.href} onClick={close}>
            {dest.text} <span aria-hidden="true">↗</span>
          </a>
        </div>
        <footer className="journey-reel-controls">
          <button
            type="button"
            disabled={length < 2}
            onClick={() => {
              setPlaying(false)
              move(-1)
            }}
            aria-label="上一帧"
          >
            ← <span>上一帧</span>
          </button>
          <button
            type="button"
            disabled={length < 2}
            onClick={() => setPlaying((v) => !v)}
            aria-pressed={playing}
          >
            {playing ? 'Ⅱ 暂停放映' : '▷ 自动放映'}
          </button>
          <button
            type="button"
            disabled={length < 2}
            onClick={() => {
              setPlaying(false)
              move(1)
            }}
            aria-label="下一帧"
          >
            <span>下一帧</span> →
          </button>
        </footer>
        <p className="journey-reel-hint">左右方向键或拖动胶片切换 · 每帧停留 5 秒</p>
      </div>
    </dialog>
  )
}

export function JourneyReel({ entries }: { entries: Entry[] }) {
  const [open, setOpen] = useState(false)
  if (!entries.length) return null
  return (
    <>
      <button
        className="journey-reel-launch"
        type="button"
        aria-haspopup="dialog"
        onClick={(event) => {
          // WebKit leaves the previous search field focused on a mouse click.
          event.currentTarget.focus({ preventScroll: true })
          setOpen(true)
        }}
      >
        <span className="journey-reel-icon" aria-hidden="true">
          ◉
        </span>{' '}
        放映这一段
      </button>
      {open && <ReelDialog entries={entries} close={() => setOpen(false)} />}
    </>
  )
}
