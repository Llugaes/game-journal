type View = 'shelf' | 'journey' | 'album'
type Eye = [x: number, y: number, rx: number, ry: number, angle: number, color: string]
type Scene = {
  width: number
  lamp: [number, number, number]
  face: [number, number, number, number]
  eyes: Eye[]
}
const scenes: Record<View, Scene> = {
  shelf: {
    width: 1220,
    lamp: [1105, 134, 79],
    face: [799, 195, 222, 168],
    eyes: [[748, 195, 23, 23, 0.18, '#ffddce']],
  },
  journey: {
    width: 1200,
    lamp: [1095, 102, 81],
    face: [889, 132, 182, 135],
    eyes: [
      [821, 133, 26, 24, 0.43, '#f9d0c2'],
      [904, 160, 28, 22, -0.15, '#f1c4bf'],
    ],
  },
  album: {
    width: 1200,
    lamp: [559, 133, 68],
    face: [743, 162, 218, 155],
    eyes: [
      [688, 158, 29, 23, 0.27, '#ffddcc'],
      [790, 182, 32, 21, 0.16, '#ffdbcb'],
    ],
  },
}
const smooth = (t: number) => {
  const a = Math.max(0, Math.min(1, t))
  return a * a * (3 - 2 * a)
}
const pulse = (time: number, length: number) =>
  time < 0 || time > length ? 0 : Math.sin((time * Math.PI) / length) ** 2

// Each painted face has its own eye spacing and tilt. Draw the eyelid over
// the brow and the lower edge independently, leaving the original iris visible.
function blink(ctx: CanvasRenderingContext2D, eye: Eye, amount: number) {
  const [x, y, rx, ry, angle, color] = eye
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(rx, ry)
  const soft = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.37)
  soft.addColorStop(0, color)
  soft.addColorStop(0.76, color)
  soft.addColorStop(1, color + '00')
  const u = -1.56 + amount * 1.26
  ctx.save()
  ctx.beginPath()
  ctx.rect(-1.5, -1.5, 3, 3)
  if (amount < 0.93) {
    ctx.moveTo(-1.03, 0.24)
    ctx.bezierCurveTo(-0.61, u, 0.52, u - 0.16, 1.03, 0.14)
    ctx.bezierCurveTo(0.62, u + 2.98 * (1 - amount), -0.66, u + 2.98 * (1 - amount), -1.03, 0.24)
  }
  ctx.clip('evenodd')
  ctx.fillStyle = soft
  ctx.fillRect(-1.5, -1.5, 3, 3)
  ctx.restore()
  ctx.beginPath()
  ctx.fillStyle = '#2a141d'
  ctx.moveTo(-0.98, 0.24)
  ctx.bezierCurveTo(-0.64, u, 0.53, u - 0.12, 1, 0.14)
  ctx.bezierCurveTo(0.58, u + 0.24, -0.38, u + 0.39, -0.98, 0.24)
  ctx.fill()
  ctx.restore()
}
function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  opacity: number,
  color = '255,190,75'
) {
  if (opacity <= 0.01 || r < 0.1) return
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${color},${opacity})`)
  g.addColorStop(1, `rgba(${color},0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}
function detail(ctx: CanvasRenderingContext2D, view: View, t: number, elapsed: number, level: number) {
  const {
    lamp: [x, y, r],
  } = scenes[view]
  glow(ctx, x, y, r * 1.7, level * (0.22 + 0.055 * Math.sin(1.57 * t)))
  if (view === 'album') {
    const bulbs = [
      [768, 52],
      [865, 20],
      [990, 51],
      [1110, 34],
      [881, 158],
      [1023, 180],
      [1165, 192],
    ]
    bulbs.forEach(([bx, by], i) =>
      glow(ctx, bx, by, 18 + 4 * Math.sin(t * 2 + i), 0.41 + 0.25 * Math.cos(t * 1.61 + i))
    )
    const shutter = pulse(elapsed, 0.41)
    if (shutter > 0) {
      ctx.beginPath()
      ctx.arc(726, 312, 43, 0, 2 * Math.PI)
      ctx.fillStyle = `rgba(11,11,33,${shutter * 0.77})`
      ctx.fill()
    }
    glow(ctx, 713, 292, 37, pulse(elapsed - 0.21, 0.68) * 0.94, '229,240,255')
    glow(ctx, 643, 232, 21, pulse(elapsed, 0.57) * 0.95, '255,93,53')
  } else if (view === 'shelf') {
    // A tiny pixel heart boots across the three handheld screens.
    const screens = [
      [842, 85],
      [900, 76],
      [962, 68],
    ]
    screens.forEach(([x, y], i) => {
      const v = Math.max(0.34 * pulse(((t + 1.05) % 10) - i * 0.48, 1.45), pulse(elapsed - i * 0.16, 1.15))
      if (!v) return
      ctx.save()
      ctx.translate(x, y)
      ctx.transform(1, -0.088, -0.24, 1, 0, 0)
      glow(ctx, 0, 0, 14, v * 0.53, '255,126,71')
      ctx.fillStyle = `rgba(255,203,123,${v})`
      for (const [j, cols] of [10, 31, 31, 14, 4].entries())
        for (let k = 0; k < 5; k++) if (cols & (1 << k)) ctx.fillRect(2.3 * k - 5.75, 2.15 * j - 5.36, 2.32, 2.17)
      ctx.restore()
    })
  } else {
    // The two sketched birds lift off the page for a moment.
    for (const k of [0, 1]) {
      const u = (elapsed - k * 0.13) / 1.42
      if (u <= 0 || u >= 1) continue
      const flap = 7 * Math.sin(u * 20)
      ctx.save()
      ctx.translate(751 - 63 * u - k * 24, 204 - u * 116 + k * 14)
      ctx.scale(1 - u * 0.55, 1 - u * 0.55)
      ctx.beginPath()
      ctx.moveTo(-16, flap - 5)
      ctx.quadraticCurveTo(-7, flap - 8, 0, 0)
      ctx.quadraticCurveTo(4, flap - 7, 16, flap - 4)
      ctx.strokeStyle = `rgba(255,244,197,${Math.sin(u * Math.PI)})`
      ctx.lineWidth = 2.8
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()
    }
    for (let i = 0; i < 6; i++) glow(ctx, 647 + 25 * i, 65 + 3 * i, 5, 0.37 + 0.31 * Math.sin(t * 1.35 + i * 2))
  }
}

export function animateHeading(root: HTMLElement, view: View) {
  const canvas = root.querySelector<HTMLCanvasElement>('.scene-life')!
  const img = root.querySelector('picture img') as HTMLImageElement
  const cat = root.querySelector<HTMLButtonElement>('[data-pet]')!
  const lamp = root.querySelector<HTMLButtonElement>('[data-lamp]')!
  const pause = root.querySelector<HTMLButtonElement>('[data-pause-scene]')!
  const html = document.documentElement
  const ctx = canvas.getContext('2d')
  if (!ctx || !html.dataset.light) return
  const reduce = matchMedia('(prefers-reduced-motion:reduce)')
  const art = scenes[view]
  let ready = false,
    visible = true,
    catInFrame = false,
    lampInFrame = false
  let dark = html.dataset.light === 'off',
    level = dark ? 0 : 1
  let t = 0,
    prev = 0,
    pet = -5,
    next = 1.6 + Math.random() * 1.85,
    frame = 0
  const still = () => reduce.matches || html.dataset.motion === 'off'
  const playing = () => ready && visible && !document.hidden && !still()
  function draw(now: number) {
    frame = 0
    if (!playing()) return
    if (!prev || now - prev > 1000 / 30 - 1) {
      const dt = prev ? Math.min((now - prev) * 0.001, 0.076) : 0
      prev = now
      t += dt
      level += ((dark ? 0 : 1) - level) * (1 - Math.exp(-dt * 5))
      const elapsed = t - pet
      if (t > next + 0.36) next = t + 3 + Math.random() * 5
      const lid = Math.max(
        smooth((t - next) / 0.1) * (1 - smooth((t - next - 0.156) / 0.162)),
        smooth(elapsed / 0.146) * (1 - smooth((elapsed - 0.66) / 0.37))
      )
      ctx!.clearRect(-500, -500, 2500, 1600)
      if (lid > 0.04) for (const eye of art.eyes) blink(ctx!, eye, lid)
      detail(ctx!, view, t, elapsed, level)
    }
    frame = requestAnimationFrame(draw)
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame)
    prev = frame = 0
    dark = html.dataset.light === 'off'
    const paused = html.dataset.motion === 'off'
    pause.hidden = !ready || reduce.matches
    lamp.hidden = !ready || !lampInFrame
    cat.hidden = !ready || still() || !catInFrame
    canvas.hidden = !ready || still()
    for (const [button, title] of [
      [pause, paused ? '播放背景动画' : '暂停背景动画'],
      [lamp, dark ? '开灯，切换至浅色' : '关灯，切换至深色'],
    ] as const) {
      button.title = title
      button.setAttribute('aria-label', title)
    }
    if (still()) {
      level = dark ? 0 : 1
      pet = -5
    }
    if (playing()) frame = requestAnimationFrame(draw)
  }
  function place() {
    ready = img.complete && img.naturalWidth > 0
    if (!ready) return sync()
    const rect = img.getBoundingClientRect(),
      host = root.getBoundingClientRect()
    const ratio = Math.min(devicePixelRatio, 2)
    const scale = Math.max(rect.width / art.width, rect.height / (art.width / 3))
    const [fx, fy] = getComputedStyle(img)
      .objectPosition.split(' ')
      .map((a) => parseFloat(a) / 100)
    const x = (rect.width - art.width * scale) * fx,
      y = (rect.height - (art.width / 3) * scale) * fy
    canvas.width = Math.ceil(rect.width * ratio)
    canvas.height = Math.ceil(rect.height * ratio)
    ctx!.setTransform(scale * ratio, 0, 0, scale * ratio, x * ratio, y * ratio)
    const navHeight = document.querySelector('.mast')?.getBoundingClientRect().height || 0
    const position = (btn: HTMLButtonElement, cx: number, cy: number, w: number, h: number) => {
      const width = Math.max(42, w * scale),
        height = Math.max(42, h * scale)
      const left = rect.x - host.x + x + cx * scale
      const top = y + cy * scale
      const l = Math.max(4, left - width * 0.5),
        r = Math.min(host.width - 4, left + width * 0.5)
      const up = Math.max(navHeight + 1, top - height * 0.5),
        bottom = Math.min(host.height - 4, top + height * 0.5)
      Object.assign(btn.style, {
        left: l + 'px',
        top: up + 'px',
        width: r - l + 'px',
        height: bottom - up + 'px',
      })
      return r - l >= 29 && bottom - up >= 29
    }
    catInFrame = position(cat, ...art.face)
    const [lx, ly, r] = art.lamp
    lampInFrame = position(lamp, lx, ly, r * 2, r * 1.38)
    sync()
  }
  const pat = () => {
    if (t - pet > 1.13) pet = t
  }
  const geometry = new ResizeObserver(place)
  const state = new MutationObserver(sync)
  const viewport = new IntersectionObserver(([info]) => {
    visible = info.isIntersecting
    sync()
  })
  viewport.observe(root)
  geometry.observe(img)
  geometry.observe(root)
  state.observe(html, { attributes: true, attributeFilter: ['data-motion', 'data-light'] })
  document.addEventListener('visibilitychange', sync)
  reduce.addEventListener('change', sync)
  cat.addEventListener('click', pat)
  img.addEventListener('load', place)
  img.addEventListener('error', place)
  place()
  return () => {
    if (frame) cancelAnimationFrame(frame)
    geometry.disconnect()
    state.disconnect()
    viewport.disconnect()
    document.removeEventListener('visibilitychange', sync)
    reduce.removeEventListener('change', sync)
    cat.removeEventListener('click', pat)
    img.removeEventListener('load', place)
    img.removeEventListener('error', place)
  }
}
