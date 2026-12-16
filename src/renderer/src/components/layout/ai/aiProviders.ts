// Copyright (c) 2026 NeelFrostrain. All rights reserved.
/// <reference path="../../../../../preload/index.d.ts" />
import type { EditableFileState, ToolCallLog } from './aiAgents'
import { runAgentCommand, type AgentRunResult } from './aiTools'
import { buildCommitAiPrompt, gatherCommitAiContext } from './commitAi'

export type AiProviderType = 'local' | 'gemini' | 'groq'

export interface AiProviderConfig {
  provider: AiProviderType
  geminiApiKey: string
  geminiModel: string
  groqApiKey: string
  groqModel: string
}

const STORAGE_KEY = 'aiProviderConfig'

export const DEFAULT_AI_CONFIG: AiProviderConfig = {
  provider: 'local',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  groqApiKey: '',
  groqModel: 'openai/gpt-oss-120b'
}

export const FREE_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemma-3-27b-it'
]

export const FREE_GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant'
]

export function loadAiProviderConfig(): AiProviderConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_AI_CONFIG
    return { ...DEFAULT_AI_CONFIG, ...(JSON.parse(raw) as Partial<AiProviderConfig>) }
  } catch {
    return DEFAULT_AI_CONFIG
  }
}

export function saveAiProviderConfig(cfg: AiProviderConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg))
  } catch {
    /* ignore */
  }
}

interface ToolDef {
  name: string
  description: string
  parameters: {
    type: 'object'
    properties: Record<string, { type: string; description: string; enum?: string[] }>
    required?: string[]
  }
}

const TOOL_DEFS: ToolDef[] = [
  {
    name: 'list_projects',
    description: 'List saved Unreal Engine projects.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'scan_projects',
    description: 'Rescan disk for Unreal Engine projects.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'list_engines',
    description: 'List installed Unreal Engine versions.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'list_files',
    description: 'List files and folders inside the selected project directory or a subfolder.',
    parameters: {
      type: 'object',
      properties: {
        subDir: { type: 'string', description: 'Optional relative subfolder (e.g. "Config", "Source", "Saved/Logs")' }
      }
    }
  },
  {
    name: 'read_file',
    description: 'Read a text file inside the selected project (.uproject, .ini, .cpp, .h, .cs, .log, etc.).',
    parameters: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Relative path inside project or absolute path' }
      },
      required: ['filePath']
    }
  },
  {
    name: 'write_file',
    description: 'Write or overwrite a text file inside the selected project (configs, code, logs, etc.).',
    parameters: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Relative path inside project or absolute path' },
        content: { type: 'string', description: 'Full new file content' }
      },
      required: ['filePath', 'content']
    }
  },
  {
    name: 'read_log',
    description: 'Read the latest Unreal Engine log tail or filter errors/warnings from Saved/Logs.',
    parameters: {
      type: 'object',
      properties: {
        errorsOnly: { type: 'boolean', description: 'True to return only error/warning/fatal lines' }
      }
    }
  },
  {
    name: 'run_command',
    description: 'Run a shell command inside the selected project directory and capture stdout/stderr.',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Shell command to execute in the project folder' }
      },
      required: ['command']
    }
  },
  {
    name: 'build_project',
    description: 'Build or rebuild the selected C++ Unreal project (Development Editor / Win64).',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: 'build or rebuild', enum: ['build', 'rebuild'] }
      }
    }
  },
  {
    name: 'scan_cpp',
    description: 'Scan C++ modules and source files in the selected project.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'generate_vs_files',
    description: 'Regenerate Visual Studio solution/project files.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'check_health',
    description: 'Run project health check (score, engine version, Intermediate/Saved sizes, issues).',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'clean_intermediate',
    description: 'Clean Intermediate/Binaries folders in the selected project.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'launch_project',
    description: 'Launch the selected project in Unreal Editor.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'git_status',
    description: 'Get Git initialization status, current branch, and uncommitted status.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'git_changes',
    description: 'List uncommitted Git file changes in the selected project.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'git_commit',
    description: 'Commit staged/current changes in the selected project.',
    parameters: {
      type: 'object',
      properties: {
        message: { type: 'string', description: 'Commit message' }
      },
      required: ['message']
    }
  },
  {
    name: 'commit_ai_context',
    description:
      'Gather Git diff, changed files, and Unreal Saved/Logs context (Commit-AI) to understand changes and write a Conventional Commit message.',
    parameters: { type: 'object', properties: {} }
  }
]

function resolveFile(filePath: string, projectPath: string): string {
  const cleaned = filePath.trim()
  return /^[a-zA-Z]:[\\/]/.test(cleaned) || cleaned.startsWith('/')
    ? cleaned
    : `${projectPath}\\${cleaned}`
}

async function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  projectPath: string
): Promise<{ output: string; ok: boolean; editableFile?: EditableFileState }> {
  const api = window.electronAPI
  if (!api) return { ok: false, output: 'Electron IPC unavailable.' }

  if (name === 'list_projects') {
    const list = await api.loadSavedProjects()
    return { ok: true, output: JSON.stringify(list.map((p) => ({ name: p.name, version: p.version, path: p.projectPath }))) }
  }
  if (name === 'scan_projects') {
    const list = await api.scanProjects()
    return { ok: true, output: JSON.stringify(list.map((p) => ({ name: p.name, version: p.version, path: p.projectPath }))) }
  }
  if (name === 'list_engines') {
    const list = await api.loadSavedEngines()
    return { ok: true, output: JSON.stringify(list.map((e) => ({ version: e.version, alias: e.alias, path: e.directoryPath }))) }
  }

  if (!projectPath) {
    return { ok: false, output: 'No target project selected in the UI. Ask the user to select a project first.' }
  }

  switch (name) {
    case 'list_files': {
      const res = await api.projectListFiles(projectPath, String(args.subDir ?? ''))
      return { ok: res.success, output: res.success ? JSON.stringify(res.entries) : (res.error ?? 'Failed') }
    }
    case 'read_file': {
      const target = resolveFile(String(args.filePath ?? ''), projectPath)
      const res = await api.projectReadTextFile(target, projectPath)
      if (!res.success) return { ok: false, output: res.error ?? 'Read failed' }
      return {
        ok: true,
        output: res.content.slice(0, 12000),
        editableFile: { filePath: target, projectPath, content: res.content }
      }
    }
    case 'write_file': {
      const target = resolveFile(String(args.filePath ?? ''), projectPath)
      const content = String(args.content ?? '')
      const res = await api.projectWriteTextFile(target, content, projectPath)
      return {
        ok: res.success,
        output: res.success ? `Saved ${target} (${content.length} chars)` : (res.error ?? 'Write failed'),
        editableFile: res.success ? { filePath: target, projectPath, content } : undefined
      }
    }
    case 'read_log': {
      const log = await api.projectReadLog(projectPath)
      if (!log) return { ok: false, output: 'No log files found under Saved/Logs.' }
      const lines = log.content.split(/\r?\n/)
      const slice = args.errorsOnly
        ? lines.filter((l) => /error|warning|fatal|ensure/i.test(l)).slice(-50)
        : lines.slice(-60)
      return { ok: true, output: `${log.logPath}\n${slice.join('\n')}` }
    }
    case 'run_command': {
      const res = await api.projectRunCommand(projectPath, String(args.command ?? ''))
      const combined = [res.stdout.trim(), res.stderr.trim()].filter(Boolean).join('\n--- stderr ---\n')
      return { ok: res.success, output: combined || res.error || `Exit code: ${res.exitCode}` }
    }
    case 'build_project': {
      const action = args.action === 'rebuild' ? 'rebuild' : 'build'
      const res = await api.projectCppBuild({ projectPath, config: 'Development Editor', platform: 'Win64', action })
      return { ok: res.success, output: res.success ? 'Build succeeded' : (res.error ?? `Exit ${res.exitCode}`) }
    }
    case 'scan_cpp': {
      const res = await api.projectCppScan(projectPath)
      return { ok: !res.error, output: JSON.stringify(res) }
    }
    case 'generate_vs_files': {
      const res = await api.projectGenerateFiles(projectPath)
      return { ok: res.success, output: res.success ? 'VS files generated' : (res.error ?? 'Failed') }
    }
    case 'check_health': {
      const res = await api.projectCheckHealth(projectPath)
      return { ok: true, output: JSON.stringify(res) }
    }
    case 'clean_intermediate': {
      const res = await api.projectCleanIntermediate(projectPath)
      return { ok: res.success, output: JSON.stringify(res) }
    }
    case 'launch_project': {
      const res = await api.launchProject(projectPath)
      return { ok: res.success, output: res.success ? 'Launched Unreal Editor' : (res.error ?? 'Failed') }
    }
    case 'git_status': {
      const res = await api.projectGitStatus(projectPath)
      return { ok: true, output: JSON.stringify(res) }
    }
    case 'git_changes': {
      const res = await api.projectGitHasChanges(projectPath)
      return { ok: true, output: JSON.stringify(res) }
    }
    case 'git_commit': {
      const res = await api.projectGitCommit(projectPath, String(args.message ?? 'Update'))
      return { ok: res.success, output: res.success ? 'Committed' : (res.error ?? 'Failed') }
    }
    case 'commit_ai_context': {
      const ctx = await gatherCommitAiContext(projectPath)
      if (!ctx.hasChanges) {
        return { ok: true, output: 'Working tree is clean (no changes to commit).' }
      }
      return { ok: true, output: buildCommitAiPrompt(ctx) }
    }
    default:
      return { ok: false, output: `Unknown tool: ${name}` }
  }
}

function systemInstruction(projectPath: string): string {
  return [
    'You are the Unreal Launcher AI Assistant.',
    'Use the provided tools whenever the user asks to inspect, list, read, edit files/logs, run commands, build, check health, or run git actions.',
    `Selected target project path: ${projectPath || '(none selected)'}.`,
    'Be concise, accurate, and report actual tool outputs.'
  ].join(' ')
}

async function runGeminiAgent(
  prompt: string,
  cfg: AiProviderConfig,
  projectPath: string,
  onToolStep?: (tool: string, output: string) => void
): Promise<AgentRunResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.geminiModel || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`
  const contents: Array<Record<string, unknown>> = [{ role: 'user', parts: [{ text: prompt }] }]
  let lastTool: ToolCallLog | undefined
  let lastEditable: EditableFileState | undefined

  for (let step = 0; step < 6; step++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction(projectPath) }] },
        contents,
        tools: [{ functionDeclarations: TOOL_DEFS }]
      })
    })
    const data = (await res.json()) as {
      error?: { message?: string }
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; functionCall?: { name: string; args?: Record<string, unknown> } }> }
      }>
    }
    if (!res.ok || data.error) {
      throw new Error(data.error?.message || `Gemini HTTP ${res.status}`)
    }

    const parts = data.candidates?.[0]?.content?.parts ?? []
    const fnCalls = parts.filter((p) => p.functionCall)
    if (fnCalls.length === 0) {
      const reply = parts.map((p) => p.text ?? '').join('').trim() || 'Done.'
      return { reply, toolCall: lastTool, editableFile: lastEditable }
    }

    contents.push({ role: 'model', parts })
    const responseParts: Array<Record<string, unknown>> = []
    for (const part of fnCalls) {
      const fc = part.functionCall!
      onToolStep?.(fc.name, `Running ${fc.name}…`)
      const toolRes = await executeToolCall(fc.name, fc.args ?? {}, projectPath)
      onToolStep?.(fc.name, toolRes.ok ? `${fc.name} done — waiting for AI…` : toolRes.output)
      lastTool = { tool: fc.name, status: toolRes.ok ? 'ok' : 'error', output: toolRes.output }
      if (toolRes.editableFile) lastEditable = toolRes.editableFile
      responseParts.push({
        functionResponse: { name: fc.name, response: { ok: toolRes.ok, result: toolRes.output } }
      })
    }
    contents.push({ role: 'user', parts: responseParts })
  }

  return { reply: 'Reached max tool steps.', toolCall: lastTool, editableFile: lastEditable }
}

async function runGroqAgent(
  prompt: string,
  cfg: AiProviderConfig,
  projectPath: string,
  onToolStep?: (tool: string, output: string) => void
): Promise<AgentRunResult> {
  const url = 'https://api.groq.com/openai/v1/chat/completions'
  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: systemInstruction(projectPath) },
    { role: 'user', content: prompt }
  ]
  const tools = TOOL_DEFS.map((t) => ({ type: 'function', function: t }))
  let lastTool: ToolCallLog | undefined
  let lastEditable: EditableFileState | undefined

  for (let step = 0; step < 6; step++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.groqApiKey}`
      },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model: cfg.groqModel || 'openai/gpt-oss-120b',
        messages,
        tools,
        tool_choice: 'auto'
      })
    })
    const data = (await res.json()) as {
      error?: { message?: string }
      choices?: Array<{
        message?: {
          content?: string | null
          tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>
        }
      }>
    }
    if (!res.ok || data.error) {
      throw new Error(data.error?.message || `Groq HTTP ${res.status}`)
    }

    const msg = data.choices?.[0]?.message
    const calls = msg?.tool_calls ?? []
    if (calls.length === 0) {
      return { reply: msg?.content?.trim() || 'Done.', toolCall: lastTool, editableFile: lastEditable }
    }

    messages.push(msg as Record<string, unknown>)
    for (const tc of calls) {
      let parsedArgs: Record<string, unknown> = {}
      try {
        parsedArgs = JSON.parse(tc.function.arguments || '{}')
      } catch {
        parsedArgs = {}
      }
      onToolStep?.(tc.function.name, `Running ${tc.function.name}…`)
      const toolRes = await executeToolCall(tc.function.name, parsedArgs, projectPath)
      onToolStep?.(
        tc.function.name,
        toolRes.ok ? `${tc.function.name} done — waiting for AI…` : toolRes.output
      )
      lastTool = { tool: tc.function.name, status: toolRes.ok ? 'ok' : 'error', output: toolRes.output }
      if (toolRes.editableFile) lastEditable = toolRes.editableFile
      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: toolRes.output
      })
    }
  }

  return { reply: 'Reached max tool steps.', toolCall: lastTool, editableFile: lastEditable }
}

export async function runConfiguredAgent(
  prompt: string,
  projectPath: string,
  cfg: AiProviderConfig,
  onToolStep?: (tool: string, output: string) => void
): Promise<AgentRunResult> {
  if (cfg.provider === 'gemini' && cfg.geminiApiKey.trim()) {
    return runGeminiAgent(prompt, cfg, projectPath, onToolStep)
  }
  if (cfg.provider === 'groq' && cfg.groqApiKey.trim()) {
    return runGroqAgent(prompt, cfg, projectPath, onToolStep)
  }
  return runAgentCommand(prompt, 'general', projectPath, (line) => onToolStep?.('projectCppBuild', line))
}
