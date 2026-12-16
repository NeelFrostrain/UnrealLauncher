// Copyright (c) 2026 NeelFrostrain. All rights reserved.
/// <reference path="../../../../../preload/index.d.ts" />

export interface CommitAiContext {
  hasChanges: boolean
  changedFiles: Array<{ status: string; file: string }>
  diffStat: string
  diffText: string
  logPath: string
  logErrors: string[]
  logTail: string[]
}

export async function gatherCommitAiContext(projectPath: string): Promise<CommitAiContext> {
  const api = window.electronAPI
  if (!api) {
    throw new Error('Electron IPC is unavailable.')
  }

  const [changes, statRes, diffRes, log] = await Promise.all([
    api.projectGitHasChanges(projectPath),
    api.projectRunCommand(projectPath, 'git diff --stat HEAD'),
    api.projectRunCommand(
      projectPath,
      'git diff HEAD -- . ":(exclude)*.uasset" ":(exclude)*.umap" ":(exclude)*.png" ":(exclude)*.jpg" ":(exclude)*.wav" ":(exclude)*.mp4"'
    ),
    api.projectReadLog(projectPath)
  ])

  const logLines = log ? log.content.split(/\r?\n/).filter(Boolean) : []
  const logErrors = logLines
    .filter((l) => /error|warning|fatal|ensure/i.test(l))
    .slice(-15)
  const logTail = logLines.slice(-20)

  return {
    hasChanges: changes.hasChanges,
    changedFiles: changes.fileList,
    diffStat: (statRes.stdout || '').trim(),
    diffText: (diffRes.stdout || '').trim().slice(0, 6000),
    logPath: log?.logPath ?? '',
    logErrors,
    logTail
  }
}

export function buildCommitAiPrompt(ctx: CommitAiContext): string {
  const filesBlock =
    ctx.changedFiles.map((f) => `${f.status} ${f.file}`).join('\n') || '(none)'
  const logsBlock =
    ctx.logErrors.length > 0
      ? ctx.logErrors.join('\n')
      : ctx.logTail.slice(-10).join('\n') || '(no Saved/Logs found)'

  return [
    'Generate a Commit-AI Conventional Commit message (`type(scope): short description`, followed by concise `CHANGES:`, `LOG CONTEXT:`, and `TECHNICAL DETAILS:` sections).',
    'Understand WHY the changes were made by correlating the Git diff with the Unreal Engine Saved/Logs.',
    '',
    'CHANGED FILES:',
    filesBlock,
    '',
    'DIFF STAT:',
    ctx.diffStat || '(no diff stat)',
    '',
    'GIT DIFF (non-binary):',
    ctx.diffText || '(only untracked or binary Unreal assets)',
    '',
    `UNREAL SAVED LOG (${ctx.logPath || 'none'}):`,
    logsBlock
  ].join('\n')
}

export function buildLocalCommitAiMessage(ctx: CommitAiContext): string {
  const files = ctx.changedFiles.map((f) => f.file)
  const firstFolder = files[0]?.split(/[\\/]/)[0]?.toLowerCase()
  const scope = firstFolder && !firstFolder.includes('.') ? firstFolder : 'project'

  const hasFixSignal =
    ctx.logErrors.length > 0 ||
    files.some((f) => /fix|crash|error/i.test(f)) ||
    /fix|bug|null|guard/i.test(ctx.diffText)
  const hasConfigSignal = files.every((f) => /\.(ini|uproject|json|md)$/i.test(f))
  const type = hasFixSignal ? 'fix' : hasConfigSignal ? 'chore' : 'feat'

  const fileSummary =
    files.length === 1
      ? `update ${files[0]}`
      : `update ${files.length} files across ${scope}`

  const lines: string[] = [
    `${type}(${scope}): ${fileSummary}`,
    '',
    'CHANGES:',
    ...ctx.changedFiles.slice(0, 12).map((f) => `- [${f.status}] ${f.file}`)
  ]

  if (ctx.logErrors.length > 0) {
    lines.push('', 'SAVED LOG CONTEXT:', ...ctx.logErrors.slice(-4).map((l) => `- ${l.trim()}`))
  }

  if (ctx.diffStat) {
    lines.push('', 'TECHNICAL DETAILS:', ctx.diffStat)
  }

  return lines.join('\n')
}
