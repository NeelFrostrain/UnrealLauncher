// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { useCallback, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Settings2,
  FileCode2,
  ScrollText,
  Trash2,
  Package,
  Heart,
  Database,
  Camera
} from 'lucide-react'
import { useToast } from '../../ui/ToastContext'
import { MenuItem, MenuSeparator, MENU_STYLE } from './contextMenuComponents'
import { useContextMenuPosition } from './useContextMenuPosition'

export const ProjectToolsSubMenu = ({
  projectPath,
  projectName: _projectName,
  anchorRef,
  parentLeft,
  parentWidth,
  onViewLogs,
  onOpenFileEditor,
  onOpenPlugins,
  onOpenHealthReport,
  onOpenAssetAnalyzer,
  onOpenSnapshots,
  onOpenCompiler: _onOpenCompiler,
  onClose,
  onMouseEnter,
  onMouseLeave
}: {
  projectPath: string
  projectName: string
  anchorRef: React.RefObject<HTMLButtonElement | null>
  parentLeft: number
  parentWidth: number
  onViewLogs: () => void
  onOpenFileEditor: (mode: 'config' | 'uproject') => void
  onOpenPlugins: () => void
  onOpenHealthReport: () => void
  onOpenAssetAnalyzer: () => void
  onOpenSnapshots: () => void
  onOpenCompiler?: () => void
  onClose: () => void
  onMouseEnter?: () => void
  onMouseLeave?: () => void
}): React.ReactElement => {
  const subRef = useRef<HTMLDivElement>(null)
  const pos = useContextMenuPosition(anchorRef, subRef, parentLeft, parentWidth)
  const [cleaning, setCleaning] = useState(false)
  const { addToast } = useToast()

  const handleClean = useCallback(async () => {
    setCleaning(true)
    const r = await window.electronAPI.projectCleanIntermediate(projectPath)
    setCleaning(false)
    if (r.cleaned.length > 0)
      addToast(`Cleaned ${r.cleaned.length} item${r.cleaned.length !== 1 ? 's' : ''}`, 'success')
    else addToast('Nothing to clean', 'info')
    onClose()
  }, [projectPath, addToast, onClose])

  // Open editor via parent callback Ã¢â‚¬â€ state lives in projectCardDialogs, survives menu close
  const handleOpenEditor = useCallback(
    (mode: 'config' | 'uproject') => {
      onOpenFileEditor(mode)
      onClose()
    },
    [onOpenFileEditor, onClose]
  )

  return createPortal(
    <div
      ref={subRef}
      data-menu-panel
      role="menu"
      aria-label="Project Tools"
      className="fixed z-10000 select-none"
      style={{ ...MENU_STYLE, top: pos.top, left: pos.left, width: 230 }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="py-1">
        <MenuItem
          icon={<Settings2 size={14} style={{ color: 'var(--color-text-muted)' }} />}
          label="Edit Default Config"
          sub="DefaultEngine.ini"
          onClick={() => handleOpenEditor('config')}
          onClose={onClose}
        />
        <MenuItem
          icon={<FileCode2 size={14} style={{ color: 'var(--color-text-muted)' }} />}
          label="Edit .uproject File"
          sub="Open project descriptor"
          onClick={() => handleOpenEditor('uproject')}
          onClose={onClose}
        />
        <MenuItem
          icon={<ScrollText size={14} style={{ color: 'var(--color-text-muted)' }} />}
          label="View Logs"
          sub="Tail latest Saved/Logs file"
          onClick={onViewLogs}
          onClose={onClose}
        />
        <MenuItem
          icon={<Package size={14} style={{ color: 'var(--color-text-muted)' }} />}
          label="Plugins"
          sub="Enable / disable project plugins"
          onClick={() => {
            onOpenPlugins()
            onClose()
          }}
          noClose
          onClose={onClose}
        />
        <MenuItem
          icon={<Heart size={14} style={{ color: 'var(--color-text-muted)' }} />}
          label="Health Report"
          sub="Check configuration, size and compatibility"
          onClick={() => {
            onOpenHealthReport()
            onClose()
          }}
          noClose
          onClose={onClose}
        />
        <MenuItem
          icon={<Database size={14} style={{ color: 'var(--color-text-muted)' }} />}
          label="Asset Analyzer"
          sub="Scan categories and detect duplicates"
          onClick={() => {
            onOpenAssetAnalyzer()
            onClose()
          }}
          noClose
          onClose={onClose}
        />
        <MenuItem
          icon={<Camera size={14} style={{ color: 'var(--color-text-muted)' }} />}
          label="Snapshots"
          sub="Backup and restore project state"
          onClick={() => {
            onOpenSnapshots()
            onClose()
          }}
          noClose
          onClose={onClose}
        />
        <MenuSeparator />
        <MenuItem
          icon={<Trash2 size={14} style={{ color: '#f87171' }} />}
          label={cleaning ? 'Cleaning...' : 'Clean Project'}
          sub={cleaning ? 'Removing generated files...' : 'Intermediate, Binaries, Build, Saved'}
          onClick={handleClean}
          disabled={cleaning}
          danger
          noClose
          onClose={onClose}
        />
      </div>
    </div>,
    document.body
  )
}
