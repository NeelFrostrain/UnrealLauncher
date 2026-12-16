// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ul-ai-tools-test-'))
const fakeProjectDir = path.join(tmpRoot, 'TestProject')

vi.mock('electron', () => ({
  app: { getPath: () => tmpRoot },
  shell: { openPath: vi.fn(), openExternal: vi.fn() },
  ipcMain: { handle: vi.fn() }
}))

vi.mock('../utils', async () => {
  return {
    isRegisteredProjectPath: (p: string) =>
      path.resolve(p) === path.resolve(fakeProjectDir) ? fakeProjectDir : null,
    isPathWithinDirectory: (target: string, root: string) => {
      const rel = path.relative(path.resolve(root), path.resolve(target))
      return !rel.startsWith('..') && !path.isAbsolute(rel)
    },
    sanitizePath: (p: string) => ({ success: true, resolvedPath: path.resolve(p) }),
    getNative: () => null
  }
})

vi.mock('../logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }
}))

import {
  handleProjectListFiles,
  handleProjectReadTextFile,
  handleProjectWriteTextFile
} from '../ipc/projects/projectFiles'
import { handleProjectRunCommand } from '../ipc/projects/projectTerminal'
import { runAgentCommand } from '../../renderer/src/components/layout/ai/aiTools'

describe('AI tools main-process handlers', () => {
  beforeEach(() => {
    fs.mkdirSync(path.join(fakeProjectDir, 'Config'), { recursive: true })
    fs.mkdirSync(path.join(fakeProjectDir, 'Saved', 'Logs'), { recursive: true })
    fs.writeFileSync(
      path.join(fakeProjectDir, 'Config', 'DefaultEngine.ini'),
      '[/Script/Engine.Engine]\nNearClipPlane=10.0\n',
      'utf8'
    )
    fs.writeFileSync(
      path.join(fakeProjectDir, 'Saved', 'Logs', 'TestProject.log'),
      'LogInit: Display: Starting\nLogTemp: Error: Test error line\n',
      'utf8'
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('lists project files and blocks directory traversal', async () => {
    const res = await handleProjectListFiles(fakeProjectDir)
    expect(res.success).toBe(true)
    expect(res.entries.some((e) => e.name === 'Config' && e.isDirectory)).toBe(true)

    const escaped = await handleProjectListFiles(fakeProjectDir, '..')
    expect(escaped.success).toBe(false)
  })

  it('reads and edits a project log file on disk', async () => {
    const logPath = path.join(fakeProjectDir, 'Saved', 'Logs', 'TestProject.log')
    const readRes = await handleProjectReadTextFile(logPath, fakeProjectDir)
    expect(readRes.success).toBe(true)
    expect(readRes.content).toContain('Test error line')

    const writeRes = await handleProjectWriteTextFile(
      logPath,
      readRes.content + 'LogTemp: Fixed\n',
      fakeProjectDir
    )
    expect(writeRes.success).toBe(true)
    expect(fs.readFileSync(logPath, 'utf8')).toContain('LogTemp: Fixed')
  })

  it('runs a real command inside the project directory', async () => {
    const res = await handleProjectRunCommand(fakeProjectDir, 'echo ai-self-test-ok')
    expect(res.success).toBe(true)
    expect(res.exitCode).toBe(0)
    expect(res.stdout).toContain('ai-self-test-ok')

    const emptyRes = await handleProjectRunCommand(fakeProjectDir, '   ')
    expect(emptyRes.success).toBe(false)
  })
})

describe('AI auto-tool router (runAgentCommand)', () => {
  beforeEach(() => {
    const logContent = 'LogInit: Ready\nLogCompile: Error: Missing semicolon\n'
    const iniContent = 'NearClipPlane=10.0\n'
    ;(globalThis as unknown as { window: unknown }).window = {
      electronAPI: {
        loadSavedEngines: vi.fn(async () => [
          { version: '5.7.4', alias: 'UE 5.7', directoryPath: 'D:\\UE_5.7', size: '30 GB' }
        ]),
        loadSavedProjects: vi.fn(async () => [
          { name: 'TestProject', version: '5.7', size: '1.2 GB', projectPath: fakeProjectDir }
        ]),
        scanProjects: vi.fn(async () => []),
        projectRunCommand: vi.fn(async (_p: string, cmd: string) => ({
          success: true,
          exitCode: 0,
          stdout: `ran: ${cmd}`,
          stderr: ''
        })),
        projectListFiles: vi.fn(async () => ({
          success: true,
          entries: [{ name: 'Config', relativePath: 'Config', isDirectory: true, sizeBytes: 0 }]
        })),
        projectReadLog: vi.fn(async () => ({
          logPath: path.join(fakeProjectDir, 'Saved', 'Logs', 'TestProject.log'),
          content: logContent,
          sizeBytes: logContent.length
        })),
        projectReadTextFile: vi.fn(async (filePath: string) => ({
          success: true,
          content: filePath.endsWith('.log') ? logContent : iniContent
        })),
        projectWriteTextFile: vi.fn(async () => ({ success: true })),
        projectCheckHealth: vi.fn(async () => ({
          score: 95,
          status: 'healthy',
          engineVersion: '5.7',
          intermediateSize: 1024,
          savedSize: 2048,
          issues: []
        })),
        projectGitStatus: vi.fn(async () => ({
          initialized: true,
          branch: 'main',
          hasUncommitted: true
        })),
        projectGitHasChanges: vi.fn(async () => ({
          hasChanges: true,
          summary: '1 modified',
          fileList: [{ status: 'M', file: 'Source/MyActor.cpp' }]
        })),
        projectGitCommit: vi.fn(async () => ({ success: true }))
      }
    }
  })

  it('auto-selects tools for commands, logs, file edits, health, and git without switching agents', async () => {
    const helpRes = await runAgentCommand('help', 'general', '')
    expect(helpRes.reply).toContain('Available auto-selected tools')

    const engRes = await runAgentCommand('list engines', 'general', '')
    expect(engRes.toolCall?.tool).toBe('loadSavedEngines')

    const cmdRes = await runAgentCommand('run git log -n 3', 'general', fakeProjectDir)
    expect(cmdRes.toolCall?.tool).toBe('projectRunCommand')
    expect(cmdRes.toolCall?.output).toContain('ran: git log -n 3')

    const lsRes = await runAgentCommand('list files Config', 'general', fakeProjectDir)
    expect(lsRes.toolCall?.tool).toBe('projectListFiles')

    const editLogRes = await runAgentCommand('edit log', 'general', fakeProjectDir)
    expect(editLogRes.editableFile?.filePath).toContain('TestProject.log')

    const errLogRes = await runAgentCommand('show errors', 'general', fakeProjectDir)
    expect(errLogRes.toolCall?.tool).toBe('projectReadLog')
    expect(errLogRes.toolCall?.output).toContain('Missing semicolon')

    const replaceRes = await runAgentCommand(
      'replace "10.0" with "3.0" in Config/DefaultEngine.ini',
      'general',
      fakeProjectDir
    )
    expect(replaceRes.toolCall?.tool).toBe('projectWriteTextFile')
    expect(replaceRes.editableFile?.content).toContain('NearClipPlane=3.0')

    const healthRes = await runAgentCommand('check health', 'general', fakeProjectDir)
    expect(healthRes.toolCall?.tool).toBe('projectCheckHealth')

    const commitRes = await runAgentCommand('git commit "fix config"', 'general', fakeProjectDir)
    expect(commitRes.toolCall?.tool).toBe('projectGitCommit')

    const commitAiRes = await runAgentCommand(
      'Commit-AI from changes and logs',
      'general',
      fakeProjectDir
    )
    expect(commitAiRes.toolCall?.tool).toBe('commitAi')
    expect(commitAiRes.toolCall?.output).toContain('fix(source):')
    expect(commitAiRes.toolCall?.output).toContain('SAVED LOG CONTEXT:')
    expect(commitAiRes.toolCall?.output).toContain('Missing semicolon')
  })
})
