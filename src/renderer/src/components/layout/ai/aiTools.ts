// Copyright (c) 2026 NeelFrostrain. All rights reserved.
/// <reference path="../../../../../preload/index.d.ts" />
import type { AgentId, EditableFileState, ToolCallLog } from './aiAgents'
import { buildLocalCommitAiMessage, gatherCommitAiContext } from './commitAi'

export interface AgentRunResult {
  reply: string
  toolCall?: ToolCallLog
  editableFile?: EditableFileState
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`
}

function resolveProjectFilePath(arg: string, projectPath: string): string {
  const cleaned = arg.replace(/^["']|["']$/g, '').trim()
  if (!cleaned) return ''
  return /^[a-zA-Z]:[\\/]/.test(cleaned) || cleaned.startsWith('/')
    ? cleaned
    : `${projectPath}\\${cleaned}`
}

export async function runAgentCommand(
  prompt: string,
  _agentId: AgentId,
  projectPath: string,
  onBuildLog?: (line: string) => void
): Promise<AgentRunResult> {
  const api = window.electronAPI
  if (!api) {
    return { reply: 'Electron IPC is unavailable in this environment.' }
  }

  const q = prompt.trim()
  const lower = q.toLowerCase()

  // 0. Global commands that don't require a selected project
  if (lower === 'help' || lower === 'tools' || lower.includes('what can you do')) {
    return {
      reply: [
        'Available auto-selected tools:',
        '- **Commands**: `run <cmd>`, `exec <cmd>`, `$ <cmd>`, or `git <subcmd>`',
        '- **Files & Logs**: `list files [dir]`, `show latest logs`, `edit log`, `read <file>`, `edit <file>`, `replace "<old>" with "<new>" in <file>`, `append "<text>" to <file>`',
        '- **Build & C++**: `build project`, `rebuild project`, `scan c++ modules`, `generate vs files`',
        '- **Project**: `check health`, `clean intermediate`, `launch project`, `launch game`, `open folder`, `open terminal`',
        '- **Git & Global**: `git status`, `git branches`, `git changes`, `git commit "<msg>"`, `list projects`, `scan projects`, `list engines`'
      ].join('\n')
    }
  }

  if (lower.includes('list engine') || lower === 'engines') {
    const engines = await api.loadSavedEngines()
    const summary = engines
      .slice(0, 20)
      .map((e) => `- ${e.alias || e.version} (${e.directoryPath})`)
      .join('\n')
    return {
      reply: `Found ${engines.length} engine(s).`,
      toolCall: {
        tool: 'loadSavedEngines',
        status: 'ok',
        output: summary || 'No engines registered.'
      }
    }
  }

  if (lower.includes('list project') || lower === 'projects' || lower === 'scan projects') {
    const list = lower.includes('scan') ? await api.scanProjects() : await api.loadSavedProjects()
    const summary = list
      .slice(0, 20)
      .map((p) => `- ${p.name} (UE ${p.version || '?'}) [${p.size || '?'}]`)
      .join('\n')
    return {
      reply: `Found ${list.length} project(s).`,
      toolCall: {
        tool: lower.includes('scan') ? 'scanProjects' : 'loadSavedProjects',
        status: 'ok',
        output: summary || 'No projects registered.'
      }
    }
  }

  if (!projectPath) {
    return {
      reply:
        'Select a target project in the bottom bar first so I can run commands, edit logs/files, build, or inspect Git on it.'
    }
  }

  // 1. Run arbitrary shell commands inside project directory
  const runMatch = q.match(/^(?:run|exec|cmd|powershell|\$)\s+(.+)$/i)
  if (runMatch || /^(?:npm|npx|dotnet|python|py|dir|ls|git\s+(?:log|diff|show|pull|fetch|tag|remote))\b/i.test(q)) {
    const command = runMatch ? runMatch[1].trim() : q
    const res = await api.projectRunCommand(projectPath, command)
    const combined = [res.stdout.trim(), res.stderr.trim()].filter(Boolean).join('\n--- stderr ---\n')
    return {
      reply: res.success
        ? `Command succeeded: \`${command}\``
        : `Command failed (exit ${res.exitCode ?? '?'}): ${res.error ?? 'See output'}`,
      toolCall: {
        tool: 'projectRunCommand',
        status: res.success ? 'ok' : 'error',
        output: combined || '(No output)'
      }
    }
  }

  // 2. List / browse project files
  const listMatch = q.match(/^(?:list\s+files|files|ls|dir|browse)(?:\s+(.+))?$/i)
  if (listMatch) {
    const subDir = (listMatch[1] ?? '').trim()
    const res = await api.projectListFiles(projectPath, subDir)
    const formatted = res.entries
      .map((e) => (e.isDirectory ? `[DIR]  ${e.relativePath}/` : `[FILE] ${e.relativePath} (${formatBytes(e.sizeBytes)})`))
      .join('\n')
    return {
      reply: res.success
        ? `Listed ${res.entries.length} item(s) in ${subDir || 'project root'}.`
        : `Failed to list files: ${res.error ?? 'Unknown error'}`,
      toolCall: {
        tool: 'projectListFiles',
        status: res.success ? 'ok' : 'error',
        output: formatted || res.error || '(Empty directory)'
      }
    }
  }

  // 3. Direct inline edit: replace "<old>" with "<new>" in <file> | append "<text>" to <file>
  const replaceMatch = q.match(/^replace\s+["']([^"']+)["']\s+with\s+["']([^"']*)["']\s+in\s+(.+)$/i)
  if (replaceMatch) {
    const [, oldText, newText, rawTarget] = replaceMatch
    const targetPath = resolveProjectFilePath(rawTarget, projectPath)
    const readRes = await api.projectReadTextFile(targetPath, projectPath)
    if (!readRes.success) {
      return {
        reply: `Failed to read ${targetPath}: ${readRes.error ?? 'Not found'}`,
        toolCall: { tool: 'projectReadTextFile', status: 'error', output: readRes.error ?? 'Read failed' }
      }
    }
    if (!readRes.content.includes(oldText)) {
      return {
        reply: `Could not find "${oldText}" in ${targetPath}.`,
        toolCall: { tool: 'projectWriteTextFile', status: 'error', output: 'Target text not found' }
      }
    }
    const updated = readRes.content.split(oldText).join(newText)
    const writeRes = await api.projectWriteTextFile(targetPath, updated, projectPath)
    return {
      reply: writeRes.success
        ? `Updated ${targetPath} (replaced "${oldText}" with "${newText}").`
        : `Failed to save ${targetPath}: ${writeRes.error ?? 'Unknown error'}`,
      toolCall: {
        tool: 'projectWriteTextFile',
        status: writeRes.success ? 'ok' : 'error',
        output: writeRes.success ? `Saved ${updated.length} chars` : (writeRes.error ?? 'Write failed')
      },
      editableFile: writeRes.success ? { filePath: targetPath, projectPath, content: updated } : undefined
    }
  }

  const appendMatch = q.match(/^append\s+["']([^"']+)["']\s+to\s+(.+)$/i)
  if (appendMatch) {
    const [, textToAppend, rawTarget] = appendMatch
    const targetPath = resolveProjectFilePath(rawTarget, projectPath)
    const readRes = await api.projectReadTextFile(targetPath, projectPath)
    const base = readRes.success ? readRes.content : ''
    const updated = base && !base.endsWith('\n') ? `${base}\n${textToAppend}\n` : `${base}${textToAppend}\n`
    const writeRes = await api.projectWriteTextFile(targetPath, updated, projectPath)
    return {
      reply: writeRes.success
        ? `Appended line to ${targetPath}.`
        : `Failed to write ${targetPath}: ${writeRes.error ?? 'Unknown error'}`,
      toolCall: {
        tool: 'projectWriteTextFile',
        status: writeRes.success ? 'ok' : 'error',
        output: writeRes.success ? `Saved ${updated.length} chars` : (writeRes.error ?? 'Write failed')
      },
      editableFile: writeRes.success ? { filePath: targetPath, projectPath, content: updated } : undefined
    }
  }

  // 3b. Commit-AI (uses Git changes + Saved/Logs)
  if (
    lower.includes('commit-ai') ||
    lower.includes('commit ai') ||
    lower.includes('generate commit') ||
    lower.includes('smart commit')
  ) {
    const ctx = await gatherCommitAiContext(projectPath)
    if (!ctx.hasChanges) {
      return {
        reply: 'Working tree is clean — no changes to analyze for Commit-AI.',
        toolCall: { tool: 'commitAi', status: 'ok', output: 'No uncommitted changes.' }
      }
    }
    const msg = buildLocalCommitAiMessage(ctx)
    if (lower.includes('and commit') || lower.includes('auto commit')) {
      const res = await api.projectGitCommit(projectPath, msg)
      return {
        reply: res.success
          ? `Committed with Commit-AI:\n\`\`\`\n${msg}\n\`\`\``
          : `Commit failed: ${res.error ?? 'Unknown'}`,
        toolCall: {
          tool: 'commitAi',
          status: res.success ? 'ok' : 'error',
          output: msg
        }
      }
    }
    return {
      reply: `Generated Commit-AI message using Git changes + ${ctx.logErrors.length > 0 ? 'Saved/Logs errors' : 'Saved/Logs'}:\n\`\`\`\n${msg}\n\`\`\`\nSay \`commit-ai and commit\` to commit with this message.`,
      toolCall: { tool: 'commitAi', status: 'ok', output: msg }
    }
  }

  // 4. Logs (edit latest log OR inspect tail/errors)
  if (lower.includes('edit log') || lower.includes('edit latest log')) {
    const log = await api.projectReadLog(projectPath)
    if (!log) {
      return {
        reply: 'No log files found under Saved/Logs for this project.',
        toolCall: { tool: 'projectReadLog', status: 'error', output: 'Saved/Logs is empty.' }
      }
    }
    const fileRes = await api.projectReadTextFile(log.logPath, projectPath)
    const content = fileRes.success ? fileRes.content : log.content
    return {
      reply: `Opened ${log.logPath} for editing (${formatBytes(log.sizeBytes)}).`,
      toolCall: { tool: 'projectReadTextFile', status: 'ok', output: `${log.logPath} (${content.length} chars)` },
      editableFile: { filePath: log.logPath, projectPath, content }
    }
  }

  if (lower.includes('log') || lower.includes('error') || lower.includes('warn')) {
    const log = await api.projectReadLog(projectPath)
    if (!log) {
      return {
        reply: 'No log files found under Saved/Logs for this project.',
        toolCall: { tool: 'projectReadLog', status: 'error', output: 'Saved/Logs is empty.' }
      }
    }
    const lines = log.content.split(/\r?\n/)
    const errorsOnly = lower.includes('error') || lower.includes('warn')
    const filtered = errorsOnly
      ? lines.filter((l) => /error|warning|fatal|ensure/i.test(l)).slice(-40)
      : lines.slice(-45)
    return {
      reply: `Read ${log.logPath} (${formatBytes(log.sizeBytes)}).`,
      toolCall: {
        tool: 'projectReadLog',
        status: 'ok',
        output: filtered.join('\n') || '(No matching lines in latest log tail)'
      }
    }
  }

  // 5. Build / C++ / VS Project Files
  if (lower.includes('build') || lower.includes('compile')) {
    const lines: string[] = []
    const unsub = api.onCppLogOutput((entry) => {
      if (entry.projectPath === projectPath) {
        lines.push(`[${entry.type}] ${entry.text}`)
        onBuildLog?.(lines.slice(-30).join('\n'))
      }
    })
    try {
      const res = await api.projectCppBuild({
        projectPath,
        config: 'Development Editor',
        platform: 'Win64',
        action: lower.includes('rebuild') ? 'rebuild' : 'build'
      })
      return {
        reply: res.success
          ? 'Build succeeded (Development Editor / Win64).'
          : `Build failed (exit ${res.exitCode ?? '?'}): ${res.error ?? 'See output'}`,
        toolCall: {
          tool: 'projectCppBuild',
          status: res.success ? 'ok' : 'error',
          output: lines.slice(-35).join('\n') || (res.error ?? 'Completed.')
        }
      }
    } finally {
      unsub()
    }
  }

  if (lower.includes('scan c++') || lower.includes('cpp') || lower.includes('modules')) {
    const scan = await api.projectCppScan(projectPath)
    const fileSample = scan.files
      .slice(0, 25)
      .map((f) => `${f.relativePath} (${formatBytes(f.sizeBytes)})`)
      .join('\n')
    return {
      reply: scan.isCppProject
        ? `C++ project: ${scan.modules.length} module(s), ${scan.cppFilesCount} .cpp, ${scan.headerFilesCount} .h.`
        : 'This project has no Source/ folder (Blueprint-only).',
      toolCall: {
        tool: 'projectCppScan',
        status: scan.error ? 'error' : 'ok',
        output: scan.error || fileSample || 'No C++ source files found.'
      }
    }
  }

  if (lower.includes('generate') || lower.includes('vs project') || lower.includes('sln')) {
    const res = await api.projectGenerateFiles(projectPath)
    return {
      reply: res.success
        ? 'Generated Visual Studio project files.'
        : `Failed to generate project files: ${res.error ?? 'Unknown error'}`,
      toolCall: {
        tool: 'projectGenerateFiles',
        status: res.success ? 'ok' : 'error',
        output: res.success ? 'Project files regenerated.' : (res.error ?? 'Failed')
      }
    }
  }

  // 6. Health / Clean / Launch / Folder / Terminal
  if (lower.includes('health')) {
    const h = await api.projectCheckHealth(projectPath)
    const issuesText =
      h.issues.length > 0
        ? h.issues.map((i) => `[${i.type.toUpperCase()}] ${i.message}`).join('\n')
        : 'No issues detected.'
    return {
      reply: `Health Score: ${h.score}% (${h.status}) — UE ${h.engineVersion}, Intermediate: ${formatBytes(h.intermediateSize)}, Saved: ${formatBytes(h.savedSize)}.`,
      toolCall: {
        tool: 'projectCheckHealth',
        status: h.status === 'critical' ? 'error' : 'ok',
        output: issuesText
      }
    }
  }

  if (lower.includes('clean')) {
    const res = await api.projectCleanIntermediate(projectPath)
    return {
      reply: res.success
        ? `Cleaned ${res.cleaned.length} folder(s): ${res.cleaned.join(', ') || 'nothing to clean'}.`
        : `Clean failed: ${res.error ?? 'Unknown error'}`,
      toolCall: {
        tool: 'projectCleanIntermediate',
        status: res.success ? 'ok' : 'error',
        output: res.cleaned.join('\n') || res.error || 'Done'
      }
    }
  }

  if (lower.includes('open folder') || lower.includes('explorer')) {
    const res = await api.openDirectory(projectPath)
    return {
      reply: res.success ? 'Opened project folder.' : `Failed: ${res.error ?? 'Unknown'}`,
      toolCall: { tool: 'openDirectory', status: res.success ? 'ok' : 'error', output: projectPath }
    }
  }

  if (lower.includes('terminal')) {
    const res = await api.projectOpenTerminal(projectPath)
    return {
      reply: res.success ? 'Opened project terminal.' : `Failed: ${res.error ?? 'Unknown'}`,
      toolCall: { tool: 'projectOpenTerminal', status: res.success ? 'ok' : 'error', output: projectPath }
    }
  }

  if (lower.includes('launch') || lower.includes('open editor')) {
    const res = await api.launchProject(projectPath)
    return {
      reply: res.success ? 'Launching Unreal Editor…' : `Launch failed: ${res.error ?? 'Unknown'}`,
      toolCall: {
        tool: 'launchProject',
        status: res.success ? 'ok' : 'error',
        output: res.success ? 'Editor process spawned.' : (res.error ?? 'Error')
      }
    }
  }

  // 7. Git
  const commitMatch = q.match(/^(?:git\s+)?commit\s+["']?(.+?)["']?$/i)
  if (commitMatch) {
    const res = await api.projectGitCommit(projectPath, commitMatch[1].trim())
    return {
      reply: res.success ? `Committed: "${commitMatch[1].trim()}"` : `Commit failed: ${res.error ?? 'Unknown'}`,
      toolCall: {
        tool: 'projectGitCommit',
        status: res.success ? 'ok' : 'error',
        output: res.error ?? 'Commit created.'
      }
    }
  }

  if (lower.includes('git') || lower.includes('branch') || lower.includes('change')) {
    if (lower.includes('branch')) {
      const b = await api.projectGitBranches(projectPath)
      return {
        reply: b.error ? `Git branches error: ${b.error}` : `Current branch: ${b.current}`,
        toolCall: {
          tool: 'projectGitBranches',
          status: b.error ? 'error' : 'ok',
          output: b.branches.join('\n') || b.error || 'No branches'
        }
      }
    }
    if (lower.includes('change')) {
      const ch = await api.projectGitHasChanges(projectPath)
      return {
        reply: ch.hasChanges ? ch.summary : 'Working tree is clean.',
        toolCall: {
          tool: 'projectGitHasChanges',
          status: ch.error ? 'error' : 'ok',
          output: ch.fileList.map((f) => `${f.status} ${f.file}`).join('\n') || 'No changes'
        }
      }
    }
    const st = await api.projectGitStatus(projectPath)
    return {
      reply: st.initialized
        ? `Git initialized on branch "${st.branch}"${st.hasUncommitted ? ' (uncommitted changes)' : ' (clean)'}.`
        : 'Git is not initialized in this project.',
      toolCall: {
        tool: 'projectGitStatus',
        status: 'ok',
        output: JSON.stringify(st, null, 2)
      }
    }
  }

  // 8. Read / Edit File
  if (
    lower.includes('defaultengine') ||
    lower.includes('config') ||
    lower.includes('.uproject') ||
    lower.startsWith('read ') ||
    lower.startsWith('edit ')
  ) {
    let targetPath = ''
    if (lower.includes('.uproject')) {
      const r = await api.projectResolveUprojectPath(projectPath)
      if (r.success) targetPath = r.filePath
    } else if (lower.includes('defaultengine') || lower.includes('config')) {
      const r = await api.projectResolveConfigPath(projectPath)
      if (r.success) targetPath = r.filePath
    } else {
      targetPath = resolveProjectFilePath(q.replace(/^(read|edit)\s+/i, ''), projectPath)
    }

    if (!targetPath) {
      return { reply: 'Could not resolve the target file path in this project.' }
    }

    const fileRes = await api.projectReadTextFile(targetPath, projectPath)
    if (!fileRes.success) {
      return {
        reply: `Failed to read ${targetPath}: ${fileRes.error ?? 'Not found'}`,
        toolCall: {
          tool: 'projectReadTextFile',
          status: 'error',
          output: fileRes.error ?? 'Read failed'
        }
      }
    }

    return {
      reply: `Loaded ${targetPath}. You can edit it directly below and click Save File.`,
      toolCall: {
        tool: 'projectReadTextFile',
        status: 'ok',
        output: `${targetPath} (${fileRes.content.length} chars)`
      },
      editableFile: {
        filePath: targetPath,
        projectPath,
        content: fileRes.content
      }
    }
  }

  return {
    reply:
      'Try: "help", "list files", "run git log -n 5", "show latest logs", "edit log", "read DefaultEngine.ini", "replace \"old\" with \"new\" in Config/DefaultEngine.ini", "build project", "check health", or "git status".'
  }
}
