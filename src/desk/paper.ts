import { centerAt, dimensions, type Hit, type Lens } from './state'
import type { Prints } from './prints'

// A folded paper view for browsers without WebGL, and for a lost GPU context.
// Prints are generated once and reused as the actual DOM surfaces.
export function paperLens(mount: HTMLDivElement, pages: Prints): Lens {
  const { w, h, card, mw, mh, shell } = dimensions(pages.platform)
  function panel(parent: HTMLElement, name: string, part?: Hit) {
    const next = document.createElement('div')
    next.className = 'paper-' + name
    if (part) next.dataset.part = part
    parent.append(next)
    return next
  }
  const space = panel(mount, 'model')
  space.style.setProperty('--resin', shell)
  function face(el: HTMLElement, c: HTMLCanvasElement, side: string) {
    c.className = side
    el.append(c)
  }
  const rack = panel(space, 'box', 'shell'),
    tray = panel(rack, 'tray')
  for (const value of ['front', 'back']) {
    if (value === 'back') face(tray, pages.back, 'paper-far')
    else panel(tray, 'plastic')
  }
  const lid = panel(rack, 'lid', 'lid')
  face(lid, pages.front, 'paper-near')
  const slip = panel(space, 'slip', 'leaf')
  slip.style.width = w + 'px'
  slip.style.height = h + 'px'
  face(slip, pages.insert, 'paper-near')
  face(slip, pages.letter, 'paper-far')
  const item = panel(space, card ? 'card' : 'disc', 'media')
  face(item, pages.media, 'paper-near')
  face(item, pages.reverse, 'paper-far')
  rack.style.width = lid.style.width = tray.style.width = w + 'px'
  rack.style.height = lid.style.height = tray.style.height = h + 'px'
  item.style.width = mw + 'px'
  item.style.height = mh + 'px'
  return {
    pages,
    paint({ angle, yaw, pitch, roll, zoom, lift, spin }) {
      const grip = centerAt(angle, w)
      const scale = Math.min(mount.clientHeight / (h * 1.25), mount.clientWidth / ((w + 4 - grip) * 2.37))
      const taking = lift < 0
      const paperOffset = taking ? -lift : 0
      const slide = Math.abs(lift)
      if (taking) lift = 0
      const big = Math.min(mount.clientHeight / (mh * 1.46), mount.clientWidth / (mw * 1.38)) / scale
      space.style.transform =
        'scale(' +
        scale * zoom +
        ') rotateY(' +
        yaw +
        'deg) rotateX(' +
        pitch +
        'deg) rotateZ(' +
        roll +
        'deg)'
      rack.style.transform =
        'translate3d(' + -grip + 'px,' + (-h / 2 + slide * h * 1.72) + 'px,' + -slide * 94 + 'px)'
      rack.hidden = slide > 0.93
      if (taking && slip.parentElement !== space) space.append(slip)
      if (!taking && slip.parentElement !== lid) lid.append(slip)
      if (taking && item.parentElement !== rack) rack.append(item)
      if (!taking && item.parentElement !== space) space.append(item)
      const closeUp = Math.min(mount.clientHeight / (h * 1.21), mount.clientWidth / (w * 1.32)) / scale
      slip.style.transform = taking
        ? 'translate3d(' +
          (-w + w * 0.5 * paperOffset) +
          'px,' +
          (-h / 2 - Math.sin(paperOffset * Math.PI) * 12) +
          'px,' +
          Math.sin(paperOffset * Math.PI) * 16 +
          'px) scale(' +
          (1 + (closeUp - 1) * paperOffset) +
          ')'
        : 'rotateY(180deg) translateZ(-3px)'
      lid.style.transform = 'rotateY(' + -angle + 'deg)'
      item.style.transform =
        'translate3d(' +
        ((w / 2 - (taking ? 0 : grip)) * (1 - lift) - mw / 2) +
        'px,' +
        ((card ? h * 0.184 : 0) * (1 - lift) - mh / 2 + (taking ? h / 2 : 0)) +
        'px,' +
        Math.sin(Math.PI * lift) * 10 +
        'px) rotateZ(' +
        spin +
        'deg) scale(' +
        (1 + (big - 1) * lift) +
        ')'
    },
    hit(x, y) {
      const r = mount.getBoundingClientRect()
      const el = document
        .elementFromPoint(x * r.width + r.x, y * r.height + r.y)
        ?.closest<HTMLElement>('[data-part]')
      return (el?.dataset.part as Hit) || 'air'
    },
    dispose() {
      space.remove()
    },
  }
}
