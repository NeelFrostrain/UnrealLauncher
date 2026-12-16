// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import type { AgentId, EditableFileState, ToolCallLog } from './aiAgents'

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

export async function runAgentCommand(
  prompt: string,
  agentId: AgentId,
  projectPath: string,
  onBuildLog?: (line: string) => void
): Promise<AgentRunResult> {
  const api = window.electronAPI
  if (!api) {
    return { reply: 'Electron IPC is unavailable in this environment.' }
  }

  const q = prompt.trim()
  const lower = q.toLowerCase()

  // Global commands that don't require a selected project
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
        'Please select a target project from the dropdown above first so I can run tools (logs, build, file edit, health, git) on it.'
    }
  }

  // 1. Logs
  if (
    lower.includes('log') ||
    (agentId === 'logs' && (lower.includes('error') || lower.includes('warn')))
  ) {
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
    const output = filtered.join('\n') || '(No matching lines in latest log tail)'
    return {
      reply: `Read ${log.logPath} (${formatBytes(log.sizeBytes)}).`,
      toolCall: { tool: 'projectReadLog', status: 'ok', output }
    }
  }

  // 2. Build / C++
  if (
    lower.includes('build') ||
    lower.includes('compile') ||
    (agentId === 'builder' && lower === 'run')
  ) {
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

  // 3. Health / Clean / Launch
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

  // 4. Read / Edit File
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
      const arg = q.replace(/^(read|edit)\s+/i, '').trim()
      targetPath = arg.includes(':') || arg.startsWith('/') ? arg : `${projectPath}\\${arg}`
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

  // 5. Git
  if (lower.includes('git') || lower.includes('branch') || lower.includes('change') || agentId === 'git') {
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

  return {
    reply:
      'Try commands like: "Check project health", "Show latest logs", "Build project", "Scan C++ modules", "Read DefaultEngine.ini", "Read .uproject file", "Clean intermediate files", "Check git status", or "Launch project".'
  }
}
