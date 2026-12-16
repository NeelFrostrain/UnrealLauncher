// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { FolderOpen, Terminal, ExternalLink, Copy } from 'lucide-react'
import { useToast } from '../../ui/ToastContext'
import { MenuItem, MenuSeparator, MENU_STYLE } from './contextMenuComponents'
import { useContextMenuPosition } from './useContextMenuPosition'

const IS_WIN = window.electronAPI?.platform === 'win32'
const IS_MAC = window.electronAPI?.platform === 'darwin'
const HAS_GITHUB_DESKTOP = IS_WIN || IS_MAC

export const OrganizeSubMenu = ({
  projectPath,
  gitInitialized,
  anchorRef,
  parentLeft,
  parentWidth,
  onOpenDir,
  onClose,
  onMouseEnter,
  onMouseLeave
}: {
  projectPath: string
  gitInitialized: boolean
  anchorRef: React.RefObject<HTMLButtonElement | null>
  parentLeft: number
  parentWidth: number
  onOpenDir: () => void
  onClose: () => void
  onMouseEnter?: () => void
  onMouseLeave?: () => void
}): React.ReactElement => {
  const subRef = useRef<HTMLDivElement>(null)
  const pos = useContextMenuPosition(anchorRef, subRef, parentLeft, parentWidth)
  const { addToast } = useToast()

  return createPortal(
    <div
      ref={subRef}
      data-menu-panel
      role="menu"
      aria-label="Quick Access"
      className="fixed z-10000 select-none"
      style={{ ...MENU_STYLE, top: pos.top, left: pos.left, width: 230 }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="py-1">
        <MenuItem
          icon={<FolderOpen size={13} style={{ color: 'var(--color-text-muted)' }} />}
          label="Open Folder"
          sub="Open in file explorer"
          onClick={onOpenDir}
          onClose={onClose}
        />
        <MenuItem
          icon={<Terminal size={13} style={{ color: 'var(--color-text-muted)' }} />}
          label="Open in Terminal"
          sub="Open project folder in terminal"
          onClick={() =>
            window.electronAPI.projectOpenTerminal(projectPath).then((r) => {
              if (!r.success) addToast(r.error ?? 'Could not open terminal', 'error')
            })
          }
          onClose={onClose}
        />
        {gitInitialized && HAS_GITHUB_DESKTOP && (
          <MenuItem
            icon={<ExternalLink size={13} style={{ color: 'var(--color-text-muted)' }} />}
            label="Open in GitHub Desktop"
            sub="View repo in GitHub Desktop app"
            onClick={() =>
              window.electronAPI.projectOpenGithub(projectPath).then((r) => {
                if (!r.success) addToast(r.error ?? 'GitHub Desktop not found', 'error')
              })
            }
            onClose={onClose}
          />
        )}
        <MenuSeparator />
        <MenuItem
          icon={<Copy size={13} style={{ color: 'var(--color-text-muted)' }} />}
          label="Copy Path"
          sub={projectPath.split(/[\\/]/).slice(-2).join('/')}
          onClick={() => navigator.clipboard.writeText(projectPath)}
          onClose={onClose}
        />
      </div>
    </div>,
    document.body
  )
}
