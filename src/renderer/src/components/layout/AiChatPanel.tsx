// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  ArrowRight,
  Trash2,
  X,
  Plus,
  Wrench,
  Save,
  Check,
  AlertCircle,
  Loader2,
  ChevronRight,
  ChevronDown,
  FolderOpen,
  MessageSquare,
  Search,
  KeyRound
} from 'lucide-react'
import {
  AGENTS,
  createNewSession,
  type ChatMessage,
  type ChatSession,
  type EditableFileState
} from './ai/aiAgents'
import {
  loadAiProviderConfig,
  saveAiProviderConfig,
  runConfiguredAgent,
  FREE_GEMINI_MODELS,
  FREE_GROQ_MODELS,
  type AiProviderConfig,
  type AiProviderType
} from './ai/aiProviders'
import { MarkdownMessage } from './ai/MarkdownMessage'

const MIN_WIDTH = 300
const MAX_WIDTH = 720
const DEFAULT_WIDTH = 400

function clampPanelWidth(targetWidth: number, viewportWidth: number): number {
  const maxAllowed = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, viewportWidth - 360))
  return Math.min(maxAllowed, Math.max(MIN_WIDTH, targetWidth))
}

function loadSavedSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem('aiChatSessions')
    if (raw) {
      const parsed = JSON.parse(raw) as ChatSession[]
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    /* ignore */
  }
  return [createNewSession(1)]
}

function formatAge(ts: number): string {
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000))
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

function InlineFileEditor({ file }: { file: EditableFileState }): React.ReactElement {
  const [draft, setDraft] = useState(file.content)
  const [saving, setSaving] = useState(false)
  const [savedOk, setSavedOk] = useState<string | null>(null)

  const handleSave = async (): Promise<void> => {
    if (!window.electronAPI?.projectWriteTextFile) return
    setSaving(true)
    setSavedOk(null)
    const res = await window.electronAPI.projectWriteTextFile(
      file.filePath,
      draft,
      file.projectPath
    )
    setSaving(false)
    setSavedOk(res.success ? 'Saved' : (res.error ?? 'Save failed'))
  }

  return (
    <div
      className="mt-2 rounded-lg overflow-hidden"
      style={{
        border: '1px solid var(--color-border)',
        backgroundColor: 'var(--color-surface)'
      }}
    >
      <div
        className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
        style={{ borderBottom: '1px solid var(--color-border)' }}
      >
        <span className="truncate font-mono" style={{ color: 'var(--color-text-secondary)' }}>
          {file.filePath.split(/[\\/]/).slice(-2).join('/')}
        </span>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-1 px-2 py-0.5 rounded font-semibold cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: 'var(--color-accent)', color: '#fff' }}
        >
          {saving ? <Loader2 size={10} className="animate-spin" /> : <Save size={10} />}
          <span>{savedOk ?? 'Save'}</span>
        </button>
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={8}
        spellCheck={false}
        className="w-full bg-transparent p-2.5 font-mono text-[11px] leading-relaxed outline-none resize-y styled-scrollbar"
        style={{ color: 'var(--color-text-primary)' }}
      />
    </div>
  )
}

function ToolAccordion({ toolCall }: { toolCall: NonNullable<ChatMessage['toolCall']> }): React.ReactElement {
  const [expanded, setExpanded] = useState(toolCall.status === 'running')

  useEffect(() => {
    if (toolCall.status === 'running') setExpanded(true)
  }, [toolCall.status])

  return (
    <div className="mb-1.5">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer transition-colors hover:opacity-90"
        style={{
          color:
            toolCall.status === 'error'
              ? '#f87171'
              : toolCall.status === 'running'
                ? 'var(--color-accent)'
                : 'var(--color-text-muted)'
        }}
      >
        {toolCall.status === 'running' ? (
          <Loader2 size={11} className="animate-spin" />
        ) : toolCall.status === 'error' ? (
          <AlertCircle size={11} />
        ) : (
          <Check size={11} />
        )}
        <Wrench size={10} />
        <span>
          {toolCall.status === 'running' ? `Running ${toolCall.tool}…` : `Used ${toolCall.tool}`}
        </span>
        <ChevronRight
          size={11}
          className={`transition-transform ${expanded ? 'rotate-90' : ''}`}
        />
      </button>

      {expanded && toolCall.output && (
        <pre
          className="mt-1.5 p-2 rounded-md max-h-40 overflow-y-auto styled-scrollbar font-mono text-[10px] whitespace-pre-wrap break-all"
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text-secondary)'
          }}
        >
          {toolCall.output}
        </pre>
      )}
    </div>
  )
}

interface AiChatPanelProps {
  isOpen: boolean
  onClose: () => void
}

export const AiChatPanel = ({ isOpen, onClose }: AiChatPanelProps): React.ReactElement | null => {
  const [width, setWidth] = useState<number>(() => {
    try {
      const saved = parseInt(localStorage.getItem('aiPanelWidth') || '', 10)
      const initial = isNaN(saved) ? DEFAULT_WIDTH : saved
      const vpWidth = typeof window !== 'undefined' ? window.innerWidth : 1280
      return clampPanelWidth(initial, vpWidth)
    } catch {
      return DEFAULT_WIDTH
    }
  })
  const [isDragging, setIsDragging] = useState(false)
  const dragging = useRef(false)
  const startX = useRef(0)
  const startWidth = useRef(0)

  const [sessions, setSessions] = useState<ChatSession[]>(loadSavedSessions)
  const [activeId, setActiveId] = useState<string>(() => {
    const saved = localStorage.getItem('aiActiveChatId')
    return saved || sessions[0]?.id || ''
  })
  const [historyMenuOpen, setHistoryMenuOpen] = useState(false)
  const [projectMenuOpen, setProjectMenuOpen] = useState(false)
  const [projectSearch, setProjectSearch] = useState('')
  const [slashMenuOpen, setSlashMenuOpen] = useState(false)
  const [providerMenuOpen, setProviderMenuOpen] = useState(false)
  const [modelMenuOpen, setModelMenuOpen] = useState(false)
  const [providerConfig, setProviderConfig] = useState<AiProviderConfig>(() =>
    loadAiProviderConfig()
  )
  const [projects, setProjects] = useState<Array<{ name: string; projectPath: string }>>([])
  const [running, setRunning] = useState(false)
  const [input, setInput] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const historyMenuRef = useRef<HTMLDivElement>(null)
  const projectMenuRef = useRef<HTMLDivElement>(null)
  const slashMenuRef = useRef<HTMLDivElement>(null)
  const providerMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    saveAiProviderConfig(providerConfig)
  }, [providerConfig])

  useEffect(() => {
    if (!historyMenuOpen && !projectMenuOpen && !slashMenuOpen && !providerMenuOpen) return
    const handleMouseDown = (e: MouseEvent): void => {
      const target = e.target as Node | null
      if (!target) return
      if (historyMenuOpen && !historyMenuRef.current?.contains(target)) {
        setHistoryMenuOpen(false)
      }
      if (projectMenuOpen && !projectMenuRef.current?.contains(target)) {
        setProjectMenuOpen(false)
        setProjectSearch('')
      }
      if (slashMenuOpen && !slashMenuRef.current?.contains(target)) {
        setSlashMenuOpen(false)
      }
      if (providerMenuOpen && !providerMenuRef.current?.contains(target)) {
        setProviderMenuOpen(false)
        setModelMenuOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setHistoryMenuOpen(false)
        setProjectMenuOpen(false)
        setProjectSearch('')
        setSlashMenuOpen(false)
        setProviderMenuOpen(false)
        setModelMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [historyMenuOpen, projectMenuOpen, slashMenuOpen, providerMenuOpen])

  const activeSession = sessions.find((s) => s.id === activeId) ?? sessions[0]

  useEffect(() => {
    try {
      localStorage.setItem('aiChatSessions', JSON.stringify(sessions.slice(0, 15)))
    } catch {
      /* ignore */
    }
  }, [sessions])

  useEffect(() => {
    if (activeSession?.id) {
      try {
        localStorage.setItem('aiActiveChatId', activeSession.id)
      } catch {
        /* ignore */
      }
    }
  }, [activeSession?.id])

  useEffect(() => {
    if (!isOpen || !window.electronAPI?.loadSavedProjects) return
    window.electronAPI
      .loadSavedProjects()
      .then((list) => {
        const mapped = list
          .filter((p) => !!p.projectPath)
          .map((p) => ({ name: p.name, projectPath: p.projectPath! }))
        setProjects(mapped)
        if (mapped.length > 0) {
          setSessions((prev) =>
            prev.map((s) => (s.projectPath ? s : { ...s, projectPath: mapped[0].projectPath }))
          )
        }
      })
      .catch(() => {})
  }, [isOpen])

  useEffect(() => {
    const onResize = (): void => setWidth((cur) => clampPanelWidth(cur, window.innerWidth))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      dragging.current = true
      setIsDragging(true)
      startX.current = e.clientX
      startWidth.current = width
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
    },
    [width]
  )

  useEffect(() => {
    const onMove = (e: MouseEvent): void => {
      if (!dragging.current) return
      const delta = startX.current - e.clientX
      setWidth(clampPanelWidth(startWidth.current + delta, window.innerWidth))
    }
    const onUp = (): void => {
      if (!dragging.current) return
      dragging.current = false
      setIsDragging(false)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setWidth((cur) => {
        try {
          localStorage.setItem('aiPanelWidth', String(cur))
        } catch {
          /* ignore */
        }
        return cur
      })
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [activeSession?.messages, isOpen])

  const updateActiveSession = useCallback(
    (updater: (s: ChatSession) => ChatSession) => {
      setSessions((prev) => prev.map((s) => (s.id === activeSession.id ? updater(s) : s)))
    },
    [activeSession?.id]
  )

  const handleNewChat = (): void => {
    const next = createNewSession(
      sessions.length + 1,
      activeSession?.agentId ?? 'general',
      activeSession?.projectPath ?? projects[0]?.projectPath ?? ''
    )
    setSessions((prev) => [next, ...prev])
    setActiveId(next.id)
  }

  const handleCloseChat = (id: string, e: React.MouseEvent): void => {
    e.stopPropagation()
    if (sessions.length <= 1) {
      const fresh = createNewSession(
        1,
        activeSession?.agentId ?? 'general',
        activeSession?.projectPath ?? ''
      )
      setSessions([fresh])
      setActiveId(fresh.id)
      return
    }
    const remaining = sessions.filter((s) => s.id !== id)
    setSessions(remaining)
    if (activeId === id && remaining[0]) setActiveId(remaining[0].id)
  }

  const sendMessage = useCallback(
    async (textToSend?: string): Promise<void> => {
      const trimmed = (textToSend ?? input).trim()
      if (!trimmed || running || !activeSession) return

      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: now
      }
      const pendingId = `a-${Date.now() + 1}`
      const pendingMsg: ChatMessage = {
        id: pendingId,
        role: 'assistant',
        agentId: activeSession.agentId,
        text: 'Working…',
        timestamp: now,
        toolCall: { tool: 'Auto', status: 'running', output: '' }
      }

      const sessionId = activeSession.id
      const projectPath = activeSession.projectPath
      const autoTitle =
        activeSession.messages.length <= 1 ? trimmed.slice(0, 28) : activeSession.title

      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                title: autoTitle,
                updatedAt: Date.now(),
                messages: [...s.messages, userMsg, pendingMsg]
              }
            : s
        )
      )
      if (!textToSend) setInput('')
      setSlashMenuOpen(false)
      setRunning(true)

      try {
        const res = await runConfiguredAgent(
          trimmed,
          projectPath,
          providerConfig,
          (toolName, liveOutput) => {
            setSessions((prev) =>
              prev.map((s) =>
                s.id === sessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === pendingId
                          ? {
                              ...m,
                              toolCall: {
                                tool: toolName,
                                status: 'running',
                                output: liveOutput
                              }
                            }
                          : m
                      )
                    }
                  : s
              )
            )
          }
        )

        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === pendingId
                      ? {
                          ...m,
                          text: res.reply,
                          toolCall: res.toolCall,
                          editableFile: res.editableFile
                        }
                      : m
                  )
                }
              : s
          )
        )
      } finally {
        setRunning(false)
      }
    },
    [input, running, activeSession, providerConfig]
  )

  if (!isOpen || !activeSession) return null

  return (
    <aside
      aria-label="AI Assistant"
      className={`relative h-full shrink-0 flex ${
        isDragging ? 'transition-none' : 'transition-[width] duration-200 ease-in-out'
      }`}
      style={{
        width,
        backgroundColor: 'var(--color-surface)',
        borderLeft: '1px solid var(--color-border)'
      }}
    >
      {/* Left-edge drag handle */}
      <div
        onMouseDown={onMouseDown}
        className="absolute top-0 left-0 w-1 h-full cursor-col-resize transition-colors z-20"
        style={{ backgroundColor: 'transparent' }}
        onMouseEnter={(e) =>
          (e.currentTarget.style.backgroundColor =
            'color-mix(in srgb, var(--color-accent) 45%, transparent)')
        }
        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
        title="Drag to resize AI panel"
      />

      {/* Main Chat Column */}
      <div className="flex-1 min-w-0 h-full flex flex-col">
        {/* Top Bar */}
        <div
          className="h-9 px-2.5 flex items-center justify-between gap-2 shrink-0 select-none"
          style={{ borderBottom: '1px solid var(--color-border)' }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <div ref={historyMenuRef} className="relative min-w-0">
            <button
              onClick={() => {
                setHistoryMenuOpen((v) => !v)
                setProjectMenuOpen(false)
                setSlashMenuOpen(false)
              }}
              className="h-6 px-1.5 rounded flex items-center gap-1.5 transition-colors hover:bg-white/5 cursor-pointer min-w-0 max-w-full"
              style={{
                color: historyMenuOpen ? 'var(--color-accent)' : 'var(--color-text-primary)'
              }}
              title="Switch conversation"
              aria-label="Switch conversation"
            >
              <MessageSquare
                size={12}
                className="shrink-0"
                style={{
                  color: historyMenuOpen ? 'var(--color-accent)' : 'var(--color-text-muted)'
                }}
              />
              <span className="text-xs font-medium truncate">{activeSession.title}</span>
              <ChevronDown
                size={11}
                className="shrink-0"
                style={{ color: 'var(--color-text-muted)' }}
              />
            </button>

            {historyMenuOpen && (
              <div
                className="absolute top-full left-0 mt-1.5 w-64 rounded-lg z-30 flex flex-col overflow-hidden"
                style={{
                  backgroundColor: 'var(--color-surface-elevated)',
                  border: '1px solid var(--color-border)',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.45)'
                }}
              >
                <div
                  className="p-1.5 shrink-0"
                  style={{ borderBottom: '1px solid var(--color-border)' }}
                >
                  <button
                    onClick={() => {
                      handleNewChat()
                      setHistoryMenuOpen(false)
                    }}
                    className="w-full h-7 px-2 rounded-md flex items-center gap-1.5 text-[11px] font-medium transition-colors hover:bg-white/5 cursor-pointer"
                    style={{
                      border: '1px solid var(--color-border)',
                      color: 'var(--color-text-primary)'
                    }}
                  >
                    <Plus size={12} />
                    <span>New Conversation</span>
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto styled-scrollbar p-1 space-y-0.5">
                  {sessions.map((s) => {
                    const active = s.id === activeSession.id
                    return (
                      <div
                        key={s.id}
                        onClick={() => {
                          setActiveId(s.id)
                          setHistoryMenuOpen(false)
                        }}
                        className="group flex items-center justify-between gap-1.5 px-2 py-1.5 rounded text-xs cursor-pointer transition-colors hover:bg-white/5"
                        style={{
                          backgroundColor: active ? 'var(--color-surface-card)' : undefined,
                          color: active ? 'var(--color-accent)' : 'var(--color-text-secondary)'
                        }}
                      >
                        <span className="truncate flex-1">{s.title}</span>
                        <span
                          className="text-[10px] shrink-0 group-hover:hidden"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          {formatAge(s.updatedAt)}
                        </span>
                        <button
                          onClick={(e) => handleCloseChat(s.id, e)}
                          className="hidden group-hover:flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer"
                          title="Delete conversation"
                          aria-label="Delete conversation"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
            </div>
            <span
              className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider shrink-0"
              style={{
                backgroundColor: 'rgba(245, 158, 11, 0.14)',
                color: '#f59e0b',
                border: '1px solid rgba(245, 158, 11, 0.32)'
              }}
              title="AI Agent is in Alpha"
            >
              Alpha
            </span>
          </div>

          <div ref={providerMenuRef} className="relative flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => setProviderMenuOpen((v) => !v)}
              className="h-6 px-1.5 rounded flex items-center gap-1 text-[11px] transition-colors hover:bg-white/5 cursor-pointer"
              style={{
                color:
                  providerConfig.provider !== 'local'
                    ? 'var(--color-accent)'
                    : 'var(--color-text-muted)'
              }}
              title="AI Provider & Free API Key (Google Gemini / Groq)"
              aria-label="AI Provider Settings"
            >
              <KeyRound size={12} />
              <span className="capitalize">
                {providerConfig.provider === 'local' ? 'Local' : providerConfig.provider}
              </span>
            </button>

            {providerMenuOpen && (
              <div
                className="absolute top-full right-0 mt-1.5 w-72 p-2.5 rounded-lg z-30 flex flex-col gap-2"
                style={{
                  backgroundColor: 'var(--color-surface-elevated)',
                  border: '1px solid var(--color-border)',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.45)'
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    AI Agent Provider
                  </span>
                  <span className="text-[10px]" style={{ color: 'var(--color-text-muted)' }}>
                    Free keys supported
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {(['local', 'gemini', 'groq'] as AiProviderType[]).map((p) => {
                    const active = providerConfig.provider === p
                    return (
                      <button
                        key={p}
                        onClick={() => setProviderConfig((prev) => ({ ...prev, provider: p }))}
                        className="h-7 rounded text-[11px] font-medium capitalize cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--color-accent) 18%, transparent)'
                            : 'var(--color-surface-card)',
                          color: active ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                          border: active
                            ? '1px solid var(--color-accent)'
                            : '1px solid var(--color-border)'
                        }}
                      >
                        {p}
                      </button>
                    )
                  })}
                </div>

                {providerConfig.provider !== 'local' && (() => {
                  const isGemini = providerConfig.provider === 'gemini'
                  const models = isGemini ? FREE_GEMINI_MODELS : FREE_GROQ_MODELS
                  const activeModel = isGemini
                    ? providerConfig.geminiModel
                    : providerConfig.groqModel
                  return (
                    <>
                      <input
                        type="password"
                        value={isGemini ? providerConfig.geminiApiKey : providerConfig.groqApiKey}
                        onChange={(e) =>
                          setProviderConfig((prev) =>
                            isGemini
                              ? { ...prev, geminiApiKey: e.target.value }
                              : { ...prev, groqApiKey: e.target.value }
                          )
                        }
                        placeholder={
                          isGemini ? 'Google AI Studio API Key (AIza...)' : 'Groq API Key (gsk_...)'
                        }
                        className="w-full h-7 px-2 rounded text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--color-surface-card)',
                          border: '1px solid var(--color-border)',
                          color: 'var(--color-text-primary)'
                        }}
                      />

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setModelMenuOpen((v) => !v)}
                          className="w-full h-7 px-2 rounded text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors hover:bg-white/5"
                          style={{
                            backgroundColor: 'var(--color-surface-card)',
                            border: '1px solid var(--color-border)',
                            color: 'var(--color-text-secondary)'
                          }}
                        >
                          <span className="truncate">{activeModel}</span>
                          <ChevronDown size={11} className="shrink-0" />
                        </button>

                        {modelMenuOpen && (
                          <div
                            className="absolute top-full left-0 right-0 mt-1 py-1 rounded-lg z-40 max-h-44 overflow-y-auto styled-scrollbar"
                            style={{
                              backgroundColor: 'var(--color-surface-elevated)',
                              border: '1px solid var(--color-border)',
                              boxShadow: '0 8px 24px rgba(0,0,0,0.45)'
                            }}
                          >
                            {models.map((m) => {
                              const selected = m === activeModel
                              return (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => {
                                    setProviderConfig((prev) =>
                                      isGemini
                                        ? { ...prev, geminiModel: m }
                                        : { ...prev, groqModel: m }
                                    )
                                    setModelMenuOpen(false)
                                  }}
                                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs transition-colors hover:bg-white/5 cursor-pointer"
                                  style={{
                                    color: selected
                                      ? 'var(--color-accent)'
                                      : 'var(--color-text-secondary)'
                                  }}
                                >
                                  <span className="truncate">{m}</span>
                                  {selected && <Check size={11} className="shrink-0" />}
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    </>
                  )
                })()}

                {providerConfig.provider === 'local' && (
                  <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                    Offline mode: runs tools directly from your commands without an API key.
                  </p>
                )}
              </div>
            )}

            <button
              onClick={handleNewChat}
              className="w-6 h-6 rounded flex items-center justify-center transition-colors hover:bg-white/5 cursor-pointer"
              style={{ color: 'var(--color-text-muted)' }}
              title="New conversation"
              aria-label="New conversation"
            >
              <Plus size={13} />
            </button>
            <button
              onClick={() =>
                updateActiveSession((s) => ({
                  ...s,
                  messages: createNewSession(1, s.agentId, s.projectPath).messages
                }))
              }
              className="w-6 h-6 rounded flex items-center justify-center transition-colors hover:bg-white/5 cursor-pointer"
              style={{ color: 'var(--color-text-muted)' }}
              title="Clear conversation"
              aria-label="Clear conversation"
            >
              <Trash2 size={12} />
            </button>
            <button
              onClick={onClose}
              className="w-6 h-6 rounded flex items-center justify-center transition-colors hover:bg-white/5 cursor-pointer"
              style={{ color: 'var(--color-text-muted)' }}
              title="Close panel"
              aria-label="Close panel"
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {/* Clean Message Stream */}
        <div
          ref={listRef}
          className="flex-1 min-h-0 overflow-y-auto styled-scrollbar px-3.5 py-3 space-y-4"
        >
          {activeSession.messages.map((msg) => {
            const isUser = msg.role === 'user'
            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div
                    className="max-w-[85%] px-3 py-2 rounded-xl text-xs leading-relaxed select-text"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      border: '1px solid var(--color-border)',
                      color: 'var(--color-text-primary)'
                    }}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  </div>
                </div>
              )
            }

            return (
              <div key={msg.id} className="text-xs leading-relaxed select-text">
                {msg.toolCall && <ToolAccordion toolCall={msg.toolCall} />}
                <MarkdownMessage text={msg.text} />
                {msg.editableFile && <InlineFileEditor file={msg.editableFile} />}
              </div>
            )
          })}
        </div>

        {/* Bottom Composer */}
        <div ref={slashMenuRef} className="p-2.5 pt-1 shrink-0 relative">
          {/* Slash / Quick Actions Popover */}
          {slashMenuOpen && (
            <div
              className="absolute bottom-full left-2.5 right-2.5 mb-1.5 py-1.5 px-1 max-h-56 overflow-y-auto styled-scrollbar rounded-lg z-30"
              style={{
                backgroundColor: 'var(--color-surface-elevated)',
                border: '1px solid var(--color-border)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.4)'
              }}
            >
              <div
                className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Quick Actions
              </div>
              {AGENTS.flatMap((ag) => ag.quickActions).map((qa) => (
                <button
                  key={`${qa.label}-${qa.prompt}`}
                  onClick={() => void sendMessage(qa.prompt)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors hover:bg-white/5 cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <span className="flex items-center gap-2">
                    <MessageSquare size={11} style={{ color: 'var(--color-text-muted)' }} />
                    <span>{qa.prompt}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Slash / Agent / Project Popovers */}

          <div
            className="rounded-xl p-2 flex flex-col gap-1.5"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              border: '1px solid var(--color-border)'
            }}
          >
            <textarea
              value={input}
              onChange={(e) => {
                const val = e.target.value
                setInput(val)
                setSlashMenuOpen(val === '/')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void sendMessage()
                }
              }}
              rows={2}
              placeholder="Ask anything, / for actions"
              className="w-full bg-transparent resize-none outline-none text-xs px-1 leading-relaxed"
              style={{ color: 'var(--color-text-primary)' }}
            />

            <div className="flex items-center justify-between gap-1 pt-0.5">
              <div className="flex items-center gap-1 min-w-0">
                <button
                  onClick={() => {
                    setSlashMenuOpen((v) => !v)
                    setProjectMenuOpen(false)
                  }}
                  className="w-6 h-6 rounded flex items-center justify-center transition-colors hover:bg-white/5 cursor-pointer shrink-0"
                  style={{ color: 'var(--color-text-muted)' }}
                  title="Quick actions"
                  aria-label="Quick actions"
                >
                  <Plus size={13} />
                </button>

                {/* Custom dark Project selector pill + anchored popover */}
                <div ref={projectMenuRef} className="relative min-w-0">
                  {projectMenuOpen && (
                    <div
                      className="absolute bottom-full left-0 mb-2 w-60 rounded-lg z-30 flex flex-col overflow-hidden"
                      style={{
                        backgroundColor: 'var(--color-surface-elevated)',
                        border: '1px solid var(--color-border)',
                        boxShadow: '0 8px 24px rgba(0,0,0,0.4)'
                      }}
                    >
                      <div
                        className="flex items-center gap-1.5 px-2.5 py-1.5 shrink-0"
                        style={{ borderBottom: '1px solid var(--color-border)' }}
                      >
                        <Search
                          size={11}
                          className="shrink-0"
                          style={{ color: 'var(--color-text-muted)' }}
                        />
                        <input
                          type="text"
                          value={projectSearch}
                          onChange={(e) => setProjectSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setProjectMenuOpen(false)
                              setProjectSearch('')
                            }
                          }}
                          placeholder="Search projects…"
                          autoFocus
                          className="w-full bg-transparent outline-none text-xs"
                          style={{ color: 'var(--color-text-primary)' }}
                        />
                        {projectSearch && (
                          <button
                            onClick={() => setProjectSearch('')}
                            className="p-0.5 rounded hover:bg-white/5 cursor-pointer shrink-0"
                            style={{ color: 'var(--color-text-muted)' }}
                            title="Clear search"
                            aria-label="Clear search"
                          >
                            <X size={10} />
                          </button>
                        )}
                      </div>

                      <div className="max-h-52 overflow-y-auto styled-scrollbar p-1">
                        {!projectSearch.trim() && (
                          <button
                            onClick={() => {
                              updateActiveSession((s) => ({ ...s, projectPath: '' }))
                              setProjectMenuOpen(false)
                              setProjectSearch('')
                            }}
                            className="w-full flex items-center justify-between px-2 py-1.5 rounded text-xs transition-colors hover:bg-white/5 cursor-pointer"
                            style={{
                              color: !activeSession.projectPath
                                ? 'var(--color-accent)'
                                : 'var(--color-text-muted)'
                            }}
                          >
                            <span>No project</span>
                            {!activeSession.projectPath && <Check size={11} />}
                          </button>
                        )}
                        {(() => {
                          const q = projectSearch.trim().toLowerCase()
                          const filtered = q
                            ? projects.filter((p) => p.name.toLowerCase().includes(q))
                            : projects
                          if (filtered.length === 0) {
                            return (
                              <div
                                className="px-2 py-2 text-[11px] text-center"
                                style={{ color: 'var(--color-text-muted)' }}
                              >
                                No matching projects
                              </div>
                            )
                          }
                          return filtered.map((p) => {
                            const selected = p.projectPath === activeSession.projectPath
                            return (
                              <button
                                key={p.projectPath}
                                onClick={() => {
                                  updateActiveSession((s) => ({ ...s, projectPath: p.projectPath }))
                                  setProjectMenuOpen(false)
                                  setProjectSearch('')
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-xs transition-colors hover:bg-white/5 cursor-pointer"
                                style={{
                                  color: selected
                                    ? 'var(--color-accent)'
                                    : 'var(--color-text-secondary)'
                                }}
                              >
                                <span className="truncate">{p.name}</span>
                                {selected && <Check size={11} className="shrink-0" />}
                              </button>
                            )
                          })
                        })()}
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => {
                      setProjectMenuOpen((v) => {
                        if (v) setProjectSearch('')
                        return !v
                      })
                      setSlashMenuOpen(false)
                    }}
                    className="h-6 px-1.5 rounded flex items-center gap-1 text-[11px] transition-colors hover:bg-white/5 cursor-pointer min-w-0 max-w-full"
                    style={{ color: 'var(--color-text-muted)' }}
                    title="Select target project"
                    aria-label="Target project"
                  >
                    <FolderOpen size={11} className="shrink-0" />
                    <span className="truncate max-w-28">
                      {projects.find((p) => p.projectPath === activeSession.projectPath)?.name ??
                        'No project'}
                    </span>
                    <ChevronDown size={10} className="shrink-0" />
                  </button>
                </div>
              </div>

              <button
                onClick={() => void sendMessage()}
                disabled={!input.trim() || running}
                className="w-6 h-6 rounded-full flex items-center justify-center transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed shrink-0"
                style={{
                  backgroundColor: 'var(--color-surface-elevated)',
                  color: 'var(--color-text-primary)',
                  border: '1px solid var(--color-border)'
                }}
                title="Send"
                aria-label="Send"
              >
                {running ? <Loader2 size={11} className="animate-spin" /> : <ArrowRight size={12} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}
