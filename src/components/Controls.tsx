import { Icon } from './JournalHeader'
import { useEffect, useRef } from 'react'
import { animateHeading } from '../lib/headingMotion'
import { assetUrl } from '../lib/journal'
import type { JournalGame } from '../types'
import type { ChangeFilters } from '../lib/pages'
import type { ReactNode } from 'react'

export type IndexProps = { games: JournalGame[]; route: URLSearchParams; filter: ChangeFilters }

export function Heading({
  title,
  type,
  children,
}: {
  title: string
  type: 'shelf' | 'journey' | 'album'
  children: ReactNode
}) {
  const scene = useRef<HTMLElement>(null)
  useEffect(() => {
    if (scene.current) return animateHeading(scene.current, type)
  }, [type])
  return (
    <header ref={scene} className={`scene scene-${type}`}>
      <picture>
        <source media="(max-width: 820px)" srcSet={assetUrl(`loft/${type}-small.webp`)} />
        <img alt="" src={assetUrl(`loft/${type}.webp`)} fetchPriority="high" />
      </picture>
      <canvas className="scene-life" aria-hidden="true" hidden />
      <div className="wrap">
        <h1 tabIndex={-1}>
          {title}
          <i className="star" aria-hidden="true" />
        </h1>
        <div className="scene-caption">{children}</div>
      </div>
      <button className="scene-touch" data-pet="" type="button" aria-label="摸摸蛋白" hidden />
      <button className="scene-touch" data-lamp="" type="button" aria-label="开关台灯" hidden />
      <button data-pause-scene="" type="button" aria-label="暂停背景动画" hidden />
    </header>
  )
}

export function Finder({
  value,
  hint,
  onChange,
}: {
  value: string
  hint: string
  onChange: (v: string) => void
}) {
  return (
    <label className="finder">
      <Icon name="find" />
      <span className="sr-only">{hint}</span>
      <input type="search" placeholder={hint} onChange={(e) => onChange(e.target.value)} value={value} />
    </label>
  )
}
export function Choice({
  value,
  label,
  options,
  onChange,
}: {
  value: string
  label: string
  options: string[] | [string, string][]
  onChange: (v: string) => void
}) {
  return (
    <label className="choice">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{label}</option>
        {options.map((item) =>
          typeof item === 'string' ? (
            <option key={item}>{item}</option>
          ) : (
            <option key={item[0]} value={item[0]}>
              {item[1]}
            </option>
          )
        )}
      </select>
      <Icon name="right" />
    </label>
  )
}
export function Switcher({
  items,
  label,
  value,
  onChange,
}: {
  items: [string, string][]
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div role="group" aria-label={label} className="tabs">
      {items.map(([key, label]) => (
        <button key={key} aria-pressed={key === value} onClick={() => onChange(key)}>
          {label}
        </button>
      ))}
    </div>
  )
}
export function NoMatches({ clear }: { clear: () => void }) {
  return (
    <div className="message">
      <img src={assetUrl('loft/danbai.svg')} alt="" width="66" />
      <strong>没找到符合条件的记录</strong>
      <button onClick={clear}>清除筛选</button>
    </div>
  )
}
