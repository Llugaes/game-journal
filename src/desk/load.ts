import type { JournalGame } from '../types'
import { prints } from './prints'
import { paperLens } from './paper'
import type { Lens } from './state'

export type Finish = 'scan' | 'print' | 'paper' | 'label' | 'error' | 'loading'
export function setup(
  mount: HTMLDivElement,
  game: JournalGame,
  notify: (lens: Lens | null, state: Finish) => void
) {
  const controller = new AbortController()
  const signal = controller.signal
  let active: Lens | undefined
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  const engine = ctx ? import('./model').catch(() => null) : null
  async function build() {
    const art = await prints(game, signal)
    const binary = await engine
    if (signal.aborted) return
    function downgrade() {
      if (signal.aborted) return
      active?.dispose()
      // A chunk or renderer may have failed before a disposable lens existed.
      if (!active && ctx && !ctx.isContextLost()) ctx.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
      active = paperLens(mount, art)
      notify(active, 'paper')
    }
    if (ctx && binary && !ctx.isContextLost()) {
      try {
        mount.append(canvas)
        active = binary.createModel(canvas, art, ctx, downgrade)
        notify(active, !art.hasArt ? 'label' : art.scanned ? 'scan' : 'print')
      } catch {
        downgrade()
      }
    } else downgrade()
  }
  build().catch(() => {
    if (!signal.aborted) notify(null, 'error')
  })
  return () => {
    controller.abort()
    active?.dispose()
    if (!active && ctx && !ctx.isContextLost()) ctx.getExtension('WEBGL_lose_context')?.loseContext()
    canvas.remove()
  }
}
