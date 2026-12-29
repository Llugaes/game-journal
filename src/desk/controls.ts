import { approach, clamp, focusLeaf, focusMedia, rest, type Hit, type Lens, type Pose } from './state'

export type Showing = 'open' | 'box' | 'media' | 'leaf'
export type Change = { angle: number; out: boolean; leaf: boolean; back: boolean; zoom: number }
export function control(stage: HTMLElement, initial: Showing, update: (s: Change) => void, onAirClick?: () => void) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const silent = () => {
    const { loftMotion, motion } = document.documentElement.dataset
    return loftMotion ? loftMotion === 'off' : reduce.matches || motion === 'off'
  }
  let target =
    initial === 'leaf' ? focusLeaf() : initial === 'media' ? focusMedia() : rest(initial === 'box' ? 0 : 166)
  let current = {
    ...target,
    yaw: initial === 'open' ? 21 : target.yaw - 21,
    zoom: initial === 'open' ? 0.64 : 0.86,
    angle: initial === 'open' ? 0 : target.angle,
  }
  let entrance = initial === 'open'
  const startPose = current
  let age = 0
  let lens: Lens | null = null,
    last = 0,
    raf = 0
  let drag: { x: number; y: number; id: number; hit: Hit; mode?: 'move' | 'lid'; from: Pose } | undefined
  const buttons = () =>
    update({
      angle: Math.round(target.angle),
      out: !!target.lift,
      leaf: target.lift < 0,
      back: Math.cos((target.yaw * Math.PI) / 180) < 0,
      zoom: Math.round(target.zoom * 100),
    })
  const redraw = () => {
    if (lens && !raf && !document.hidden) raf = requestAnimationFrame(render)
  }
  function render(t: number) {
    raf = 0
    if (!lens || document.hidden) return
    const delta = last ? Math.min(0.095, (t - last) / 1000) : 1 / 60
    let moving: boolean
    if (entrance && !silent()) {
      // Lift the closed box into view before the front cover swings out.
      age += delta
      const travel = clamp(age / 0.63, 0, 1)
      const arc = clamp((age - 0.17) / 0.64, 0, 1)
      const lift = 1 - (1 - travel) ** 3
      current = {
        ...target,
        yaw: startPose.yaw + (target.yaw - startPose.yaw) * lift,
        zoom: startPose.zoom + (target.zoom - startPose.zoom) * lift,
        angle: target.angle * arc * arc * (3 - 2 * arc),
      }
      entrance = arc < 1
      moving = entrance
    } else {
      entrance = false
      const next = approach(current, target, delta, silent())
      current = next.out
      moving = next.moving
    }
    lens.paint(current)
    stage.dataset.settled = String(!moving)
    last = moving ? t : 0
    if (moving) redraw()
  }
  const set = (props: Partial<Pose>, immediate = false) => {
    if (props.yaw !== undefined && (props.lift !== undefined || props.angle !== undefined) && !immediate) {
      // Return by the short arc, even after many full turns.
      props.yaw += 360 * Math.round((current.yaw - props.yaw) / 360)
      if (props.spin === 0) props.spin = 360 * Math.round(current.spin / 360)
    }
    entrance = false
    target = { ...target, ...props }
    if (immediate) current = { ...current, ...props }
    stage.dataset.settled = 'false'
    buttons()
    redraw()
  }
  const reset = () => set(target.lift < 0 ? focusLeaf() : target.lift ? focusMedia() : rest(target.angle))
  const hinge = (degree: number, direct = false) => {
    if (target.lift && direct) return
    const angle = clamp(degree, 0, 180)
    if (direct) set({ angle }, true)
    else set(rest(angle))
  }
  const toggle = () => hinge(target.angle > 90 ? 0 : 180)
  const leaf = () => set(target.lift ? rest(174) : focusLeaf())
  const take = () => set(target.lift ? rest(174) : focusMedia())
  const flip = () => {
    const nearest = Math.round(target.yaw / 180)
    set({
      yaw:
        (nearest % 2 === 0 ? nearest + 1 : nearest - 1) * 180 +
        (target.lift ? -12 : target.angle > 90 ? -9 : 12),
      roll: 0,
      pitch: 6,
    })
  }
  const zoom = (by: number) => set({ zoom: clamp(target.zoom + by, 0.66, 1.8) })
  const spin = () => {
    if (silent()) return
    if (target.lift > 0) set({ spin: target.spin + 360 })
    else set({ yaw: target.yaw + 360 })
  }
  const point = (e: PointerEvent) => {
    const b = stage.getBoundingClientRect()
    return lens?.hit((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height) || 'air'
  }
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || (!lens && !onAirClick)) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, hit: point(e), from: { ...target } }
    stage.setPointerCapture(e.pointerId)
    stage.classList.add('is-held')
  }
  const move = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    const pixels = Math.max(220, Math.min(stage.clientWidth, stage.clientHeight))
    if (!drag.mode) {
      if (Math.hypot(dx, dy) < 5) return
      const grip = drag.hit === 'lid' || drag.hit === 'leaf'
      const forward = Math.cos((drag.from.yaw * Math.PI) / 180) > 0.32
      const toward = drag.from.angle < 30 ? dx < 0 : drag.from.angle > 150 ? dx > 0 : true
      drag.mode =
        grip && forward && toward && !target.lift && Math.abs(dx) > 1.35 * Math.abs(dy) ? 'lid' : 'move'
    }
    if (!lens) return
    const from = drag.from
    if (drag.mode === 'lid') {
      hinge(from.angle - (dx / pixels) * 336, true)
    } else {
      set(
        { yaw: from.yaw + (dx / pixels) * 266, pitch: clamp(from.pitch + (dy / pixels) * 190, -82, 82) },
        true
      )
    }
  }
  const cancel = (e?: PointerEvent) => {
    if (!drag || (e && e.pointerId !== drag.id)) return
    if (drag.mode === 'lid') hinge(drag.from.angle)
    drag = undefined
    stage.classList.remove('is-held')
  }
  const end = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return
    const { mode, hit } = drag
    drag = undefined
    stage.classList.remove('is-held')
    if (mode === 'lid') {
      if (target.angle < 28) hinge(0)
      else if (target.angle > 152) hinge(180)
    } else if (!mode) {
      if (hit === 'air' && onAirClick) {
        onAirClick()
        return
      }
      if (target.lift) {
        flip()
        return
      }
      if (hit === 'media' && target.angle > 70) take()
      else if (hit === 'leaf') leaf()
      else if (hit === 'lid') toggle()
      else if (hit === 'shell' && target.angle < 70) hinge(180)
    }
  }
  const scroll = (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) return
    e.preventDefault()
    zoom(-clamp(e.deltaY * (e.deltaMode === 1 ? 0.013 : 0.0014), -0.2, 0.2))
  }
  const key = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const actions: Record<string, () => void> = {
      ArrowLeft: () => set({ yaw: target.yaw - 15 }),
      ArrowRight: () => set({ yaw: target.yaw + 15 }),
      ArrowUp: () => set({ pitch: Math.max(-82, target.pitch - 10) }),
      ArrowDown: () => set({ pitch: Math.min(82, target.pitch + 10) }),
      '+': () => zoom(0.18),
      '=': () => zoom(0.18),
      '-': () => zoom(-0.18),
      Home: reset,
      Enter: take,
      p: leaf,
      P: leaf,
      ' ': toggle,
      f: flip,
      F: flip,
    }
    if (Object.hasOwn(actions, e.key)) {
      e.preventDefault()
      actions[e.key]()
    }
  }
  const resize = new ResizeObserver(redraw)
  resize.observe(stage)
  const onBlur = () => cancel()
  const flags = new AbortController()
  const { signal } = flags
  stage.addEventListener('pointerdown', down, { signal })
  stage.addEventListener('pointermove', move, { signal })
  stage.addEventListener('pointerup', end, { signal })
  stage.addEventListener('pointercancel', cancel, { signal })
  stage.addEventListener('lostpointercapture', cancel, { signal })
  stage.addEventListener('wheel', scroll, { passive: false, signal })
  stage.addEventListener('keydown', key, { signal })
  window.addEventListener('blur', onBlur, { signal })
  document.addEventListener('visibilitychange', redraw, { signal })
  reduce.addEventListener('change', redraw, { signal })
  buttons()
  return {
    reset,
    toggle,
    hinge,
    take,
    leaf,
    flip,
    zoom,
    spin,
    use(next: Lens | null) {
      lens = next
      redraw()
    },
    dispose() {
      lens = null
      resize.disconnect()
      flags.abort()
      if (raf) cancelAnimationFrame(raf)
    },
  }
}
export type Grip = ReturnType<typeof control>
