// Copyright (c) 2026 NeelFrostrain. All rights reserved.

import { useEffect, useRef, useState, type FC } from 'react'
import { createPortal } from 'react-dom'
import {
  Plus,
  RefreshCw,
  Search,
  LayoutGrid,
  LayoutList,
  History,
  Filter,
  Menu,
  Check,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronRight,
  X
} from 'lucide-react'
import type { TabType } from '../../types'
import {
  SORT_OPTIONS,
  type SortConfig,
  type SortKey,
  type EngineVersionFilter
} from './projectUtils'

import { Tabs } from '../ui/Tabs'

export type ViewMode = 'list' | 'grid'

interface ProjectsToolbarProps {
  tabs: Array<{ id: TabType; label: string; icon?: React.ReactNode }>
  currentTab: TabType
  searchOpen: boolean
  searchQuery: string
  refreshing: boolean
  backgroundScanning: boolean
  calculatingSizes: boolean
  addingProject: boolean
  viewMode: ViewMode
  sortConfig: SortConfig
  onTabClick: (tab: TabType) => void
  onToggleSearch: () => void
  onSearchChange: (value: string) => void
  onAddProject: () => void
  onRefresh: () => void
  onOpenHistory: () => void
  onViewChange: (mode: ViewMode) => void
  onSortChange: (config: SortConfig) => void
  engineVersionFilter: EngineVersionFilter
  engineVersionOptions: Array<{ value: string; label: string }>
  onEngineVersionChange: (value: EngineVersionFilter) => void
}

const ProjectsToolbar: FC<ProjectsToolbarProps> = ({
  tabs,
  currentTab,
  searchOpen,
  searchQuery,
  refreshing,
  backgroundScanning,
  calculatingSizes,
  addingProject,
  viewMode,
  sortConfig,
  onTabClick,
  onToggleSearch,
  onSearchChange,
  onAddProject,
  onRefresh,
  onOpenHistory,
  onViewChange,
  onSortChange,
  engineVersionFilter,
  engineVersionOptions,
  onEngineVersionChange
}) => {
  const [titlebarSlot, setTitlebarSlot] = useState<HTMLElement | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSub, setActiveSub] = useState<'sort' | 'filter' | null>(null)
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
    menuTimerRef.current = setTimeout(() => {
      setMenuOpen(false)
      setActiveSub(null)
    }, 120)
  }

  const isBusy = refreshing || backgroundScanning || calculatingSizes
  const activeSortLabel = SORT_OPTIONS.find((o) => o.key === sortConfig.key)?.label ?? 'Sort'
  const activeFilterLabel =
    engineVersionOptions.find((o) => o.value === engineVersionFilter)?.label ?? 'All'

  const handleSortKey = (key: SortKey): void => {
    if (sortConfig.key === key) {
      onSortChange({ key, direction: sortConfig.direction === 'asc' ? 'desc' : 'asc' })
    } else {
      onSortChange({ key, direction: key === 'name' || key === 'version' ? 'asc' : 'desc' })
    }
    setMenuOpen(false)
    setActiveSub(null)
  }

  const actions = (
    <div className="flex items-center gap-0.5 shrink-0">
      {/* Merged Actions Dropdown (opens on hover or click) */}
      <div className="relative" onMouseEnter={openMenu} onMouseLeave={closeMenuDelayed}>
        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Project options menu"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="h-7 flex items-center gap-1 px-2 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
          style={{
            borderRadius: 'var(--radius)',
            backgroundColor: menuOpen ? 'var(--color-surface-card)' : 'transparent',
            color: menuOpen ? 'var(--color-text-primary)' : 'var(--color-text-muted)'
          }}
          title="Sort, Filter, View, History, Search & Refresh"
        >
          <Menu
            size={12}
            style={{ color: menuOpen ? 'var(--color-accent)' : 'var(--color-text-muted)' }}
          />
          <span>Menu</span>
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute left-0 top-full mt-1.5 z-50 py-1.5 px-1 w-52"
            style={{
              backgroundColor: 'var(--color-surface-elevated)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
              fontSize: '12px'
            }}
          >
            {/* Sort Submenu */}
            <div className="relative" onMouseEnter={() => setActiveSub('sort')}>
              <button
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={activeSub === 'sort'}
                onClick={() => setActiveSub((s) => (s === 'sort' ? null : 'sort'))}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded transition-colors cursor-pointer hover:bg-white/5"
                style={{
                  color:
                    activeSub === 'sort'
                      ? 'var(--color-text-primary)'
                      : 'var(--color-text-secondary)',
                  backgroundColor: activeSub === 'sort' ? 'rgba(255,255,255,0.04)' : 'transparent'
                }}
              >
                <span className="flex items-center gap-2">
                  <ArrowUpDown size={13} style={{ color: 'var(--color-text-muted)' }} />
                  <span>Sort</span>
                </span>
                <span
                  className="flex items-center gap-1 text-[10px]"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  <span className="truncate max-w-20">{activeSortLabel}</span>
                  <ChevronRight size={11} />
                </span>
              </button>

              {activeSub === 'sort' && (
                <div
                  className="absolute left-full top-0 ml-1 z-50 py-1.5 w-44"
                  style={{
                    backgroundColor: 'var(--color-surface-elevated)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                    fontSize: '12px'
                  }}
                >
                  <div
                    className="flex items-center gap-1 mx-2 mb-1.5 p-0.5 rounded"
                    style={{ backgroundColor: 'var(--color-surface-card)' }}
                  >
                    {(['asc', 'desc'] as const).map((dir) => (
                      <button
                        key={dir}
                        onClick={() => onSortChange({ ...sortConfig, direction: dir })}
                        className="flex-1 flex items-center justify-center gap-1 py-0.5 rounded cursor-pointer transition-all"
                        style={{
                          fontSize: '11px',
                          fontWeight: sortConfig.direction === dir ? 600 : 400,
                          backgroundColor:
                            sortConfig.direction === dir
                              ? 'color-mix(in srgb, var(--color-accent) 20%, var(--color-surface-elevated))'
                              : 'transparent',
                          color:
                            sortConfig.direction === dir
                              ? 'var(--color-accent)'
                              : 'var(--color-text-muted)'
                        }}
                      >
                        {dir === 'asc' ? <ArrowUp size={9} /> : <ArrowDown size={9} />}
                        {dir === 'asc' ? 'Asc' : 'Desc'}
                      </button>
                    ))}
                  </div>
                  <div
                    className="mx-2 mb-1"
                    style={{ height: '1px', backgroundColor: 'var(--color-border)' }}
                  />
                  {SORT_OPTIONS.map((opt) => {
                    const isActive = sortConfig.key === opt.key
                    return (
                      <button
                        key={opt.key}
                        onClick={() => handleSortKey(opt.key)}
                        className="w-full flex items-center justify-between gap-2 px-3 py-1 rounded transition-colors cursor-pointer hover:bg-white/5"
                        style={{
                          fontSize: '12px',
                          color: isActive ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                          backgroundColor: isActive
                            ? 'color-mix(in srgb, var(--color-accent) 8%, transparent)'
                            : undefined
                        }}
                      >
                        <span>{opt.label}</span>
                        {isActive && (
                          <Check
                            size={11}
                            style={{ color: 'var(--color-accent)', flexShrink: 0 }}
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Engine Version Filter Submenu */}
            <div className="relative" onMouseEnter={() => setActiveSub('filter')}>
              <button
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={activeSub === 'filter'}
                onClick={() => setActiveSub((s) => (s === 'filter' ? null : 'filter'))}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded transition-colors cursor-pointer hover:bg-white/5"
                style={{
                  color:
                    activeSub === 'filter'
                      ? 'var(--color-text-primary)'
                      : 'var(--color-text-secondary)',
                  backgroundColor: activeSub === 'filter' ? 'rgba(255,255,255,0.04)' : 'transparent'
                }}
              >
                <span className="flex items-center gap-2">
                  <Filter size={13} style={{ color: 'var(--color-text-muted)' }} />
                  <span>Filter</span>
                </span>
                <span
                  className="flex items-center gap-1 text-[10px]"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  <span className="truncate max-w-20">
                    {engineVersionFilter === 'all' ? 'All' : activeFilterLabel}
                  </span>
                  <ChevronRight size={11} />
                </span>
              </button>

              {activeSub === 'filter' && (
                <div
                  className="absolute left-full top-0 ml-1 z-50 py-1.5 px-1 w-48"
                  style={{
                    backgroundColor: 'var(--color-surface-elevated)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                    fontSize: '12px'
                  }}
                >
                  {engineVersionOptions.map((option) => {
                    if (option.value === '__divider__') {
                      return (
                        <div
                          key="__divider__"
                          className="my-1 mx-2"
                          style={{ borderTop: '1px solid var(--color-border)' }}
                        />
                      )
                    }
                    const isBroken = option.value === 'broken'
                    const isActive = engineVersionFilter === (option.value as EngineVersionFilter)
                    return (
                      <button
                        key={option.value}
                        onClick={() => {
                          onEngineVersionChange(option.value as EngineVersionFilter)
                          setMenuOpen(false)
                          setActiveSub(null)
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded transition-colors cursor-pointer hover:bg-white/5"
                        style={{
                          color: isActive
                            ? 'var(--color-accent)'
                            : isBroken
                              ? 'color-mix(in srgb, #f87171 80%, var(--color-text-muted))'
                              : 'var(--color-text-secondary)',
                          backgroundColor: isActive
                            ? 'color-mix(in srgb, var(--color-accent) 8%, transparent)'
                            : undefined,
                          fontSize: '12px'
                        }}
                      >
                        <span className="truncate">{option.label}</span>
                        {isActive && (
                          <Check
                            size={11}
                            style={{ color: 'var(--color-accent)', flexShrink: 0 }}
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="my-1 mx-2" style={{ borderTop: '1px solid var(--color-border)' }} />

            <button
              role="menuitem"
              onMouseEnter={() => setActiveSub(null)}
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
              onMouseEnter={() => setActiveSub(null)}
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
              onMouseEnter={() => setActiveSub(null)}
              onClick={() => {
                onOpenHistory()
                setMenuOpen(false)
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded transition-colors cursor-pointer hover:bg-white/5"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              <History size={13} style={{ color: 'var(--color-text-muted)' }} />
              <span>Project History</span>
            </button>
          </div>
        )}
      </div>

      {/* Search */}
      <button
        onClick={() => {
          if (searchOpen && searchQuery) onSearchChange('')
          onToggleSearch()
        }}
        aria-label={searchOpen ? 'Close search' : 'Open search'}
        aria-pressed={searchOpen}
        className="h-7 w-7 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        style={{
          borderRadius: 'var(--radius)',
          backgroundColor: searchOpen
            ? 'color-mix(in srgb, var(--color-accent) 16%, transparent)'
            : 'transparent',
          color: searchOpen ? 'var(--color-accent)' : 'var(--color-text-muted)'
        }}
        onMouseEnter={(e) => {
          if (!searchOpen) e.currentTarget.style.backgroundColor = 'var(--color-surface-card)'
        }}
        onMouseLeave={(e) => {
          if (!searchOpen) e.currentTarget.style.backgroundColor = 'transparent'
        }}
        title="Search projects"
      >
        <Search size={13} />
      </button>

      {/* Refresh */}
      <button
        onClick={onRefresh}
        disabled={refreshing || backgroundScanning}
        aria-label="Refresh project list"
        className={`h-7 flex items-center justify-center gap-1 text-[11px] font-medium transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${isBusy ? 'px-2' : 'w-7'}`}
        style={{
          borderRadius: 'var(--radius)',
          backgroundColor: 'transparent',
          color: 'var(--color-text-muted)'
        }}
        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-card)')}
        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
        title="Refresh project list"
      >
        <RefreshCw
          size={13}
          className={isBusy ? 'animate-spin' : ''}
          style={{ color: isBusy ? 'var(--color-accent)' : undefined }}
        />
        {isBusy && (
          <span>
            {refreshing ? 'Refreshing…' : calculatingSizes ? 'Calculating…' : 'Scanning…'}
          </span>
        )}
      </button>
    </div>
  )

  const addProjectButton = (
    <button
      onClick={onAddProject}
      disabled={addingProject}
      className="h-7 flex items-center gap-1 px-2.5 text-xs font-semibold text-white transition-all disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
      style={{
        borderRadius: 'var(--radius)',
        backgroundColor: 'var(--color-accent)'
      }}
      title="Add Project"
    >
      <Plus size={12} />
      <span>Add Project</span>
    </button>
  )

  return (
    <div
      className="flex items-center gap-3 py-3 shrink-0 border-b"
      style={{ borderColor: 'var(--color-border)' }}
    >
      {/* Left: Tabs + Search */}
      <div className="flex items-stretch gap-2 min-w-0">
        <Tabs tabs={tabs} activeTab={currentTab} onChange={onTabClick} />
        {searchOpen && (
          <div
            className="flex items-center gap-2 px-3 rounded-xl w-64"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-surface-card) 70%, transparent)',
              border: '1px solid var(--color-border)',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
            }}
          >
            <Search size={13} className="shrink-0" style={{ color: 'var(--color-text-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  onSearchChange('')
                  onToggleSearch()
                }
              }}
              placeholder="Search projects…"
              autoFocus
              className="w-full bg-transparent outline-none text-xs"
              style={{ color: 'var(--color-text-primary)' }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="p-0.5 rounded hover:bg-white/5 cursor-pointer shrink-0"
                style={{ color: 'var(--color-text-muted)' }}
                title="Clear search"
                aria-label="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Titlebar Menu portal (fallback inline if slot not mounted) */}
      {titlebarSlot ? (
        createPortal(actions, titlebarSlot)
      ) : (
        <div className="ml-auto flex items-center gap-1">{actions}</div>
      )}

      {/* Right: Add Project */}
      <div className={titlebarSlot ? 'ml-auto shrink-0' : 'shrink-0'}>{addProjectButton}</div>
    </div>
  )
}

export default ProjectsToolbar
