import { Insert } from './Insert'
import { useState, useRef, type PointerEvent } from 'react'
import { CaseInspector } from './CaseInspector'
import type { JournalGame } from '../types'
import { assetUrl, platformOf } from '../lib/journal'
import { studioOf } from '../lib/box-branding'
import { useCaseArtwork } from '../lib/useCaseArtwork'
import { PlatformBrand } from './PlatformBrand'
import { Ps5DiscPrint } from './Ps5DiscPrint'
import sizes from '../../data/case-sizes.json'

const coverSizes: Readonly<Record<string, number[]>> = sizes
function coverRatio(src: string) {
  const root = assetUrl('media/')
  if (!src.startsWith(root)) return
  const file = 'media/' + src.slice(root.length)
  // Local Steam capsules are 2:3. Other artwork retains its own proportions.
  const dims = coverSizes[file] ?? (file.startsWith('media/jackets/') ? [2, 3] : null)
  return dims ? 'auto ' + dims[0] + ' / ' + dims[1] : undefined
}

export function GameCase({
  game,
  inspecting,
  onInspect,
}: {
  game: JournalGame
  inspecting: string | null
  onInspect: (mode: string) => void
}) {
  const [open, setOpen] = useState(true)
  const drag = useRef<{
    id: number
    x: number
    y: number
    active: boolean
    origin: number
    end: number
  } | null>(null)
  const block = useRef(false)
  const moving = (e: PointerEvent<HTMLButtonElement>) => {
    const start = drag.current
    if (!start || start.id !== e.pointerId) return
    const el = e.currentTarget
    const x = e.clientX - start.x,
      y = e.clientY - start.y
    if (!start.active) {
      if (Math.hypot(x, y) < 7) return
      if (Math.abs(y) > Math.abs(x)) {
        drag.current = null
        block.current = true
        return
      }
      start.active = true
      el.dataset.dragging = ''
    }
    start.end = Math.max(0, Math.min(1, start.origin + x / (el.offsetWidth * 0.48)))
    el.style.setProperty('--hinge', 180 * start.end + 'deg')
    el.style.setProperty('--grip', -25 * start.end + '%')
  }
  const release = (e: PointerEvent<HTMLButtonElement>, cancel = false) => {
    const start = drag.current
    if (!start || start.id !== e.pointerId) return
    drag.current = null
    if (!start.active) return
    block.current = true
    const el = e.currentTarget
    if (!cancel) {
      const distance = start.end - start.origin
      setOpen(Math.abs(distance) > 0.24 ? distance < 0 : start.origin === 0)
    }
    delete el.dataset.dragging
    el.style.removeProperty('--hinge')
    el.style.removeProperty('--grip')
  }
  const platform = platformOf(game)
  const nintendo = platform === 'switch' || platform === 'switch2'
  const media = nintendo || platform === 'vita' ? 'card' : 'disc'
  const stock = useCaseArtwork(game)
  const label = useCaseArtwork(game)
  const [faceFailed, setFaceFailed] = useState(false)
  const box = !faceFailed && game.boxCover ? assetUrl(game.boxCover) : undefined
  // Nintendo activity supplies a square menu icon. Keep it on the cartridge label.
  const face = box ?? (nintendo ? (!faceFailed && game.cover ? assetUrl(game.cover) : undefined) : stock.src)
  const studio = studioOf(game)
  const mediaArtwork = label.src && (
    <img className="case-media-art" key={label.src} src={label.src} alt="" onError={label.onError} />
  )

  return (
    <div className="case-stage">
      <button
        className="game-case"
        type="button"
        data-case={platform}
        aria-expanded={open}
        aria-label={open ? '合上游戏盒' : '打开游戏盒'}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          block.current = false
          const origin = open ? 0 : 1
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false, origin, end: origin }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={moving}
        onPointerUp={(e) => release(e)}
        onPointerCancel={(e) => release(e, true)}
        onLostPointerCapture={(e) => release(e, true)}
        onClick={(e) => {
          if (e.detail > 0 && block.current) {
            block.current = false
            return
          }
          setOpen(!open)
        }}
      >
        <div className="case-lid">
          <div className="case-front" aria-hidden="true">
            {face ? <img src={face} alt="" /> : <Insert game={game} />}
          </div>
          <div
            className={`case-cover${box ? ' case-cover--box' : !face ? ' case-cover--text' : ''}`}
            aria-hidden="true"
          >
            {!box && <PlatformBrand platform={platform} className="case-banner" />}
            {face && (
              <img
                key={face}
                src={face}
                style={{ aspectRatio: coverRatio(face) }}
                alt=""
                fetchPriority="high"
                onError={box || nintendo ? () => setFaceFailed(true) : stock.onError}
              />
            )}
            {!face && <Insert game={game} />}
            {face && !box && (
              <div className="case-cover-caption">
                <span className="case-cover-title">{game.title}</span>
                {studio?.logo && (
                  <img className="case-cover-studio" src={assetUrl(`media/marks/${studio.logo}`)} alt="" />
                )}
              </div>
            )}
          </div>
        </div>
        <div className={`case-tray case-tray--${media}`} aria-hidden="true">
          {media === 'card' && <span className="case-clips" />}
          <div className="case-recess">
            <div className={`case-media case-media--${media}`}>
              {media === 'card' && <PlatformBrand platform={platform} className="case-card-mark" />}
              {platform === 'ps5' ? (
                <Ps5DiscPrint game={game} artwork={mediaArtwork} studio={studio?.name} />
              ) : (
                mediaArtwork || (media === 'disc' && <Insert game={game} disc />)
              )}
            </div>
            {media === 'disc' && <span className="case-hub" />}
          </div>
        </div>
      </button>
      <div className="case-handle">
        <button type="button" className="case-switch" onClick={() => setOpen(!open)}>
          {open ? '合上游戏盒' : '打开游戏盒'}
        </button>
        <button
          type="button"
          className="case-inspect"
          onClick={() => onInspect(open ? 'open' : 'box')}
          aria-haspopup="dialog"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm-9 5 9 5 9-5m-9 5v10m-5-17 9 5v4" />
          </svg>
          拿起来看
        </button>
      </div>
      {(inspecting === 'open' || inspecting === 'box' || inspecting === 'media' || inspecting === 'leaf') && (
        <CaseInspector game={game} initial={inspecting} close={() => onInspect('')} />
      )}
    </div>
  )
}
