import { useEffect, useRef } from 'react'
import { companion } from '../lib/companion'
import { assetUrl } from '../lib/journal'
import { labels, type Page } from '../lib/pages'

export function Icon({ name, extra = '' }: { name: string; extra?: string }) {
  return (
    <svg className={`ico ${extra}`} aria-hidden="true">
      <use href={assetUrl('loft/icons.svg#' + name)} />
    </svg>
  )
}
export function Logo() {
  return (
    <a className="word" href="../" aria-label="Llugaes 首页">
      <img src={assetUrl('loft/danbai-mark.webp')} alt="" />
      <span>Llugaes</span>
    </a>
  )
}
export function JournalHeader({ view }: { view: Page }) {
  return (
    <header className={`mast${view === 'detail' ? '' : ' over'}`}>
      <div className="wrap mast-inner">
        <Logo />
        <nav aria-label="主导航">
          <a href="../">首页</a>
          {Object.entries(labels).map(([id, text]) => (
            <a
              key={id}
              href={'#' + id}
              aria-current={view === id || (view === 'detail' && id === 'shelf') ? 'page' : undefined}
            >
              {text}
            </a>
          ))}
          <a href="../#about">关于</a>
        </nav>
        <div className="site-tools">
          <button
            data-switch-light=""
            aria-label={
              document.documentElement.dataset.light === 'off' ? '开灯，切换至浅色' : '关灯，切换至深色'
            }
          >
            <Icon name="moon" extra="moon" />
            <Icon name="sun" extra="sun" />
          </button>
          <a href="https://github.com/Llugaes" aria-label="GitHub">
            <Icon name="mark" />
          </a>
        </div>
      </div>
    </header>
  )
}
export function Footer() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (canvas.current && toggle.current) void companion(canvas.current, toggle.current)
  }, [])
  return (
    <footer className="foot">
      <div className="wrap">
        <Logo />
        <canvas data-companion="" ref={canvas} hidden aria-hidden="true" />
        <button className="foot-cat" type="button" hidden ref={toggle} aria-pressed="true">
          蛋白鼠标
        </button>
        <a href="../#written">最近写的</a>
        <a href="../#calendar">蛋白单机日历</a>
        <a href="https://steamcommunity.com/profiles/76561198256716552/">Steam</a>
        <a href="https://github.com/Llugaes">GitHub</a>
        <button
          className="end"
          onClick={() => {
            window.scrollTo(0, 0)
            document.querySelector<HTMLElement>('.mast a')?.focus({ preventScroll: true })
          }}
        >
          回顶部 ↑
        </button>
      </div>
    </footer>
  )
}
