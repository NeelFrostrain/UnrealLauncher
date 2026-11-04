// Copyright (c) 2026 NeelFrostrain. All rights reserved.

import { Tabs } from '../ui/Tabs'

export type SectionId =
  'general' | 'appearance' | 'scan' | 'tracer' | 'data' | 'updates' | 'shortcuts' | 'about'

export interface NavItem {
  id: SectionId
  label: string
  icon?: React.ReactNode
  accent?: string
  hidden?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'general', label: 'General' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'scan', label: 'Scan Paths' },
  { id: 'tracer', label: 'Tracer' },
  { id: 'data', label: 'Data' },
  { id: 'updates', label: 'Updates' },
  { id: 'shortcuts', label: 'Shortcuts' },
  { id: 'about', label: 'About' }
]

export interface SettingsNavigationProps {
  activeSection: SectionId
  onSectionChange: (section: SectionId) => void
  platform: string
}

export const SettingsNavigation = ({
  activeSection,
  onSectionChange,
  platform
}: SettingsNavigationProps): React.ReactElement => {
  // Filter nav items — hide Tracer on Linux
  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.id === 'tracer' && platform === 'linux') return false
    return true
  })

  return (
    <div
      className="flex flex-wrap items-center gap-3 py-4 shrink-0 border-b select-none"
      style={{ borderColor: 'var(--color-border)' }}
    >
      <Tabs tabs={visibleNav} activeTab={activeSection} onChange={onSectionChange} />
    </div>
  )
}
