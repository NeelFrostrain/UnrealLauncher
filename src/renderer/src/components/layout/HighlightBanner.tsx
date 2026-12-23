// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import React, { useState } from 'react'
import { X } from 'lucide-react'

export interface HighlightBannerProps {
  id?: string
  icon?: string | React.ReactNode
  badge?: string
  text?: string
  linkText?: string
  linkUrl?: string
  onLinkClick?: () => void
  onClose?: () => void
  dismissable?: boolean
  className?: string
}

export function HighlightBanner({
  id = 'demo_highlight_banner',
  icon = '🚀',
  badge = 'EARLY ACCESS:',
  text = "You're one of the first to unlock AI-powered plans for your Workspace.",
  linkText = 'Explore new plans',
  linkUrl,
  onLinkClick,
  onClose,
  dismissable = true,
  className = ''
}: HighlightBannerProps): React.ReactElement | null {
  const [visible, setVisible] = useState(() => {
    if (!dismissable) return true
    try {
      return localStorage.getItem(`highlight_banner_${id}_dismissed`) !== 'true'
    } catch {
      return true
    }
  })

  if (!visible) return null

  const handleDismiss = (): void => {
    setVisible(false)
    try {
      localStorage.setItem(`highlight_banner_${id}_dismissed`, 'true')
    } catch {
      // ignore
    }
    onClose?.()
  }

  const handleLink = (e: React.MouseEvent): void => {
    e.preventDefault()
    if (onLinkClick) {
      onLinkClick()
    } else if (linkUrl) {
      void window.electronAPI?.openExternal(linkUrl)
    } else {
      // Dispatch event to open command palette or navigate to about
      window.dispatchEvent(new CustomEvent('trigger-open-command-palette'))
    }
  }

  return (
    <aside
      role="banner"
      aria-label="Announcement banner"
      className={`w-full relative z-20 py-2 px-4 flex items-center justify-between gap-3 text-xs select-none transition-all duration-300 animate-in fade-in slide-in-from-top-1 ${className}`}
      style={{
        background:
          'linear-gradient(90deg, rgba(24, 24, 27, 0.96) 0%, rgba(120, 53, 15, 0.38) 30%, rgba(154, 52, 18, 0.35) 55%, rgba(24, 24, 27, 0.96) 100%)',
        borderTop: '1px solid rgba(251, 146, 60, 0.24)',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.3)'
      }}
    >
      {/* Left/Center Content */}
      <div className="flex items-center justify-center gap-2 min-w-0 flex-1">
        {icon && (
          <span className="shrink-0 text-sm leading-none flex items-center justify-center">
            {typeof icon === 'string' ? icon : icon}
          </span>
        )}
        <div className="flex items-center gap-1.5 flex-wrap truncate">
          {badge && <span className="font-bold text-white tracking-wide">{badge}</span>}
          <span className="text-white/90 truncate">{text}</span>
          {linkText && (
            <button
              onClick={handleLink}
              className="bg-transparent border-0 p-0 font-semibold text-orange-400 underline underline-offset-2 hover:text-orange-300 transition-colors cursor-pointer ml-1 inline-flex items-center gap-1 shrink-0"
            >
              {linkText}
            </button>
          )}
        </div>
      </div>

      {/* Dismiss Button */}
      {dismissable && (
        <button
          onClick={handleDismiss}
          aria-label="Dismiss banner"
          className="shrink-0 p-1 rounded-md text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          title="Dismiss"
        >
          <X size={14} />
        </button>
      )}
    </aside>
  )
  // return null
}

export default HighlightBanner
