import type { Platform } from '../lib/journal'
import type { Prints } from './prints'

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
export const rad = Math.PI / 180
export function dimensions(p: Platform) {
  const card = p === 'switch' || p === 'switch2' || p === 'vita'
  const w = p === 'vita' ? 105 : card ? 104 : 135
  const h = p === 'vita' ? 135 : p === 'ps2' ? 190 : 170
  const shell =
    p === 'switch2'
      ? '#c91f30'
      : p === 'switch'
        ? '#9caeb9'
        : p === 'ps4' || p === 'ps5' || p === 'vita'
          ? '#1764aa'
          : p === 'ps3'
            ? '#a9b7cb'
            : '#263652'
  return { w, h, card, shell, mw: card ? 25 : 119, mh: card ? 33 : 119 }
}

export type Hit = 'air' | 'lid' | 'media' | 'shell' | 'leaf'
export type Pose = {
  angle: number
  yaw: number
  pitch: number
  roll: number
  zoom: number
  lift: number
  spin: number
}
export type Lens = {
  pages: Prints
  paint: (pose: Pose) => void
  hit: (x: number, y: number) => Hit
  dispose: () => void
}
export const rest = (angle: number): Pose => ({
  angle,
  yaw: angle < 90 ? 19 : -13,
  pitch: 10,
  roll: angle < 90 ? -4 : 2,
  zoom: 1,
  lift: 0,
  spin: 0,
})
export function focusLeaf(): Pose {
  return { ...rest(180), lift: -1, yaw: 7, pitch: 2, roll: -3 }
}
export function focusMedia(): Pose {
  return { angle: 180, yaw: -14, pitch: 9, roll: 0, zoom: 1, lift: 1, spin: 0 }
}
// Interpolate the hinge and the grip separately. A disc has to clear the teeth
// before leaving the tray and must be seated before the lid can descend.
export function approach(current: Pose, target: Pose, dt: number, still: boolean) {
  const out = { ...current }
  let moving = false
  const factor = still ? 1 : 1 - Math.exp(-dt * 9.2)
  for (const key of Object.keys(out) as (keyof Pose)[]) {
    let goal = target[key]
    if (!still && key === 'lift' && target.lift && current.angle < 147) goal = 0
    if (!still && key === 'angle' && Math.abs(current.lift) > 0.018 && target.angle < 147) goal = 180
    const delta = goal - current[key]
    out[key] =
      Math.abs(delta) < (key === 'lift' || key === 'zoom' ? 0.002 : 0.11)
        ? goal
        : current[key] + delta * factor
    if (out[key] !== target[key]) moving = true
  }
  return { out, moving }
}
export function centerAt(angle: number, w: number) {
  // The hinge remains fixed between the two halves. The grip slides to the centre
  // of the closed box over the second half of its path.
  return (w / 2 + 1) * (1 + Math.min(0, Math.cos(angle * rad)))
}
