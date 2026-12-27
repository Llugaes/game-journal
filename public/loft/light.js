;(() => {
  const key = 'loft-light'
  function light(value) {
    const dark = value === 'off'
    document.documentElement.dataset.light = dark ? 'off' : 'on'
    document.querySelectorAll('[data-switch-light]').forEach((button) => {
      const label = dark ? '开灯，切换至浅色' : '关灯，切换至深色'
      button.setAttribute('title', label)
      button.setAttribute('aria-label', label)
    })
  }
  function restore() {
    try {
      light(localStorage.getItem(key))
    } catch {
      light(document.documentElement.dataset.light)
    }
  }
  restore()
  window.addEventListener('pageshow', restore)
  window.addEventListener('storage', (e) => {
    if (e.key === key) light(e.newValue)
  })
  document.addEventListener('DOMContentLoaded', restore)
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-switch-light]')) return
    const value = document.documentElement.dataset.light === 'off' ? 'on' : 'off'
    light(value)
    try {
      localStorage.setItem(key, value)
    } catch {}
  })
})()
