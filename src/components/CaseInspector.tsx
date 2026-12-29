import { useModal } from '../lib/useModal'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { JournalGame } from '../types'
import { hrefFor } from '../lib/pages'
import { platformOf, platforms, assetUrl, reviewsOf } from '../lib/journal'
import { dimensions } from '../desk/state'
import { control, type Change, type Grip, type Showing } from '../desk/controls'
import type { Finish } from '../desk/load'
import '../desk/desk.css'

export type ReportCaseEvent = (...event: ['ready' | 'error' | 'close' | 'insert'] | ['photo' | 'read', string]) => void

export function CaseArrival() {
  return (
    <div className="case-arrival" role="status" aria-label="正在拿出游戏盒">
      <img className="case-token" src={assetUrl('loft/danbai-mark.webp')} alt="" />
    </div>
  )
}

export function CaseInspector({
  game,
  initial,
  close,
  embed,
}: {
  game: JournalGame
  initial: Showing
  close: () => void
  embed?: ReportCaseEvent
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const grip = useRef<Grip | null>(null)
  const [state, setState] = useState<Change>({
    angle: initial === 'box' ? 0 : 166,
    out: initial === 'leaf' || initial === 'media',
    leaf: initial === 'leaf',
    back: false,
    zoom: 100,
  })
  const [finish, setFinish] = useState<Finish>('loading')
  const [dock, setDock] = useState(false)
  const [reload, again] = useState(0)
  const platform = platformOf(game)
  const card = dimensions(platform).card
  const media = card ? '卡带' : '光盘'
  const firstShot = game.screenshots?.[0]
  const reviewIndex = reviewsOf(game).findIndex((r) => !!r.content.trim())
  const photo = firstShot ? hrefFor('album', { for: game.id, photo: firstShot.id }) : ''
  const story =
    reviewIndex < 0
      ? ''
      : hrefFor('detail', {
          game: game.id,
          read: String(reviewIndex),
          post: reviewsOf(game)[reviewIndex].id || '',
        })
  const closeOnAirClick = embed ? close : undefined
  useModal(dialog)
  useEffect(() => {
    const el = stage.current!
    const actions = control(el, initial, setState, closeOnAirClick)
    const connected = () => setDock(true)
    if (embed) el.addEventListener('loft:slot', connected)
    grip.current = actions
    let dispose: (() => void) | undefined
    let stopped = false
    setFinish('loading')
    import('../desk/load')
      .then((mod) => {
        if (stopped) return
        dispose = mod.setup(el, game, (lens, phase) => {
          actions.use(lens)
          setFinish(phase)
        })
      })
      .catch(() => {
        if (!stopped) setFinish('error')
      })
    return () => {
      stopped = true
      el.removeEventListener('loft:slot', connected)
      grip.current = null
      actions.dispose()
      dispose?.()
    }
  }, [game, initial, reload, closeOnAirClick, embed])
  const ready = finish !== 'error' && finish !== 'loading'
  const failed = finish === 'error'
  useEffect(() => {
    if (!embed) return
    if (failed) embed('error')
    if (ready) {
      // The controls and the first render of the lens must both be available.
      const frame = requestAnimationFrame(() => embed('ready'))
      return () => cancelAnimationFrame(frame)
    }
  }, [embed, failed, ready])

  function follow(e: MouseEvent<HTMLAnchorElement>, action: 'photo' | 'read', href: string) {
    if (!embed || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
    e.preventDefault()
    embed(action, href)
  }
  const closeLabel = state.out ? '收好合盖' : state.angle > 90 ? '合上盒子' : '打开盒子'
  const canInsert = embed && state.out && !state.leaf
  const transferable = dock && ready && (state.out || (state.angle > 90 && !state.back))
  const hint = state.leaf ? '按住夹页拖回客厅' : state.out
    ? '轻拖旋转，按住' + media + '拖进主机'
    : '轻点取出，按住' + media + '拖进主机'
  const mode = state.leaf
    ? '游历夹页'
    : finish === 'paper'
      ? '轻量展示'
      : finish === 'label'
        ? '纸质替封'
        : finish === 'scan'
          ? '扫描盘面'
          : '个人收藏'
  return (
    <dialog
      className="case-inspector"
      data-embed={embed ? 'loft' : undefined}
      ref={dialog}
      aria-label={game.title + ' · 拿起来看'}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.currentTarget === e.target) close()
      }}
    >
      <div
        className="bench"
        data-mode={finish}
        data-out={state.out}
        data-holding={state.leaf ? 'leaf' : state.out ? 'media' : state.angle < 90 ? 'box' : 'open'}
        style={embed ? undefined : ({ '--room': 'url("' + assetUrl('loft/shelf-small.webp') + '")' } as CSSProperties)}
      >
        <header>
          <div className="bench-title">
            <img alt="" width="39" height="36" src={assetUrl('loft/danbai-mark.webp')} />
            <div>
              <small>
                {platforms[platform]} <b>✦</b> {mode}
              </small>
              <h2>{game.title}</h2>
            </div>
          </div>
          <button type="button" className="bench-close" aria-label="放回游戏柜" onClick={close} autoFocus>
            ×
          </button>
        </header>
        <div className="bench-field">
          <div
            ref={stage}
            className="bench-stage"
            data-slot={dock ? '' : undefined}
            role="group"
            tabIndex={0}
            aria-label={'拖动旋转，方向键转动，空格开合，回车取放，P 抽出夹页，F 翻面，Home 复位' +
              (transferable ? '。' + hint : '')}
          />
          {finish === 'loading' && <CaseArrival />}
          {finish === 'error' && (
            <div className="bench-loading" role="alert">
              暂时拿不出这只盒子。<button onClick={() => again((i) => i + 1)}>再试一次</button>
            </div>
          )}
          {ready && (
            <div className="bench-tools">
              <button aria-label="放大" disabled={state.zoom >= 180} onClick={() => grip.current?.zoom(0.2)}>
                ＋
              </button>
              <button
                className="bench-reset"
                title="恢复初始角度与大小"
                onClick={() => grip.current?.reset()}
              >
                复位
              </button>
              <button aria-label="缩小" disabled={state.zoom <= 66} onClick={() => grip.current?.zoom(-0.2)}>
                −
              </button>
            </div>
          )}
        </div>
        <div className="bench-controls">
          <div className="bench-hint" aria-live="polite">
            {ready && !state.out && state.angle > 90 && !state.back ? (
              <button className="bench-extract" type="button" onClick={() => grip.current?.leaf()}>
                抽出夹页
              </button>
            ) : null}
            {transferable ? <span className="bench-pass">{hint}</span> : state.leaf
              ? '夹页上印着这次游历的记录'
              : !ready
                ? ''
                : state.out
                  ? card
                    ? '拖动旋转，翻到背面看金属触点'
                    : '拖动旋转，翻到盘底看反光'
                  : state.back
                    ? '这是盒背，翻回来可以开盒'
                    : state.angle > 90
                      ? '拖动盒盖开合，点' + media + '取出'
                      : '向左拖开盒盖，拖动空白处旋转'}
          </div>
          <div className="bench-row">
            {canInsert ? (
              <button type="button" className="bench-primary" onClick={() => embed('insert')} disabled={!ready}>
                放进主机
              </button>
            ) : (
              <button type="button" onClick={() => grip.current?.toggle()} disabled={!ready}>
                {closeLabel}
              </button>
            )}
            <button
              type="button"
              className={canInsert ? undefined : 'bench-primary'}
              onClick={() => grip.current?.take()}
              disabled={!ready}
            >
              {state.out ? '放回' : '取出'}
              {state.leaf ? '夹页' : media}
            </button>
            <button type="button" onClick={() => grip.current?.flip()} disabled={!ready}>
              {state.back ? '转回正面' : state.out && !state.leaf && !card ? '看看盘底' : '翻到背面'}
            </button>
          </div>
          <div className="bench-angle">
            {state.leaf && (
              <>
                {photo && (
                  <a href={photo} onClick={(e) => follow(e, 'photo', photo)}>
                    看这张截图 ↗
                  </a>
                )}
                {story && (
                  <a href={story} onClick={(e) => follow(e, 'read', story)}>
                    读评测 ↗
                  </a>
                )}
              </>
            )}
            {!state.out && (
              <label>
                盒盖
                <input
                  type="range"
                  aria-label="盒盖角度"
                  min="0"
                  max="180"
                  step="1"
                  value={state.angle}
                  onChange={(e) => grip.current?.hinge(Number(e.target.value), true)}
                  disabled={!ready}
                />
                <span>{state.angle}°</span>
              </label>
            )}
            {ready && (
              <button className="bench-spin" onClick={() => grip.current?.spin()}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 7c-4 1-6 2-6 5s5 5 10 5 10-2 10-5c0-2-3-4-7-5m3-3-4 3 4 3" />
                </svg>
                {state.out && !state.leaf && !card ? '拨一下' : '转一圈'}
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  )
}
