// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { useEffect, useRef, useLayoutEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'

interface GlobalShortcutHandlers {
  /** Called when Ctrl+F is pressed on the projects page */
  onFocusSearch?: () => void
  /** Called when Ctrl+R is pressed */
  onRefresh?: () => void
  /** Called when Ctrl+N is pressed */
  onNew?: () => void
  /** Called when Ctrl+K is pressed — opens the command palette */
  onCommandPalette?: () => void
}

/**
 * Registers global keyboard shortcuts for the entire app.
 *
 * Ctrl/Cmd+1  → Engines page
 * Ctrl/Cmd+2  → Projects page
 * Ctrl/Cmd+3  → Settings page
 * Ctrl/Cmd+R  → Refresh (current page)
 * Ctrl/Cmd+N  → Add new (project or engine, depending on current page)
 * Ctrl/Cmd+F  → Focus search (projects page)
 * Ctrl/Cmd+K  → Command palette
 */
export function useGlobalShortcuts(handlers: GlobalShortcutHandlers = {}): void {
  const navigate = useNavigate()
  const location = useLocation()
  const handlersRef = useRef(handlers)
  // Keep ref current on every render — standard pattern for stable listener closures
  useLayoutEffect(() => {
    handlersRef.current = handlers
  }, [handlers])

  // Auto-refresh when the window regains focus after moving away from the app
  const hasBlurredRef = useRef<boolean>(false)
  const lastFocusRefreshRef = useRef<number>(Date.now())

  useEffect(() => {
    const handleBlur = (): void => {
      hasBlurredRef.current = true
    }

    const handleFocus = (): void => {
      if (!hasBlurredRef.current) return
      if (!handlersRef.current.onRefresh) return
      const now = Date.now()
      // Throttle focus refreshes to avoid repeated triggers if focus events arrive in bursts
      if (now - lastFocusRefreshRef.current < 1500) return
      lastFocusRefreshRef.current = now
      hasBlurredRef.current = false
      handlersRef.current.onRefresh()
    }

    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'hidden') {
        handleBlur()
      } else if (document.visibilityState === 'visible') {
        handleFocus()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    const unsubFocus = window.electronAPI?.onWindowFocus?.(handleFocus)
    const unsubBlur = window.electronAPI?.onWindowBlur?.(handleBlur)

    return () => {
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      unsubFocus?.()
      unsubBlur?.()
    }
  }, [])


  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const ctrl = e.ctrlKey || e.metaKey
      if (!ctrl) return

      // Don't fire shortcuts when typing in an input / textarea / contenteditable
      const tag = (e.target as HTMLElement)?.tagName
      const isEditable =
        tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable
      if (isEditable && e.key !== 'Escape') return

      switch (e.key) {
        case '1':
          e.preventDefault()
          navigate('/engines')
          break
        case '2':
          e.preventDefault()
          navigate('/projects')
          break
        case '3':
          e.preventDefault()
          navigate('/settings')
          break
        case 'r':
        case 'R':
          if (!isEditable) {
            e.preventDefault()
            handlersRef.current.onRefresh?.()
          }
          break
        case 'n':
        case 'N':
          if (!isEditable) {
            e.preventDefault()
            handlersRef.current.onNew?.()
          }
          break
        case 'f':
        case 'F':
          if (!isEditable && location.pathname.startsWith('/projects')) {
            e.preventDefault()
            handlersRef.current.onFocusSearch?.()
          }
          break
        case 'k':
        case 'K':
          if (!isEditable) {
            e.preventDefault()
            handlersRef.current.onCommandPalette?.()
          }
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigate, location.pathname])
}
