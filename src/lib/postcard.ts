import { encode } from 'uqr'
import { assetUrl, platformOf, platforms, recordedDate, reviewsOf } from './journal'
import { localCover } from './useCaseArtwork'
import { postcardUrl, type Keepsake } from './pages'

// All artwork and lettering are local. In particular, never send the URL to a QR service.
async function art(path?: string) {
  if (!path || !/^(media|loft)\/[a-zA-Z0-9_./-]+$/.test(path) || path.includes('..')) return
  const img = new Image()
  img.src = assetUrl(path)
  await img.decode()
  return img
}

const paper = '#fff9ec',
  ink = '#19213d',
  vermilion = '#ab422c',
  gray = '#616277'
const body = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif'

export async function printCard(item: Keepsake): Promise<Blob> {
  const { game } = item
  const shot = item.kind === '截图' ? item.shot : undefined
  const review = item.kind === '评测' ? item.review : undefined
  const [picture, jacket, mark] = await Promise.all([
    art(shot?.src ?? (review ? 'loft/journey.webp' : 'loft/shelf.webp')),
    art(shot ? undefined : localCover(game)).catch(() => undefined),
    art('loft/danbai.svg'),
    document.fonts.load('700 50px LoftSignature', 'Llugaes').catch(() => []),
    document.fonts.load('400 44px LoftBrush', '游戏快乐屋').catch(() => []),
  ])
  if (!picture || !mark) throw new Error('Missing postcard art')
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1440
  const p = canvas.getContext('2d')
  if (!p) throw new Error('Canvas unavailable')
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    p.fillStyle = color
    p.fillRect(x, y, w, h)
  }
  const text = (s: string, x: number, y: number, size: number, color = ink, weight = 500, face = body) => {
    p.fillStyle = color
    p.font = weight + ' ' + size + 'px ' + face
    p.fillText(s, x, y)
  }
  // Keep full titles. Compress the type before giving a long name a third line.
  function fit(s: string, width: number, size: number, min: number, maxLines: number, weight: number) {
    const units =
      s
        .trim()
        .replace(/\s+/g, ' ')
        .match(/[a-zA-Z0-9][a-zA-Z0-9'.-]*|./gu) || []
    for (let px = size; ; px -= 2) {
      p!.font = weight + ' ' + px + 'px ' + body
      const lines: string[] = []
      let line = ''
      for (const word of units) {
        const pieces = p!.measureText(word).width > width ? Array.from(word) : [word]
        for (const part of pieces) {
          if (line && p!.measureText(line + part).width > width) {
            const last = Array.from(line)
            const carry = /^[)）》、，。！：:？…,.]/.test(part) || /[《（(]$/.test(line) ? last.pop() : ''
            lines.push(last.join('').trim())
            line = (carry || '') + part.trimStart()
          } else line += part
        }
      }
      if (line) lines.push(line.trim())
      if ((lines.length <= maxLines && (lines.length < 2 || lines.at(-1)!.length > 1)) || px <= min) {
        if (lines.length > maxLines) {
          lines.length = maxLines
          let last = Array.from(lines[maxLines - 1])
          while (last.length && p!.measureText(last.join('') + '…').width > width) last.pop()
          lines[maxLines - 1] = last.join('') + '…'
        }
        return { lines, px }
      }
    }
  }
  rect(0, 0, 1080, 1440, paper)
  rect(0, 0, 1080, 608, ink)
  const scale = (shot ? Math.min : Math.max)(1080 / picture.naturalWidth, 608 / picture.naturalHeight)
  const w = picture.naturalWidth * scale,
    h = picture.naturalHeight * scale
  p.save()
  p.beginPath()
  p.rect(0, 0, 1080, 608)
  p.clip()
  p.drawImage(picture, (1080 - w) * (shot ? 0.5 : 0.69), (608 - h) / 2, w, h)
  p.restore()
  rect(0, 608, 1080, 7, '#f0b866')
  if (jacket) {
    p.save()
    p.translate(235, 320)
    p.rotate(-0.065)
    p.shadowColor = '#101124bf'
    p.shadowBlur = 29
    p.shadowOffsetY = 16
    rect(-156, -230, 312, 460, paper)
    p.shadowColor = 'transparent'
    const k = Math.min(294 / jacket.naturalWidth, 440 / jacket.naturalHeight)
    const iw = jacket.naturalWidth * k,
      ih = jacket.naturalHeight * k
    rect(-147, -220, 294, 440, ink)
    p.drawImage(jacket, -iw / 2, -ih / 2, iw, ih)
    p.restore()
  }
  const platform = platforms[platformOf(game)]
  const date = (shot?.date || review?.postedAt || (!review && !shot ? recordedDate(game) : '') || '').slice(
    0,
    10
  )
  const label = shot ? '游戏相册' : review ? '游戏评测' : '我的游戏柜'
  rect(66, 677, 9, 35, vermilion)
  text(
    [label, platform, date.replaceAll('-', '.')].filter(Boolean).join('　·　'),
    94,
    706,
    32,
    vermilion,
    650
  )
  const title = fit(game.title, 950, 68, 34, 2, 750)
  const titleHeight = Math.ceil(title.px * 1.23)
  title.lines.forEach((line, i) => text(line, 63, 746 + title.px + i * titleHeight, title.px, ink, 750))
  const lineY = 752 + title.lines.length * titleHeight
  const numbers = [review?.verdict, review?.playtimeAtReview && '评测时 ' + review.playtimeAtReview + ' 小时']
  const raw = shot ? shot.caption || shot.title : review ? review.title : game.summary || game.originalTitle
  const prefix = '《' + game.title + '》'
  // Some old Steam titles contain an entire review, broken URLs or markup.
  // Don't use partial sentences as a recommendation.
  const excerpt = raw?.startsWith(prefix) ? raw.slice(prefix.length).replace(/^[\s：:]+/, '') : raw
  const note =
    !excerpt ||
    excerpt === 'Steam 评测' ||
    /\[(?:\/?spoiler|\/?url|link removed)|https?:\/\//i.test(excerpt) ||
    (!shot && excerpt.length > 54)
      ? ''
      : excerpt
  const counts = shot
    ? []
    : review
      ? numbers
      : [
          game.playtime && '入柜时长 ' + game.playtime,
          game.status,
          game.id.startsWith('psn-')
            ? game.id.slice(4).toUpperCase()
            : reviewsOf(game).length
              ? '有评测'
              : '',
        ]
  const meta = counts.filter(Boolean).join('　·　')
  const lines = fit(note && note !== game.title ? note : '', 948, 40, 32, meta ? 2 : 3, 500)
  lines.lines.forEach((line, i) => text(line, 66, lineY + 47 + i * 54, lines.px, '#44455c'))
  if (meta) {
    const extra = fit(meta, 946, 32, 26, 1, 500)
    text(extra.lines[0], 66, Math.min(1065, lineY + 45 + lines.lines.length * 58), extra.px, gray)
  }
  for (let x = 66; x < 1008; x += 23) rect(x, 1100, 12, 2, '#cfc1ab')
  p.drawImage(mark, 62, 1170, 104, 94)
  text('Llugaes', 181, 1242, 68, ink, 700, 'LoftSignature, Georgia, serif')
  text('蛋白的游戏快乐屋', 64, 1320, 46, ink, 400, 'LoftBrush, KaiTi, serif')
  text(shot ? '扫码看这张截图' : review ? '扫码读这篇评测' : '扫码打开游戏盒', 65, 1382, 30, vermilion, 600)
  const { data, size } = encode(postcardUrl(item), { ecc: 'M', border: 4 })
  const unit = Math.floor(266 / size)
  const cx = Math.round(880 - (unit * size) / 2),
    cy = Math.round(1269 - (unit * size) / 2)
  rect(cx, cy, unit * size, unit * size, '#ffffff')
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) if (data[i][j]) rect(cx + j * unit, cy + i * unit, unit, unit, '#11172e')
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export failed'))), 'image/png')
  )
}
