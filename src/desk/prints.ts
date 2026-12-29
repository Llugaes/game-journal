import type { JournalGame } from '../types'
import { assetUrl, platformOf, platforms, recordedDate, reviewsOf } from '../lib/journal'
import { studioOf } from '../lib/box-branding'
import scans from '../../data/ps5-disc-artwork.json'
import { localCover } from '../lib/useCaseArtwork'
import { dimensions } from './state'

type Ink = { name: string; tone?: string; inkSource?: string; scan?: { bounds: number[] } }
const discs: Readonly<Record<string, Ink | undefined>> = scans
type ImageSource = HTMLImageElement | undefined
type Brush = CanvasRenderingContext2D
function sheet(w: number, h: number) {
  const paper = document.createElement('canvas')
  paper.width = w
  paper.height = h
  const ctx = paper.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  return ctx
}
function label(
  c: Brush,
  t: string,
  x: number,
  y: number,
  size: number,
  color: string,
  w: number,
  align: CanvasTextAlign = 'left',
  weight = 600
) {
  c.fillStyle = color
  c.font = weight + ' ' + size + 'px "Microsoft YaHei",sans-serif'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillText(t, x, y, w)
}
function lines(
  c: Brush,
  t: string,
  x: number,
  y: number,
  size: number,
  color: string,
  w: number,
  rows: number,
  weight = 650
) {
  c.font = weight + ' ' + size + 'px "Microsoft YaHei",sans-serif'
  if (c.measureText(t).width < w * 1.14) {
    label(c, t, x, y, size, color, w, 'left', weight)
    return
  }
  const out: string[] = []
  let text = ''
  const tokens = t.replace(/\s+/g, ' ').match(/（[^（）]{1,22}）|[A-Za-z0-9][A-Za-z0-9.']{0,20}|./gu) || []
  for (const ch of tokens) {
    if (c.measureText(text + ch).width > w && text && !/^[。！？」，、）]/.test(ch)) {
      out.push(text)
      if (out.length === rows) {
        out[rows - 1] = Array.from(text).slice(0, -1).join('') + '…'
        text = ''
        break
      }
      text = ''
    }
    text += ch
  }
  if (text) out.push(text)
  out.forEach((line, i) => label(c, line, x, y + i * size * 1.4, size, color, w, 'left', weight))
}
function art(c: Brush, img: ImageSource, x: number, y: number, w: number, h: number, fit = false) {
  if (!img) return
  const iw = img.naturalWidth || img.width,
    ih = img.naturalHeight || img.height
  if (!iw || !ih) return
  const ratio = (fit ? Math.min : Math.max)(w / iw, h / ih)
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.drawImage(img, x + (w - iw * ratio) / 2, y + (h - ih * ratio) / 2, iw * ratio, ih * ratio)
  c.restore()
}
function sky(c: Brush, t: string, b: string) {
  const { width: w, height: h } = c.canvas
  const gradient = c.createLinearGradient(0, 0, w * 0.42, h)
  gradient.addColorStop(0, t)
  gradient.addColorStop(1, b)
  c.fillStyle = gradient
  c.fillRect(0, 0, w, h)
}
function circle(c: Brush, x: number, y: number, r: number, color: string, stroke = 0) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  if (stroke) {
    c.lineWidth = stroke
    c.strokeStyle = color
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function stamp(c: Brush, img: ImageSource, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.rotate(0.17)
  circle(c, 0, 0, r, '#ffebc8')
  circle(c, 0, 0, r, '#af4534', 4)
  c.setLineDash([5, 6])
  circle(c, 0, 0, r * 0.9, '#b45438', 2)
  art(c, img, -r * 0.68, -r * 0.65, r * 1.36, r * 1.26, true)
  c.restore()
}
function picture(path: string | undefined, signal: AbortSignal): Promise<ImageSource> {
  if (!path || signal.aborted) return Promise.resolve(undefined)
  const src = new URL(assetUrl(path), location.href)
  if (src.origin !== location.origin) return Promise.resolve(undefined)
  return new Promise((resolve) => {
    const img = new Image()
    function finish(value?: HTMLImageElement) {
      clearTimeout(timer)
      img.onload = null
      img.onerror = null
      signal.removeEventListener('abort', cancel)
      if (!value) img.removeAttribute('src')
      resolve(value)
    }
    const cancel = () => finish()
    const timer = setTimeout(cancel, 6500)
    img.onload = () => finish(img)
    img.onerror = cancel
    signal.addEventListener('abort', cancel, { once: true })
    img.src = src.href
  })
}

export async function prints(game: JournalGame, signal: AbortSignal) {
  const platform = platformOf(game),
    { w, h, card, shell } = dimensions(platform)
  const ps = platform === 'ps5' ? discs[game.id] : undefined
  const name = platforms[platform],
    studio = studioOf(game)?.name
  const code = game.id.replace(/^psn-/, '').toUpperCase(),
    date = recordedDate(game)
  const shots = game.screenshots ?? [],
    first = shots[0]
  const base = ps ? 'media/ps5-discs/' + ps.name : ''
  const load = (url?: string) => picture(url, signal)
  const [portrait, box, wide, photo, cat, scan, logo, ink, word] = await Promise.all([
    load(localCover(game) ?? game.caseCover),
    load(game.boxCover),
    load(game.cover),
    load(first?.src),
    load('loft/danbai-mark.webp'),
    load(ps?.scan ? base + '-scan.webp' : undefined),
    load(ps ? base + '.webp' : undefined),
    load(ps?.inkSource ? base + '-ink.webp' : undefined),
    load(/^ps[2345]$/.test(platform) ? 'media/marks/' + platform + '-word.webp' : undefined),
  ])
  signal.throwIfAborted()
  const hero = box || portrait || wide
  const W = 768,
    H = Math.round((W * h) / w)
  const cream = '#fff0ce',
    navy = '#131932',
    rust = '#aa402a',
    gold = '#ffca81'
  const front = sheet(W, H)
  sky(front, shell, navy)
  if (box) art(front, box, 0, 0, W, H)
  else if (hero) {
    const strip = H * 0.085
    const tall = hero.naturalHeight / hero.naturalWidth > 1.15
    front.fillStyle = platform === 'ps5' ? '#f6f6fa' : shell
    front.fillRect(0, 0, W, strip)
    if (word) {
      front.filter = platform === 'ps5' ? 'none' : 'brightness(0) invert(1)'
      art(front, word, W * 0.33, strip * 0.14, W * 0.34, strip * 0.72, true)
      front.filter = 'none'
    } else label(front, name, W * 0.5, strip * 0.51, 42, '#fff', W * 0.72, 'center')
    if (tall) art(front, hero, 0, strip, W, H - strip)
    else {
      art(front, hero, 0, strip, W, W, true)
      const available = H - W - strip
      label(
        front,
        game.title,
        W * 0.5,
        H - available * 0.5,
        Math.min(44, available * 0.48),
        cream,
        W * 0.88,
        'center'
      )
    }
  } else {
    label(front, name, 50, 70, 32, gold, W - 100)
    lines(front, game.title, 50, H * 0.35, 70, cream, W - 100, 4)
    stamp(front, cat, W - 130, H - 135, 76)
  }
  const spine = sheet(120, 1280)
  sky(spine, shell, navy)
  spine.save()
  spine.translate(120, 0)
  spine.rotate(Math.PI / 2)
  label(spine, name, 45, 61, 47, cream, 163)
  label(spine, game.title, 235, 61, 54, '#fff', 973)
  spine.restore()

  const insert = sheet(W, H)
  sky(insert, '#ffe9c1', '#f5d3a7')
  // Personal insert. The collector's text and photo are drawn only from the public journal.
  const full = photo || wide || hero
  insert.save()
  insert.translate(W * 0.5, H * 0.34)
  insert.rotate(-0.039)
  const paperH = H * 0.49,
    paperW = Math.min(
      W * 0.835,
      full ? ((paperH - 94) * full.naturalWidth) / full.naturalHeight + 36 : W * 0.82
    )
  insert.shadowColor = '#50211166'
  insert.shadowBlur = 14
  insert.shadowOffsetY = 9
  insert.fillStyle = '#fff9ed'
  insert.fillRect(-paperW / 2, -paperH / 2, paperW, paperH)
  insert.shadowColor = 'transparent'
  art(insert, full, -paperW / 2 + 18, -paperH / 2 + 18, paperW - 36, paperH - 94)
  label(
    insert,
    photo ? first.date : 'Llugaes   /   ' + name,
    -paperW / 2 + 24,
    paperH / 2 - 39,
    26,
    navy,
    paperW - 70,
    'left',
    500
  )
  insert.restore()
  insert.save()
  insert.translate(W * 0.5, H * 0.095)
  insert.rotate(0.05)
  insert.fillStyle = '#eeae68cc'
  insert.fillRect(-110, -22, 220, 44)
  insert.restore()
  stamp(insert, cat, W * 0.82, H * 0.57, 71)
  label(insert, 'DANBAI     /     COLLECTION', 58, H * 0.679, 24, rust, 560)
  lines(insert, game.title, 58, H * 0.752, 43, navy, W - 116, 2)
  insert.fillStyle = '#ba8566'
  insert.fillRect(58, H * 0.867, W - 116, 2)
  label(insert, game.playtime || name, 58, H * 0.919, 30, navy, W * 0.44)
  label(insert, date.replaceAll('-', '.'), W - 58, H * 0.919, 29, rust, W * 0.38, 'right')

  const back = sheet(W, H)
  sky(back, '#202447', '#111528')
  art(back, full, 0, 0, W, H * 0.42)
  if (full && full.naturalWidth / full.naturalHeight < 1.2) {
    back.fillStyle = '#0c102981'
    back.fillRect(0, 0, W, H * 0.42)
    art(back, full, 0, 0, W, H * 0.42, true)
  }
  const shade = back.createLinearGradient(0, H * 0.235, 0, H * 0.42)
  shade.addColorStop(0, '#20234500')
  shade.addColorStop(1, '#1a1e39')
  back.fillStyle = shade
  back.fillRect(0, H * 0.235, W, H * 0.185)
  label(back, '蛋白的游戏快乐屋     /     ' + name, 49, H * 0.46, 26, gold, W - 100)
  lines(back, game.title, 49, H * 0.535, 45, cream, W - 100, 2)
  const trail = [
    reviewsOf(game).length ? reviewsOf(game).length + ' 篇评测' : '',
    shots.length ? shots.length + ' 张截图' : '',
    game.notes.length ? game.notes.length + ' 条随笔' : '',
  ].filter(Boolean)
  lines(
    back,
    game.summary || game.originalTitle || studio || '',
    49,
    H * 0.68,
    29,
    '#d1d3e4',
    W - 100,
    2,
    450
  )
  label(back, trail.join('    ·    ') || studio || '', 49, H * 0.81, 26, '#ece7e3', W - 118)
  back.fillStyle = '#ffe4b9'
  back.fillRect(0, H * 0.866, W, H * 0.134)
  stamp(back, cat, 87, H * 0.933, 48)
  label(back, game.playtime || name, 161, H * 0.915, 28, navy, 300)
  label(back, code, 161, H * 0.96, 21, rust, 348)
  label(back, date.replaceAll('-', '.'), W - 48, H * 0.928, 30, navy, 241, 'right')

  const media = sheet(card ? 550 : 1024, card ? 660 : 1024)
  const scanned = !!(ps?.scan && scan)
  if (card) {
    sky(media, shell, navy)
    media.fillStyle = platform === 'vita' ? '#2665bc' : '#d91c23'
    media.fillRect(0, 0, 550, 96)
    label(media, name, 275, 50, 51, '#fff', 495, 'center')
    art(media, portrait || wide || hero, 0, 96, 550, 508)
    label(media, code, 275, 628, 26, '#fff', 477, 'center')
  } else if (ps?.scan && scan) {
    const [x, y, sw, sh] = ps.scan.bounds
    media.drawImage(
      scan,
      x * 0.01 * scan.naturalWidth,
      y * 0.01 * scan.naturalHeight,
      sw * 0.01 * scan.naturalWidth,
      sh * 0.01 * scan.naturalHeight,
      0,
      0,
      1024,
      1024
    )
  } else {
    const light = ['light', 'wukong', 'zenless'].includes(ps?.tone || '')
    const fg = light ? '#1e222c' : '#fff6db'
    const yellow = ps?.tone === 'zenless'
    sky(
      media,
      yellow ? '#ffee68' : light ? '#eceadf' : '#22263d',
      yellow ? '#e4c644' : light ? '#c8c1b4' : '#070b14'
    )
    media.save()
    media.globalAlpha = ink ? 0.9 : ps?.tone === 'forspoken' ? 0 : 0.72
    art(media, ink || portrait || wide || hero, 0, 0, 1024, 1024)
    media.restore()
    const grad = media.createLinearGradient(0, 0, 0, 1024)
    const tint = yellow ? '#eed247' : light ? '#efe9d7' : '#101426'
    grad.addColorStop(0, tint + 'ea')
    grad.addColorStop(0.28, tint + (ps ? 'dd' : 'b0'))
    grad.addColorStop(0.49, tint + '08')
    grad.addColorStop(0.61, tint + '16')
    grad.addColorStop(0.74, tint + 'f4')
    grad.addColorStop(0.87, tint + 'ff')
    media.fillStyle = grad
    media.fillRect(0, 0, 1024, 1024)
    circle(media, 512, 512, 500, '#eee9dc77', 3)
    if (logo) {
      if (ps?.tone === 'wukong') media.filter = 'brightness(.3)'
      art(media, logo, 184, 126, 656, 238, true)
      media.filter = 'none'
    } else {
      label(media, game.title, 512, 221, 55, fg, 701, 'center')
      if (game.originalTitle && game.originalTitle !== game.title)
        label(media, game.originalTitle, 512, 285, 26, fg, 610, 'center', 500)
    }
    label(media, studio || code, 512, 803, 31, fg, 593, 'center')
    if (word) {
      if (!light) media.filter = 'brightness(0) invert(1)'
      art(media, word, 370, 847, 284, 79, true)
      media.filter = 'none'
    } else label(media, name, 512, 885, 43, fg, 428, 'center')
  }
  if (!card) {
    for (const [r, ink] of [
      [112, '#adacbf'],
      [107, '#2d3247'],
      [97, '#adb3bd'],
      [72, '#d7d8de'],
    ] as const)
      circle(media, 512, 512, r, ink)
    circle(media, 512, 512, 90, '#5e6581', 2)
  }
  const reverse = sheet(768, card ? 1014 : 768)
  if (card) {
    sky(reverse, platform === 'switch2' ? '#9e121d' : '#232532', '#11131d')
    label(reverse, code, 384, 233, 36, '#eddec4', 606, 'center', 400)
    for (let i = 0; i < 12; i++) {
      reverse.fillStyle = '#dfb15d'
      reverse.fillRect(55 + i * 56, 510, 39, 453)
    }
  } else {
    const g = reverse.createConicGradient(0.74, 384, 384)
    const colors = [
      '#afbcca',
      '#edfdff',
      '#faddbe',
      '#f1e5f7',
      '#b5eeef',
      '#a5abbc',
      '#828592',
      '#d3d3ec',
      '#fefee9',
      '#e4b6ca',
      '#b7d5df',
      '#afbcca',
    ]
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    reverse.fillStyle = g
    reverse.fillRect(0, 0, 768, 768)
    circle(reverse, 384, 384, 98, '#636874', 6)
    circle(reverse, 384, 384, 372, '#fff8', 3)
  }
  const lining = sheet(W, H)
  sky(lining, shell, shell)
  const gloss = lining.createLinearGradient(0, 0, W, H * 0.6)
  gloss.addColorStop(0, '#02072642')
  gloss.addColorStop(0.21, '#fff3ef2a')
  gloss.addColorStop(0.35, '#ffecfb12')
  gloss.addColorStop(0.62, '#19102a17')
  gloss.addColorStop(1, '#0c0b283e')
  lining.fillStyle = gloss
  lining.fillRect(0, 0, W, H)
  lining.save()
  lining.shadowColor = '#020313a1'
  lining.shadowBlur = 21
  lining.shadowOffsetY = 12
  lining.lineWidth = 45
  lining.strokeStyle = '#03051a65'
  lining.strokeRect(-15, -17, W + 30, H + 30)
  if (!card) circle(lining, W * 0.5, H * 0.5, W * 0.45, '#0c102d74')
  else {
    lining.fillStyle = '#120f2257'
    lining.fillRect(W * 0.335, H * 0.562, W * 0.33, H * 0.248)
    lining.shadowColor = 'transparent'
    lining.globalAlpha = 0.3
    art(lining, cat, W * 0.361, H * 0.115, W * 0.278, W * 0.254, true)
    label(lining, 'D  A  N  B  A  I', W * 0.5, H * 0.341, 29, '#ffecdf', W * 0.5, 'center')
    label(lining, code, W * 0.5, H * 0.92, 24, '#ffecdf', W * 0.72, 'center')
  }
  lining.restore()
  const letter = sheet(W, H)
  sky(letter, '#fff5dc', '#f0d1a7')
  label(letter, '蛋白的游戏游历', 55, H * 0.095, 38, rust, 531)
  stamp(letter, cat, W - 114, H * 0.108, 58)
  letter.fillStyle = '#b58c6a'
  letter.fillRect(55, H * 0.205, W - 110, 3)
  lines(letter, game.title, 55, H * 0.276, 44, navy, W - 110, 2)
  const entry = reviewsOf(game)[0]
  const source =
    first?.caption || first?.title || game.summary || entry?.title || game.originalTitle || studio || ''
  const signature = first?.date || entry?.postedAt?.slice(0, 10) || date
  for (let line = 0; line < 5; line++) {
    letter.fillStyle = '#a3643836'
    letter.fillRect(55, H * 0.473 + line * 47.6, W - 110, 2)
  }
  lines(letter, source, 55, H * 0.444, 34, '#4a3641', W - 110, 5, 500)
  const details = trail.length ? trail.join('  ·  ') : [name, studio].filter(Boolean).join('   /   ')
  label(letter, details, 55, H * 0.802, 28, rust, W - 110)
  letter.fillStyle = '#b58c6a'
  letter.fillRect(55, H * 0.852, W - 110, 2)
  label(letter, signature.replaceAll('-', '.'), 55, H * 0.918, 31, navy, 305)
  label(letter, 'Llugaes', W - 55, H * 0.919, 42, navy, 257, 'right')
  const serial = sheet(1024, 1024)
  serial.translate(512, 512)
  const etch = '✦    LLUGAES    /    ' + code + '    /    ' + (date || name) + '    ✦    蛋白的游戏快乐屋    '
  for (const letter of etch.repeat(2)) {
    label(serial, letter, 0, -144, 11, '#ffffff', 12, 'center')
    serial.rotate(Math.PI / etch.length)
  }
  return {
    lining: lining.canvas,
    letter: letter.canvas,
    serial: serial.canvas,
    front: front.canvas,
    back: back.canvas,
    insert: insert.canvas,
    spine: spine.canvas,
    media: media.canvas,
    reverse: reverse.canvas,
    platform,
    scanned,
    hasArt: !!hero,
    hasPhoto: !!photo,
    photoId: photo ? first?.id : undefined,
  }
}
export type Prints = Awaited<ReturnType<typeof prints>>
