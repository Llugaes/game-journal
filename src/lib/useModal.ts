import { useLayoutEffect, type RefObject } from 'react'

// A photo can be opened from a collector's insert, and a share dialog on top
// of a photo. Restore page scrolling only when the last modal has gone.
const opened = new Set<HTMLDialogElement>()
let base = ''
export function useModal(dialog: RefObject<HTMLDialogElement | null>, focus?: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = dialog.current!
    const previous = document.activeElement as HTMLElement | null
    if (!opened.size) base = document.body.style.overflow
    el.showModal()
    opened.add(el)
    document.body.style.overflow = 'hidden'
    focus?.current?.focus({ preventScroll: true })
    return () => {
      opened.delete(el)
      if (el.open) el.close()
      if (!opened.size) document.body.style.overflow = base
      if (previous?.isConnected && (!opened.size || previous.closest('dialog[open]')))
        previous.focus({ preventScroll: true })
    }
  }, [dialog, focus])
}
