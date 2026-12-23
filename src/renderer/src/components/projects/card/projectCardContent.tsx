// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { Clock, Database } from 'lucide-react'
import { formatDate } from '../projectUtils'

interface ProjectCardContentProps {
  displayName: string
  imageSrc: string
  createdAt: string
  lastOpenedAt: string | undefined
  size: string
  hovered: boolean
  launching: boolean
  onImageError: (e: React.SyntheticEvent<HTMLImageElement>) => void
}

/**
 * Renders the project card content (thumbnail, info)
 */
export function ProjectCardContent({
  displayName,
  imageSrc,
  createdAt,
  lastOpenedAt,
  size,
  hovered,
  launching,
  onImageError
}: ProjectCardContentProps): React.ReactElement {
  const dateLabel = lastOpenedAt ? formatDate(lastOpenedAt) : createdAt
  const dateType = lastOpenedAt ? 'Opened' : 'Created'

  return (
    <>
      {/* Thumbnail */}
      <img
        src={imageSrc}
        alt={displayName}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover bg-center"
        style={{
          transform: hovered ? 'scale(1.04)' : 'scale(1)',
          transition: 'transform 400ms ease'
        }}
        onError={onImageError}
      />

      {/* Gradient */}
      <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/20 to-transparent" />

      {/* Launching overlay */}
      <div
        className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm"
        style={{
          opacity: launching ? 1 : 0,
          pointerEvents: launching ? 'auto' : 'none',
          transition: 'opacity 0.15s ease'
        }}
      >
        <div
          className="w-8 h-8 rounded-full border-2 animate-spin mb-2"
          style={{
            borderColor: 'color-mix(in srgb, var(--color-accent) 30%, transparent)',
            borderTopColor: 'var(--color-accent)'
          }}
        />
        <p className="text-xs tracking-wide" style={{ color: 'var(--color-text-secondary)' }}>
          Launching…
        </p>
      </div>

      {/* Hover overlay */}
      <div
        className="absolute bottom-0 inset-x-0 z-20 flex items-center justify-between px-3 gap-2 py-3 bg-linear-to-t from-black/85 to-transparent"
        style={{
          opacity: hovered && !launching ? 1 : 0,
          transform: hovered && !launching ? 'translateY(0)' : 'translateY(16px)',
          transition: 'opacity 0.18s ease, transform 0.18s ease'
        }}
      >
        <p className="w-full text-center text-xs opacity-60">L-Click: Launch | R-Click: Options</p>
      </div>

      {/* Bottom info */}
      <div
        className={`absolute bottom-0 inset-x-0 z-10 px-3 py-2.5 transition-opacity duration-150 ${hovered ? 'opacity-0' : 'opacity-100'}`}
      >
        <p className="text-sm font-semibold text-white truncate mb-1.5" title={displayName}>
          {displayName}
        </p>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1" style={{ color: 'rgba(255,255,255,0.55)' }}>
            <Clock size={10} />
            <span className="text-[10px]">
              {dateType} {dateLabel}
            </span>
          </div>
          <div className="flex items-center gap-1" style={{ color: 'rgba(255,255,255,0.55)' }}>
            <Database size={10} />
            <span className="text-[10px] font-mono">{size}</span>
          </div>
        </div>
      </div>
    </>
  )
}
