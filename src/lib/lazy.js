import { lazy } from 'react'

/*
 * React.lazy wrapper that exposes a `preload()` method.
 *
 * The chunk is still fetched on demand; `preload()` only lets the UI start
 * fetching it slightly earlier (for example on link hover or focus) so the
 * transition feels instant once the component is rendered.
 */
export function lazyWithPreload(loader) {
  let pending = null
  const load = () => {
    if (!pending) {
      pending = loader().catch((error) => {
        pending = null
        throw error
      })
    }
    return pending
  }

  const Component = lazy(load)
  Component.preload = () => {
    load().catch(() => {})
  }
  return Component
}
