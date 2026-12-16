// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { useEffect, useMemo } from 'react'
import PageWrapper from '@renderer/layout/PageWrapper'
import {
  dedupeEngineList,
  normalizeEnginePathKey,
  sortEngineList
} from '../../utils/enginePathUtils'
import {
  useEngineActions,
  useGlobalShortcuts,
  setEnginesCache,
  clearEngineCompatibilityCache
} from '../../hooks'
import { useEnginesPageState } from './enginesPageState'
import { EnginesPageToolbar } from './enginesPageToolbar'
import { EnginesPageContent } from './enginesPageContent'

const EnginesPage = (): React.ReactElement => {
  const state = useEnginesPageState()
  const {
    scanning,
    addingEngine,
    handleScan,
    handleLaunch,
    handleOpenDir,
    handleDelete,
    handleAddEngine,
    handleUpdateAlias
  } = useEngineActions(state.setEngines)

  useGlobalShortcuts({
    onRefresh: () => {
      if (!scanning && !addingEngine) {
        handleScan()
      }
    },
    onNew: handleAddEngine
  })

  // Receive action commands dispatched from the mini palette window
  useEffect(() => {
    const handler = (e: Event): void => {
      const { commandId } = (e as CustomEvent<{ commandId: string }>).detail
      if (commandId === 'action-refresh') handleScan()
      else if (commandId === 'action-add-engine') handleAddEngine()
    }
    window.addEventListener('palette-action', handler)
    return () => window.removeEventListener('palette-action', handler)
  }, [handleScan, handleAddEngine])

  const { setEngines, setLoading } = state

  // Load engines on mount
  useEffect(() => {
    const load = async (): Promise<void> => {
      if (!window.electronAPI) {
        setLoading(false)
        return
      }

      setLoading(true)
      try {
        const savedEngines = await window.electronAPI.loadSavedEngines()
        if (savedEngines.length > 0) {
          const deduped = dedupeEngineList(savedEngines)
          setEngines(deduped)
          setEnginesCache(sortEngineList(deduped, 'desc'))
          setLoading(false)
        }

        const engines = await window.electronAPI.scanEngines()
        const deduped = dedupeEngineList(engines)
        setEngines(deduped)
        setEnginesCache(sortEngineList(deduped, 'desc'))
        clearEngineCompatibilityCache()
      } catch (err) {
        console.error('Failed to load engines:', err)
      } finally {
        setLoading(false)
      }
    }

    load()

    if (window.electronAPI) {
      return window.electronAPI.onSizeCalculated((data) => {
        if (data.type === 'engine')
          setEngines((prev) =>
            prev.map((e) =>
              normalizeEnginePathKey(e.directoryPath) === normalizeEnginePathKey(data.path)
                ? { ...e, folderSize: data.size }
                : e
            )
          )
      })
    }
    return () => {}
  }, [setEngines, setLoading])

  const sortedEngines = useMemo(() => {
    return sortEngineList(state.engines, state.sortDirection)
  }, [state.engines, state.sortDirection])

  return (
    <PageWrapper>
      <EnginesPageToolbar
        activeTab={state.activeTab}
        engines={sortedEngines}
        activeEngine={state.activeEngine}
        selectedEngine={state.selectedEngine}
        dropdownOpen={state.dropdownOpen}
        dropdownAnchorRef={state.dropdownAnchorRef as React.RefObject<HTMLButtonElement | null>}
        scanning={scanning}
        addingEngine={addingEngine}
        sortDirection={state.sortDirection}
        viewMode={state.viewMode}
        onTabChange={state.switchTab}
        onScan={handleScan}
        onAddEngine={handleAddEngine}
        onToggleSort={state.toggleSortDirection}
        onViewChange={state.setViewMode}
        onSelectEngine={state.setSelectedEngine}
        onDropdownToggle={state.setDropdownOpen}
      />

      <EnginesPageContent
        activeTab={state.activeTab}
        engines={sortedEngines}
        loading={state.loading}
        displayStart={state.displayStart}
        itemsPerBatch={state.ITEMS_PER_BATCH}
        activeEngine={state.activeEngine}
        containerRef={state.containerRef as React.RefObject<HTMLDivElement | null>}
        viewMode={state.viewMode}
        onScroll={state.handleScroll}
        onLaunch={(exePath: string) => handleLaunch(exePath)}
        onOpenDir={(dirPath: string) => handleOpenDir(dirPath)}
        onDelete={(dirPath: string) => handleDelete(dirPath)}
        onUpdateAlias={(directoryPath: string, alias: string) =>
          handleUpdateAlias(directoryPath, alias)
        }
        onScan={handleScan}
        scanning={scanning}
      />
    </PageWrapper>
  )
}

export default EnginesPage
