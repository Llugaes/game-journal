import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { postcardUrl, type Keepsake } from '../lib/pages'
import { platformOf, platforms } from '../lib/journal'

export function Share({ item }: { item: Keepsake }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className="share-entry"
        aria-haspopup="dialog"
        aria-label={'分享' + item.kind + '，制作明信片'}
        onClick={() => setOpen(true)}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="4.5" width="20" height="15" rx="2" />
          <path d="m3 6 9 7 9-7m-18 12 6.2-6.3m11.8 6.3-6.2-6.3" />
        </svg>
        分享{item.kind}
      </button>
      {open &&
        createPortal(
          <CardDialog
            key={postcardUrl(item)}
            item={item}
            close={() => {
              setOpen(false)
              trigger.current?.focus({ preventScroll: true })
            }}
          />,
          document.body
        )}
    </>
  )
}

function CardDialog({ item, close }: { item: Keepsake; close: () => void }) {
  const element = useRef<HTMLDialogElement>(null)
  const link = useRef<HTMLInputElement>(null)
  const [notice, report] = useState('')
  const [image, setImage] = useState('')
  const [failed, setFailed] = useState(false)
  const url = postcardUrl(item)
  const name = item.game.title
  const caption = name + ' · ' + item.kind
  const file =
    item.game.id +
    '-' +
    (item.kind === '截图' ? item.shot.id : item.kind === '评测' ? 'review-' + item.index : 'case')
  useEffect(() => {
    const dialog = element.current!
    const overflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
    }
  }, [])
  useEffect(() => {
    let stopped = false,
      path = ''
    import('../lib/postcard')
      .then((module) => (stopped ? null : module.printCard(item)))
      .then((blob) => {
        if (stopped || !blob) return
        path = URL.createObjectURL(blob)
        setImage(path)
      })
      .catch(() => {
        if (!stopped) setFailed(true)
      })
    return () => {
      stopped = true
      if (path) URL.revokeObjectURL(path)
    }
  }, [item])
  const dismiss = () => {
    element.current?.close()
    close()
  }
  const select = () => {
    link.current?.focus()
    link.current?.select()
    report('链接已选中，可以长按或按 Ctrl / ⌘ + C 复制。')
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      report('已复制' + item.kind + '链接')
    } catch {
      select()
    }
  }
  async function send() {
    try {
      await navigator.share({ title: caption, url })
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) select()
    }
  }
  return (
    <dialog
      className="card-dialog"
      ref={element}
      aria-label={'分享' + item.kind}
      onCancel={(event) => {
        event.preventDefault()
        event.stopPropagation()
        dismiss()
      }}
      onClick={(event) => {
        event.stopPropagation()
        if (event.target === event.currentTarget) dismiss()
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="card-content">
        <header>
          <strong>来自快乐屋的明信片</strong>
          <button aria-label="关闭明信片" onClick={dismiss}>
            ×
          </button>
        </header>
        <div className="card-proof" aria-live="polite">
          {image ? (
            <img src={image} alt={caption + '，扫码打开' + item.kind} />
          ) : (
            <span>{failed ? '这次没能生成图片，仍可分享链接。' : '正在印明信片…'}</span>
          )}
        </div>
        <div className="card-info">
          <div className="card-origin">
            {platforms[platformOf(item.game)]}　/　{item.kind}
          </div>
          <h2>{name}</h2>
          <p>
            扫码{item.kind === '截图' ? '看这张截图' : item.kind === '评测' ? '读这篇评测' : '打开这盒游戏'}
            ，也可以复制链接。
          </p>
          <input
            aria-label="分享链接"
            ref={link}
            readOnly
            dir="ltr"
            value={url}
            onClick={(e) => e.currentTarget.select()}
          />
          <div className="card-ops">
            <button onClick={copy}>复制链接</button>
            {image && (
              <a href={image} download={'快乐屋-' + file + '.png'}>
                保存明信片
              </a>
            )}
            {typeof navigator.share === 'function' && (
              <button className="system-share" onClick={send}>
                用系统分享链接 ↗
              </button>
            )}
          </div>
          <div className="card-status" role="status">
            {notice}
          </div>
        </div>
      </div>
    </dialog>
  )
}
