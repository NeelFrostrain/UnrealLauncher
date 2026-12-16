// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  RefreshCw,
  Zap,
  ChevronDown,
  Check,
  Activity,
  Hammer,
  ArrowDown,
  ArrowUp,
  LayoutList,
  LayoutGrid,
  Menu
} from 'lucide-react'
import DropdownPortal from '../../components/ui/DropdownPortal'
import type { EngineCardProps } from '../../types'
import { Tabs } from '../../components/ui/Tabs'
import type { EngineViewMode } from './enginesPageState'

type EngineTab = 'engines' | 'plugins' | 'fab'

interface EnginesPageToolbarProps {
  activeTab: EngineTab
  engines: EngineCardProps[]
  activeEngine: EngineCardProps | null
  selectedEngine: EngineCardProps | null
  dropdownOpen: boolean
  dropdownAnchorRef: React.RefObject<HTMLButtonElement | null>
  scanning: boolean
  addingEngine: boolean
  sortDirection: 'asc' | 'desc'
  viewMode: EngineViewMode
  onTabChange: (tab: EngineTab) => void
  onScan: () => void
  onAddEngine: () => void
  onToggleSort: () => void
  onViewChange: (mode: EngineViewMode) => void
  onSelectEngine: (engine: EngineCardProps) => void
  onDropdownToggle: (open: boolean) => void
}

const TABS: { id: EngineTab; label: string }[] = [
  { id: 'engines', label: 'Installed' },
  { id: 'plugins', label: 'Plugins' },
  { id: 'fab', label: 'Fab' }
]

/**
 * Renders the toolbar for the EnginesPage
 */
export function EnginesPageToolbar({
  activeTab,
  engines,
  activeEngine,
  selectedEngine: _selectedEngine,
  dropdownOpen,
  dropdownAnchorRef,
  scanning,
  addingEngine,
  sortDirection,
  viewMode,
  onTabChange,
  onScan,
  onAddEngine,
  onToggleSort,
  onViewChange,
  onSelectEngine,
  onDropdownToggle
}: EnginesPageToolbarProps): React.ReactElement {
  const navigate = useNavigate()
  const [titlebarSlot, setTitlebarSlot] = useState<HTMLElement | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setTitlebarSlot(document.getElementById('titlebar-actions-slot'))
    return () => {
      if (menuTimerRef.current) clearTimeout(menuTimerRef.current)
    }
  }, [])

  const openMenu = (): void => {
    if (menuTimerRef.current) clearTimeout(menuTimerRef.current)
    setMenuOpen(true)
  }

  const closeMenuDelayed = (): void => {
    if (menuTimerRef.current) clearTimeout(menuTimerRef.current)
    menuTimerRef.current = setTimeout(() => setMenuOpen(false), 120)
  }

  const menuNode = (
    <div className="flex items-center gap-0.5 shrink-0">
      <div
        className="relative"
        onMouseEnter={openMenu}
        onMouseLeave={closeMenuDelayed}
      >
        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Engines options menu"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="h-7 flex items-center gap-1 px-2 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
          style={{
            borderRadius: 'var(--radius)',
            backgroundColor: menuOpen ? 'var(--color-surface-card)' : 'transparent',
            color: menuOpen ? 'var(--color-text-primary)' : 'var(--color-text-muted)'
          }}
          title="Tasks, VS Status, View & Sort"
        >
          <Menu size={12} style={{ color: menuOpen ? 'var(--color-accent)' : 'var(--color-text-muted)' }} />
          <span>Menu</span>
        </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute left-0 top-full mt-1.5 z-50 py-1.5 px-1 w-48"
          style={{
            backgroundColor: 'var(--color-surface-elevated)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
            fontSize: '12px'
          }}
        >
          <button
            role="menuitem"
            onClick={() => {
              navigate('/tasks')
              setMenuOpen(false)
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded transition-colors cursor-pointer hover:bg-white/5"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <Activity size={13} style={{ color: 'var(--color-text-muted)' }} />
            <span>Tasks</span>
          </button>

          <button
            role="menuitem"
            onClick={() => {
              navigate('/vs-status')
              setMenuOpen(false)
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded transition-colors cursor-pointer hover:bg-white/5"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <Hammer size={13} style={{ color: 'var(--color-text-muted)' }} />
            <span>VS Status</span>
          </button>

          {activeTab === 'engines' && (
            <>
              <div className="my-1 mx-2" style={{ borderTop: '1px solid var(--color-border)' }} />

              <button
                role="menuitem"
                onClick={() => {
                  onViewChange('list')
                  setMenuOpen(false)
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded transition-colors cursor-pointer hover:bg-white/5"
                style={{
                  color: viewMode === 'list' ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                  backgroundColor:
                    viewMode === 'list'
                      ? 'color-mix(in srgb, var(--color-accent) 8%, transparent)'
                      : undefined
                }}
              >
                <span className="flex items-center gap-2">
                  <LayoutList size={13} />
                  <span>List View</span>
                </span>
                {viewMode === 'list' && <Check size={12} />}
              </button>

              <button
                role="menuitem"
                onClick={() => {
                  onViewChange('grid')
                  setMenuOpen(false)
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded transition-colors cursor-pointer hover:bg-white/5"
                style={{
                  color: viewMode === 'grid' ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                  backgroundColor:
                    viewMode === 'grid'
                      ? 'color-mix(in srgb, var(--color-accent) 8%, transparent)'
                      : undefined
                }}
              >
                <span className="flex items-center gap-2">
                  <LayoutGrid size={13} />
                  <span>Grid View</span>
                </span>
                {viewMode === 'grid' && <Check size={12} />}
              </button>

              <div className="my-1 mx-2" style={{ borderTop: '1px solid var(--color-border)' }} />

              <button
                role="menuitem"
                onClick={() => {
                  onToggleSort()
                  setMenuOpen(false)
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded transition-colors cursor-pointer hover:bg-white/5"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                <span className="flex items-center gap-2">
                  {sortDirection === 'desc' ? (
                    <ArrowDown size={13} style={{ color: 'var(--color-text-muted)' }} />
                  ) : (
                    <ArrowUp size={13} style={{ color: 'var(--color-text-muted)' }} />
                  )}
                  <span>Sort: {sortDirection === 'desc' ? 'Newest' : 'Oldest'}</span>
                </span>
              </button>
            </>
          )}
        </div>
      )}
      </div>

      {activeTab === 'engines' && (
        <button
          onClick={onScan}
          disabled={scanning}
          aria-label="Scan for engines"
          className={`h-7 flex items-center justify-center gap-1 text-[11px] font-medium transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${scanning ? 'px-2' : 'w-7'}`}
          style={{
            borderRadius: 'var(--radius)',
            backgroundColor: 'transparent',
            color: 'var(--color-text-muted)'
          }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.backgroundColor = 'var(--color-surface-card)')
          }
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          title="Scan for engines"
        >
          <RefreshCw
            size={13}
            className={scanning ? 'animate-spin' : ''}
            style={{ color: scanning ? 'var(--color-accent)' : undefined }}
          />
          {scanning && <span>Scanning…</span>}
        </button>
      )}
    </div>
  )

  return (
    <div
      className="flex flex-wrap items-center gap-3 py-3 shrink-0 border-b"
      style={{ borderColor: 'var(--color-border)' }}
    >
      <Tabs tabs={TABS} activeTab={activeTab} onChange={onTabChange} />

      <div className="flex-1" />

      {titlebarSlot ? createPortal(menuNode, titlebarSlot) : menuNode}

      {/* Actions */}
      <div className="flex items-center gap-1">
        {activeTab === 'plugins' && engines.length > 1 && (
          <>
            <button
              ref={dropdownAnchorRef}
              onClick={() => onDropdownToggle(!dropdownOpen)}
              className="h-7 flex items-center gap-1 px-2 text-xs font-medium transition-all cursor-pointer whitespace-nowrap"
              style={{
                borderRadius: 'var(--radius)',
                backgroundColor: 'var(--color-surface-card)',
                color: 'var(--color-text-secondary)',
                border: '1px solid var(--color-border)'
              }}
            >
              <Zap size={11} style={{ color: 'var(--color-accent)' }} />
              UE {activeEngine?.version ?? '—'}
              <ChevronDown
                size={11}
                style={{ color: 'var(--color-text-muted)' }}
                className={
                  dropdownOpen ? 'rotate-180 transition-transform' : 'transition-transform'
                }
              />
            </button>
            <DropdownPortal
              open={dropdownOpen}
              anchorRef={dropdownAnchorRef}
              onClose={() => onDropdownToggle(false)}
            >
              {engines.map((e) => {
                const isActive = activeEngine?.directoryPath === e.directoryPath
                return (
                  <button
                    key={e.directoryPath}
                    onClick={() => {
                      onSelectEngine(e)
                      onDropdownToggle(false)
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors cursor-pointer"
                    style={{
                      color: isActive ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                      backgroundColor: isActive
                        ? 'color-mix(in srgb, var(--color-accent) 10%, transparent)'
                        : 'transparent'
                    }}
                    onMouseEnter={(el) => {
                      if (!isActive)
                        el.currentTarget.style.backgroundColor = 'var(--color-surface-elevated)'
                    }}
                    onMouseLeave={(el) => {
                      if (!isActive) el.currentTarget.style.backgroundColor = 'transparent'
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <Zap
                        size={11}
                        style={{
                          color: isActive ? 'var(--color-accent)' : 'var(--color-text-muted)'
                        }}
                      />
                      UE {e.version}
                    </div>
                    {isActive && <Check size={11} style={{ color: 'var(--color-accent)' }} />}
                  </button>
                )
              })}
            </DropdownPortal>
          </>
        )}
        {activeTab === 'engines' && (
          <button
            onClick={onAddEngine}
            disabled={addingEngine}
            className="h-7 flex items-center gap-1 px-2.5 text-xs font-semibold text-white transition-all disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            style={{ borderRadius: 'var(--radius)', backgroundColor: 'var(--color-accent)' }}
            title="Add engine manually"
          >
            <Plus size={12} />
            <span>Add Engine</span>
          </button>
        )}
      </div>
    </div>
  )
}
