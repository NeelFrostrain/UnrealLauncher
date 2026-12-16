// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { useEffect, useState, useCallback, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import type { Project, TabType } from '../../types'
import { useProjectFavorites } from './useProjectFavorites'
import { useProjectFilters } from './useProjectFilters'
import { useProjectActions } from './useProjectActions'
import { useProjectLoader } from './useProjectLoader'
import { clearGitCache } from './useGitStatus'
import type { ViewMode } from '../../components/projects/ProjectsToolbar'
import {
  toMajorMinorVersion,
  type SortConfig,
  type EngineVersionFilter
} from '../../components/projects/projectUtils'
import { logActivity } from '../../utils/activityLogger'
import { setEnginesCache } from '../engines/useEngineCompatibility'

// Row height used by the manual scroll-based windowing in list mode
const LIST_ITEM_HEIGHT = 98
let hasInitialProjectScanRun = false

/* eslint-disable @typescript-eslint/explicit-function-return-type */
export function useProjectsPageState() {
  const location = useLocation()

  const [projects, setProjects] = useState<Project[]>([])
  const [currentTab, setCurrentTab] = useState<TabType>(() => {
    const p = location.pathname
    if (p === '/projects/favorites') return 'favorites'
    return 'all'
  })
  const [scanEpoch, setScanEpoch] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [calculatingSizes, setCalculatingSizes] = useState(false)
  const [addingProject, setAddingProject] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>(
    () => (localStorage.getItem('projectsViewMode') as ViewMode) ?? 'list'
  )
  const [sortConfig, setSortConfig] = useState<SortConfig>(() => {
    try {
      const saved = localStorage.getItem('projectsSortConfig')
      if (saved) return JSON.parse(saved) as SortConfig
    } catch {
      /* ignore */
    }
    return { key: 'lastOpenedAt', direction: 'desc' }
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [engineVersionFilter, setEngineVersionFilter] = useState<EngineVersionFilter>('all')
  const [displayStart, setDisplayStart] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const { favoritePaths, toggleFavoritePath: toggleFav } = useProjectFavorites()
  const { filterForTab, switchTab: switchTabFn } = useProjectFilters()

  const allProjectsRef = useRef<Project[]>([])
  const currentTabRef = useRef<TabType>(currentTab)
  const favoritePathsRef = useRef<string[]>(favoritePaths)
  const hiddenPathsRef = useRef<string[]>([])

  // Keep refs in sync on every render (no useEffect latency)
  currentTabRef.current = currentTab
  favoritePathsRef.current = favoritePaths

  const { loading, backgroundScanning, loadProjects } = useProjectLoader({
    allProjectsRef,
    currentTabRef,
    favoritePathsRef,
    hiddenPathsRef,
    filterForTab,
    setProjects,
    setScanEpoch
  })

  const { handleRefresh, handleLaunch, handleOpenDir, handleAddProject } = useProjectActions({
    currentTab,
    loadProjects
  })

  const [engineVersionOptions, setEngineVersionOptions] = useState<
    Array<{ value: string; label: string }>
  >(() => {
    try {
      const cached = localStorage.getItem('engineVersionOptionsCache')
      if (cached) return JSON.parse(cached) as Array<{ value: string; label: string }>
    } catch {
      /* ignore */
    }
    return [{ value: 'all', label: 'All versions' }]
  })

  const refreshEngineOptions = useCallback(async (): Promise<void> => {
    if (!window.electronAPI?.scanEngines) return
    try {
      const engines = await window.electronAPI.scanEngines()
      setEnginesCache(engines)
      const versions = new Set<string>()
      for (const engine of engines) {
        const raw = (engine.version ?? '').trim()
        if (raw && raw.toLowerCase() !== 'unknown') {
          const mm = toMajorMinorVersion(raw)
          versions.add(mm)
        }
      }
      for (const p of allProjectsRef.current) {
        const raw = (p.version ?? '').trim()
        if (raw && raw.toLowerCase() !== 'unknown' && !raw.startsWith('{')) {
          versions.add(toMajorMinorVersion(raw))
        }
      }
      const nextOptions = [{ value: 'all', label: 'All versions' }] as Array<{
        value: string
        label: string
      }>
      for (const version of [...versions].sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
      )) {
        nextOptions.push({ value: version, label: version })
      }
      nextOptions.push({ value: '__divider__', label: '' })
      nextOptions.push({ value: 'broken', label: 'No engine / missing' })
      try {
        localStorage.setItem('engineVersionOptionsCache', JSON.stringify(nextOptions))
      } catch {
        /* ignore */
      }
      setEngineVersionOptions(nextOptions)
    } catch {
      setEngineVersionOptions([{ value: 'all', label: 'All versions' }])
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    window.electronAPI
      ?.scanEngines()
      .then((engines) => {
        if (cancelled) return
        setEnginesCache(engines)
        const versions = new Set<string>()
        for (const engine of engines) {
          const raw = (engine.version ?? '').trim()
          if (raw && raw.toLowerCase() !== 'unknown') {
            const mm = toMajorMinorVersion(raw)
            versions.add(mm)
          }
        }
        for (const p of allProjectsRef.current) {
          const raw = (p.version ?? '').trim()
          if (raw && raw.toLowerCase() !== 'unknown' && !raw.startsWith('{')) {
            versions.add(toMajorMinorVersion(raw))
          }
        }
        const nextOptions = [{ value: 'all', label: 'All versions' }] as Array<{
          value: string
          label: string
        }>
        for (const version of [...versions].sort((a, b) =>
          a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
        )) {
          nextOptions.push({ value: version, label: version })
        }
        nextOptions.push({ value: '__divider__', label: '' })
        nextOptions.push({ value: 'broken', label: 'No engine / missing' })
        try {
          localStorage.setItem('engineVersionOptionsCache', JSON.stringify(nextOptions))
        } catch {
          /* ignore */
        }
        setEngineVersionOptions(nextOptions)
      })
      .catch(() => {
        if (!cancelled) {
          setEngineVersionOptions([{ value: 'all', label: 'All versions' }])
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  // Sync tab ↔ URL
  useEffect(() => {
    const p = location.pathname
    const tab: TabType = p === '/projects/favorites' ? 'favorites' : 'all'
    logActivity('Projects tab synced from route', { path: p, tab })
    setCurrentTab(tab)
    currentTabRef.current = tab
    if (allProjectsRef.current.length > 0) {
      setProjects(filterForTab(tab, allProjectsRef.current, favoritePathsRef.current))
    }
  }, [location.pathname, filterForTab])

  // Initial load: show saved projects (instant); run background scan once per session (use Refresh for manual re-scan)
  useEffect(() => {
    let isMounted = true
    loadProjects('saved').then(() => {
      if (!isMounted || hasInitialProjectScanRun) return
      hasInitialProjectScanRun = true
      return loadProjects('scan')
    })
    return () => {
      isMounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Tab / favorites mutations ──────────────────────────────────────

  const switchTab = useCallback(
    (tab: TabType): void => {
      logActivity('Projects tab switch requested', { from: currentTab, to: tab })
      clearGitCache()
      switchTabFn(
        tab,
        currentTab,
        allProjectsRef.current,
        setCurrentTab,
        setProjects,
        favoritePathsRef.current
      )
    },
    [switchTabFn, currentTab]
  )

  const toggleFavoritePath = useCallback(
    (projectPath: string): void => {
      logActivity('Project favorite toggled', { projectPath })
      toggleFav(projectPath, (updated) => {
        if (currentTab === 'favorites') {
          setProjects(filterForTab('favorites', allProjectsRef.current, updated))
        }
      })
    },
    [toggleFav, currentTab, filterForTab]
  )

  // ── UI state ─────────────────────────────────────────────────────────────────

  const toggleSearch = useCallback((): void => {
    setSearchOpen((prev) => {
      if (prev) setSearchQuery('')
      return !prev
    })
  }, [])

  const handleViewChange = useCallback((mode: ViewMode): void => {
    setViewMode(mode)
    localStorage.setItem('projectsViewMode', mode)
  }, [])

  const handleSortChange = useCallback((config: SortConfig): void => {
    setSortConfig(config)
    localStorage.setItem('projectsSortConfig', JSON.stringify(config))
  }, [])

  const handleListScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setDisplayStart(Math.max(0, Math.floor(e.currentTarget.scrollTop / LIST_ITEM_HEIGHT) - 5))
  }, [])

  const handleAddProjectClick = useCallback(
    () => handleAddProject({ addingProject, setAddingProject }),
    [handleAddProject, addingProject]
  )

  const handleRefreshClick = useCallback(() => {
    void refreshEngineOptions()
    return handleRefresh({ setRefreshing, setCalculatingSizes })
  }, [handleRefresh, refreshEngineOptions])

  return {
    projects,
    loading,
    currentTab,
    refreshing,
    backgroundScanning,
    calculatingSizes,
    addingProject,
    scanEpoch,
    viewMode,
    sortConfig,
    searchOpen,
    searchQuery,
    engineVersionFilter,
    engineVersionOptions,
    displayStart,
    containerRef,
    favoritePaths,
    allProjectsRef,
    switchTab,
    toggleFavoritePath,
    toggleSearch,
    handleViewChange,
    handleSortChange,
    handleAddProjectClick,
    handleRefreshClick,
    handleLaunch,
    handleOpenDir,
    handleListScroll,
    setSearchQuery,
    setEngineVersionFilter
  }
}
