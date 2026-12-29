// The cabinet and the home page share a Pages origin. Keep one set of
// joint animation, one preference, and an entirely optional pointer enhancement.
let mounted = false
export async function companion(canvas: HTMLCanvasElement, button: HTMLButtonElement) {
  if (
    mounted ||
    !location.pathname.startsWith('/game-journal/') ||
    !matchMedia('(any-pointer: fine)').matches
  )
    return
  mounted = true
  const base = new URL('../loft/', new URL(import.meta.env.BASE_URL, location.origin))
  // Same module graph as the home page. Fetch its nested imports in parallel
  // so a cold visit does not need four network round trips for the first paw.
  if (!matchMedia('(forced-colors: active)').matches) {
    for (const name of ['sprites.js?v=15', 'arrival.js?v=15', 'coat.js?v=15']) {
      const link = document.createElement('link')
      link.rel = 'modulepreload'
      link.href = new URL(name, base).href
      document.head.append(link)
    }
  }
  const style = document.createElement('link')
  style.rel = 'stylesheet'
  style.href = new URL('paws.css?v=4', base).href
  try {
    const loaded = new Promise<void>((resolve, reject) => {
      style.onload = () => resolve()
      style.onerror = reject
      document.head.append(style)
    })
    const [player] = await Promise.all([
      import(/* @vite-ignore */ new URL('player.js?v=18', base).href),
      loaded,
    ])
    if (canvas.isConnected && typeof player.playmate === 'function') player.playmate(canvas, button)
  } catch {
    // Mirrors of the journal can run independently without the parent site.
    style.remove()
    button.hidden = true
  }
}
