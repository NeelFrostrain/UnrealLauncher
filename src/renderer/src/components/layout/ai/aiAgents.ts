// Copyright (c) 2026 NeelFrostrain. All rights reserved.

export type AgentId = 'general' | 'builder' | 'logs' | 'files' | 'git'

export interface AgentProfile {
  id: AgentId
  name: string
  shortLabel: string
  description: string
  quickActions: Array<{ label: string; prompt: string }>
}

export const AGENTS: AgentProfile[] = [
  {
    id: 'general',
    name: 'Project Manager',
    shortLabel: 'Manager',
    description: 'Overview, health checks, launching & cleaning projects',
    quickActions: [
      { label: 'Commit-AI', prompt: 'Commit-AI from changes and logs' },
      { label: 'Health', prompt: 'Check project health' },
      { label: 'Logs', prompt: 'Show latest logs' },
      { label: 'Build', prompt: 'Build project' },
      { label: 'Clean', prompt: 'Clean intermediate files' }
    ]
  },
  {
    id: 'builder',
    name: 'Build & C++ Agent',
    shortLabel: 'Builder',
    description: 'Scan C++ modules, build Development Editor & generate project files',
    quickActions: [
      { label: 'Scan C++', prompt: 'Scan C++ modules' },
      { label: 'Build Editor', prompt: 'Build project' },
      { label: 'Gen Files', prompt: 'Generate VS project files' },
      { label: 'Clean', prompt: 'Clean intermediate files' }
    ]
  },
  {
    id: 'logs',
    name: 'Log Inspector',
    shortLabel: 'Logs',
    description: 'Read Saved/Logs and extract warnings & errors',
    quickActions: [
      { label: 'Read Logs', prompt: 'Show latest logs' },
      { label: 'Errors Only', prompt: 'Find errors in logs' },
      { label: 'Health', prompt: 'Check project health' }
    ]
  },
  {
    id: 'files',
    name: 'File Editor',
    shortLabel: 'Files',
    description: 'Read & edit DefaultEngine.ini, .uproject, or project source files',
    quickActions: [
      { label: 'DefaultEngine.ini', prompt: 'Read DefaultEngine.ini' },
      { label: '.uproject', prompt: 'Read .uproject file' },
      { label: 'List C++ Files', prompt: 'Scan C++ modules' }
    ]
  },
  {
    id: 'git',
    name: 'Git Agent',
    shortLabel: 'Git',
    description: 'Check git status, branches & uncommitted changes',
    quickActions: [
      { label: 'Git Status', prompt: 'Check git status' },
      { label: 'Changes', prompt: 'Show uncommitted changes' },
      { label: 'Branches', prompt: 'List git branches' }
    ]
  }
]

export interface ToolCallLog {
  tool: string
  status: 'running' | 'ok' | 'error'
  output: string
}

export interface EditableFileState {
  filePath: string
  projectPath: string
  content: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  timestamp: string
  agentId?: AgentId
  toolCall?: ToolCallLog
  editableFile?: EditableFileState
}

export interface ChatSession {
  id: string
  title: string
  agentId: AgentId
  projectPath: string
  messages: ChatMessage[]
  updatedAt: number
}

export function createNewSession(
  index: number,
  agentId: AgentId = 'general',
  projectPath = ''
): ChatSession {
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: `Chat ${index}`,
    agentId,
    projectPath,
    updatedAt: Date.now(),
    messages: [
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        agentId,
        timestamp: now,
        text: 'Select a target project above and ask me to check health, read logs, build C++, edit config/.uproject/source files, or manage Git.'
      }
    ]
  }
}
