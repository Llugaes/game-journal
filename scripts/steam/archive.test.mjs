import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { createServer } from 'vite'
import sharp from 'sharp'

const json = async (name) => JSON.parse(await readFile(name, 'utf8'))

test('从游戏盒进入评测与相册，状态随链接传递', async (t) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => server.close())
  const { pageOf, hrefFor, collect, normal, searchIndex } = await server.ssrLoadModule('/src/lib/pages.ts')
  for (const page of ['shelf', 'detail', 'journey', 'album']) {
    const values =
      page === 'detail' ? { game: 'steam-123', photo: 'steam-41' } : { q: '东亰 & ×', year: '', for: 'steam-123' }
    const params = new URLSearchParams(hrefFor(page, values).slice(1))
    assert.equal(pageOf(params), page)
    assert.equal(params.has('year'), false)
    for (const [key, value] of Object.entries(values)) if (value) assert.equal(params.get(key), value)
  }
  const shot = (id, day) => ({ id, date: '2025-08-' + day, title: '钢魂' })
  const a = {
    id: 'psn-aa',
    title: '东亰',
    categories: ['PS4'],
    recordedAt: '2026-01-02',
    notes: [],
    review: { content: '试玩', postedAt: '2025-01-01', updatedAt: '2026-01-01' },
    screenshots: [shot('1', '11'), shot('2', '11'), shot('3', '12')],
  }
  const b = {
    id: 'psn-bb',
    title: a.title,
    categories: ['PS4'],
    notes: [{ id: 'n', date: '2024-01-02', feeling: '通关' }],
    screenshots: [shot('4', '11')],
    reviews: [{ content: '   ' }, { content: '无日期' }],
  }
  const { entries, photos } = collect([a, b])
  assert.deepEqual(
    photos.map((x) => x.shot.id),
    ['3', '1', '2', '4']
  )
  assert.deepEqual(
    entries.filter((x) => x.kind === '截图').map((x) => [x.game.id, x.date, x.shots.length]),
    [
      ['psn-aa', '2025-08-12', 1],
      ['psn-aa', '2025-08-11', 2],
      ['psn-bb', '2025-08-11', 1],
    ]
  )
  assert.deepEqual(
    entries.filter((x) => x.kind === '评测').map((x) => [x.date, x.index]),
    [
      ['2025-01-01', 0],
      ['', 1],
    ]
  )
  assert.equal(entries.filter((x) => x.kind === '随笔').length, 1)
  for (const term of ['东京', '试玩', '钢魂']) assert.ok(searchIndex(a).includes(normal(term)))
  assert.deepEqual(collect([]), { entries: [], photos: [] })
})

test('明信片只带公开定位信息，评测按编号找回原文，同名版本各自独立', async (t) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => server.close())
  const { postcardUrl, articleIndex, collect } = await server.ssrLoadModule('/src/lib/pages.ts')
  const base = 'https://llugaes.github.io/game-journal/'
  const games = (await json('public/journal-data.json')).games
  const { entries, photos } = collect(games)
  const urls = new Set()
  for (const game of games) {
    const url = postcardUrl({ kind: '游戏盒', game })
    assert.equal(url, base + '#game=' + game.id)
    assert.ok(!urls.has(url))
    urls.add(url)
  }
  for (const post of entries.filter((e) => e.kind === '评测')) {
    const url = postcardUrl(post)
    const route = new URLSearchParams(new URL(url).hash.slice(1))
    assert.equal(route.get('game'), post.game.id)
    assert.equal(articleIndex(post.game, route), post.index)
    assert.ok(!urls.has(url))
    urls.add(url)
  }
  for (const { game, shot } of photos) {
    const url = postcardUrl({ kind: '截图', game, shot })
    assert.equal(url, base + '#album&for=' + game.id + '&photo=' + shot.id)
    assert.ok(!urls.has(url))
    urls.add(url)
  }
  const review = { id: 'test & 作品' }
  const game = { id: 'x/y', reviews: [review] }
  const url = postcardUrl({ kind: '评测', game, review, index: 0 })
  const route = new URLSearchParams(new URL(url).hash.slice(1))
  assert.equal(route.get('game'), 'x/y')
  assert.equal(route.get('post'), review.id)
  assert.equal(articleIndex({ reviews: [{ id: 'later' }, review] }, route), 1)
  assert.equal(articleIndex({ reviews: [{ id: 'other' }] }, route), -1)
  assert.equal(articleIndex(game, new URLSearchParams('read=0')), 0)
  assert.equal(articleIndex(game, new URLSearchParams('read=-1')), -1)
  assert.equal(articleIndex(game, new URLSearchParams('read=99')), -1)
})

test('每份缩略封面有明确的同一游戏来源，展示时不按同名游戏串图', async () => {
  const jackets = await json('data/jackets.json'),
    others = await json('data/other-covers.json')
  const keys = [...Object.keys(jackets), ...Object.keys(others)]
  const files = await readdir('public/media/jackets')
  assert.equal(new Set(keys).size, keys.length)
  assert.deepEqual(files.sort(), keys.map((id) => id + '.webp').sort())
  for (const id of keys) {
    assert.match(id, /^(steam|switch|psn)-[a-z0-9-]+$/)
    if (jackets[id]) assert.ok(jackets[id].startsWith('/store_item_assets/steam/apps/' + id.slice(6) + '/'))
    else {
      const url = new URL(others[id].src)
      assert.equal(url.protocol, 'https:')
      assert.equal(url.search + url.hash + url.username + url.password, '')
      if (id.startsWith('steam-')) assert.ok(url.pathname.includes('/apps/' + id.slice(6) + '/'))
    }
    const { format, width, height } = await sharp('public/media/jackets/' + id + '.webp').metadata()
    assert.equal(format, 'webp', id)
    assert.ok(width > 0 && height > 0, id)
  }
})

test('PlayStation 每个版本按自己的原图地址命中本地封套', async (t) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => server.close())
  const { localCover } = await server.ssrLoadModule('/src/lib/useCaseArtwork.ts')
  const ps = (await json('public/journal-data.json')).games.filter((g) => g.id.startsWith('psn-'))
  assert.ok(ps.some((g) => g.id === 'psn-cusa01363-00'))
  for (const game of ps) {
    const path = 'media/jackets/' + game.id + '.webp'
    assert.equal(localCover(game), path, game.id)
    assert.equal(localCover({ ...game, caseCover: game.caseCover + '?w=240' }), path)
    assert.equal(localCover({ ...game, caseCover: game.caseCover + '/other' }), undefined)
    assert.equal(localCover({ ...game, caseCover: game.caseCover.replace('https:', 'http:') }), undefined)
  }
})

test('未加载的游戏盒按已核实的图片比例占位，防止阅读时跳动', async () => {
  const sizes = await json('data/case-sizes.json')
  const keys = new Set()
  for (const dir of ['jackets', 'box-art']) {
    for (const name of await readdir('public/media/' + dir)) {
      const path = 'media/' + dir + '/' + name
      const { width, height } = await sharp('public/' + path).metadata()
      if (dir === 'jackets' && width * 3 === height * 2) continue
      keys.add(path)
      assert.deepEqual(sizes[path], [width, height], path)
    }
  }
  assert.deepEqual(keys, new Set(Object.keys(sizes)))
})

test('公开游戏和照片的 ID 适合分享，图片按 ID 独立定位', async () => {
  const games = (await json('public/journal-data.json')).games
  const uniqueIds = (items) => {
    const seen = new Set()
    for (const { id } of items) {
      assert.match(id, /^[a-z0-9-]+$/)
      assert.ok(!seen.has(id), id)
      seen.add(id)
    }
  }
  uniqueIds(games)
  const shots = games.flatMap((g) => g.screenshots || [])
  uniqueIds(shots)
  for (const s of shots) {
    assert.match(s.src, /^media\/[A-Za-z0-9_/-]+\.(?:webp|jpg|png)$/)
    const img = await sharp('public/' + s.src).metadata()
    assert.deepEqual([s.width, s.height], [img.width, img.height], s.id)
  }
})

test('版本分组只关联明确编号，文章图片预留的尺寸与文件一致', async () => {
  const groups = await json('data/editions.json')
  const games = (await json('public/journal-data.json')).games
  const ids = new Set(games.map((g) => g.id))
  assert.equal(new Set(groups.flat()).size, groups.flat().length)
  for (const group of groups) {
    assert.ok(group.length > 1)
    for (const key of group) assert.ok(ids.has(key), key)
  }
  assert.ok(
    groups.some(
      (group) =>
        group.includes('steam-3681010') && group.includes('psn-ppsa29602-00') && group.includes('steam-4198760')
    )
  )
  for (const [name, dims] of Object.entries(await json('data/review-sizes.json'))) {
    assert.match(name, /^\/media\/[\w/-]+\.webp$/)
    const { width, height } = await sharp('public' + name).metadata()
    assert.deepEqual([width, height], dims, name)
  }
})
