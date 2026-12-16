// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { useEffect, useState, lazy, Suspense } from 'react'
import { Minus, Square, Minimize2, X, MessageSquarePlus, MessageCircle, Heart, Bot } from 'lucide-react'
const FeedbackDialog = lazy(() => import('./FeedbackDialog'))
import { SupportModal } from '../ui/SupportModal'
import { getSetting } from '../../utils/settings'
import { useAppVersion } from '../../hooks'
import config from '../../../../config'

// const IS_MAC = navigator.platform.toLowerCase().includes('mac')
// const MOD = IS_MAC ? '⌘' : 'Ctrl'

// function Kbd({ k }: { k: string }): React.ReactElement {
//   return (
//     <kbd
//       className="inline-flex items-center justify-center px-1 py-0.5 text-[10px] font-mono font-semibold rounded select-none"
//       style={{
//         backgroundColor: 'var(--color-surface-card)',
//         border: '1px solid var(--color-border)',
//         color: 'var(--color-text-secondary)',
//         boxShadow: '0 1px 0 var(--color-border)',
//         minWidth: 20
//       }}
//     >
//       {k}
//     </kbd>
//   )
// }

interface TitlebarProps {
  aiOpen?: boolean
  onToggleAi?: () => void
}

const Titlebar = ({ aiOpen = false, onToggleAi }: TitlebarProps): React.ReactElement => {
  const [isMaximized, setIsMaximized] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [showButtons, setShowButtons] = useState(() => getSetting('showTitlebarButtons'))
  const appVersion = useAppVersion()

  const handleMinimize = (): void => window.electronAPI?.windowMinimize()
  const handleMaximize = (): void => {
    window.electronAPI?.windowMaximize()
    setIsMaximized((prev) => !prev)
  }
  const handleClose = (): void => window.electronAPI?.windowClose()

  // Auto-show support modal once per app version update
  useEffect(() => {
    if (!appVersion) return
    const key = 'unrealLauncher_lastSeenSupportModalVersion'
    const lastSeenVersion = localStorage.getItem(key)
    if (lastSeenVersion !== appVersion) {
      setSupportOpen(true)
      localStorage.setItem(key, appVersion)
    }
  }, [appVersion])

  useEffect(() => {
    window.electronAPI?.windowIsMaximized().then((maximized) => {
      setIsMaximized(!!maximized)
    })
    const unsub = window.electronAPI?.onWindowMaximizedChange?.((maximized) => {
      setIsMaximized(maximized)
    })

    // React to setting changes from the Settings page
    const onSettingChanged = (): void => setShowButtons(getSetting('showTitlebarButtons'))
    window.addEventListener('app-settings-changed', onSettingChanged)

    return () => {
      unsub?.()
      window.removeEventListener('app-settings-changed', onSettingChanged)
    }
  }, [])

  const drag = { WebkitAppRegion: 'drag' } as React.CSSProperties
  const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

  return (
    <>
      <div
        className="w-full h-8 flex items-center select-none shrink-0"
        style={{
          backgroundColor: 'var(--color-surface-elevated)',
          borderBottom: '1px solid var(--color-border)'
        }}
      >
        {/* <div className='flex mx-2 justify-center items-center'>
              <Kbd k={MOD} /> <span className='text-[10px] font-mono' style={{color: 'var(--color-text-secondary)'}}>+</span> <Kbd k="K" />
        </div>
         */}

        {/* Page toolbar actions slot (left side) */}
        <div id="titlebar-actions-slot" className="flex items-center h-full gap-1 px-1.5" style={noDrag} />

        {/* Draggable region */}
        <div className="flex-1 h-full" style={drag} />

        {/* Feedback + Discord + Support */}
        {showButtons && (
          <div className="flex items-center h-full gap-0.5 px-1" style={noDrag}>
            <button
              onClick={() => setFeedbackOpen(true)}
              className="group flex items-center h-7 px-2 text-[11px] font-medium cursor-pointer transition-colors"
              style={{
                borderRadius: 'var(--radius)',
                color: 'var(--color-text-muted)',
                backgroundColor: 'transparent'
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = 'var(--color-surface-card)')
              }
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              title="Feedback"
            >
              <MessageSquarePlus size={13} className="shrink-0" />
              <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-[64px] group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-200 whitespace-nowrap">
                Feedback
              </span>
            </button>
            <button
              onClick={() => window.electronAPI.openExternal(config.discordInvite)}
              className="group flex items-center h-7 px-2 text-[11px] font-medium cursor-pointer transition-colors"
              style={{
                borderRadius: 'var(--radius)',
                color: 'var(--color-text-muted)',
                backgroundColor: 'transparent'
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = 'var(--color-surface-card)')
              }
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              title="Join Discord"
            >
              <MessageCircle size={13} className="shrink-0" />
              <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-[56px] group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-200 whitespace-nowrap">
                Discord
              </span>
            </button>
            <button
              onClick={() => setSupportOpen(true)}
              className="group flex items-center h-7 px-2 text-[11px] font-semibold cursor-pointer transition-colors"
              style={{
                borderRadius: 'var(--radius)',
                color: '#ec4899',
                backgroundColor: 'transparent'
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor =
                  'color-mix(in srgb, #ec4899 12%, transparent)')
              }
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              title="Support & Donations"
            >
              <Heart size={13} fill="currentColor" className="shrink-0" />
              <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-[56px] group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-200 whitespace-nowrap">
                Support
              </span>
            </button>
            {/* Divider */}
            <div className="w-px h-4 mx-1" style={{ backgroundColor: 'var(--color-border)' }} />
          </div>
        )}

        {/* AI Assistant toggle */}
        {onToggleAi && (
          <div className="flex items-center h-full px-1" style={noDrag}>
            <button
              onClick={onToggleAi}
              className="group flex items-center h-7 px-2 text-[11px] font-medium cursor-pointer transition-colors"
              style={{
                borderRadius: 'var(--radius)',
                color: aiOpen ? 'var(--color-accent)' : 'var(--color-text-muted)',
                backgroundColor: aiOpen
                  ? 'color-mix(in srgb, var(--color-accent) 16%, transparent)'
                  : 'transparent'
              }}
              onMouseEnter={(e) => {
                if (!aiOpen) e.currentTarget.style.backgroundColor = 'var(--color-surface-card)'
              }}
              onMouseLeave={(e) => {
                if (!aiOpen) e.currentTarget.style.backgroundColor = 'transparent'
              }}
              title={aiOpen ? 'Close AI Assistant' : 'Open AI Assistant'}
              aria-label={aiOpen ? 'Close AI Assistant' : 'Open AI Assistant'}
              aria-pressed={aiOpen}
            >
              <Bot size={13} className="shrink-0" />
              <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-[40px] group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-200 whitespace-nowrap">
                AI
              </span>
            </button>
            <div className="w-px h-4 mx-1" style={{ backgroundColor: 'var(--color-border)' }} />
          </div>
        )}

        {/* Window controls */}
        <div className="flex items-center h-full" style={noDrag}>
          <button
            onClick={handleMinimize}
            className="w-11 h-full flex items-center justify-center transition-colors"
            style={{ color: 'var(--color-text-muted)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--color-text-primary)'
              e.currentTarget.style.backgroundColor = 'var(--color-surface-card)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--color-text-muted)'
              e.currentTarget.style.backgroundColor = 'transparent'
            }}
            title="Minimize"
          >
            <Minus size={14} />
          </button>
          <button
            onClick={handleMaximize}
            className="w-11 h-full flex items-center justify-center transition-colors"
            style={{ color: 'var(--color-text-muted)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--color-text-primary)'
              e.currentTarget.style.backgroundColor = 'var(--color-surface-card)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--color-text-muted)'
              e.currentTarget.style.backgroundColor = 'transparent'
            }}
            title={isMaximized ? 'Restore' : 'Maximize'}
          >
            {isMaximized ? <Minimize2 size={12} /> : <Square size={12} />}
          </button>
          <button
            onClick={handleClose}
            className="w-11 h-full flex items-center justify-center transition-colors"
            style={{ color: 'var(--color-text-muted)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#fff'
              e.currentTarget.style.backgroundColor = 'rgba(220,38,38,0.8)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--color-text-muted)'
              e.currentTarget.style.backgroundColor = 'transparent'
            }}
            title="Close"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <>
        <Suspense fallback={null}>
          {feedbackOpen && <FeedbackDialog onClose={() => setFeedbackOpen(false)} />}
        </Suspense>
        <SupportModal isOpen={supportOpen} onClose={() => setSupportOpen(false)} />
      </>
    </>
  )
}

export default Titlebar
