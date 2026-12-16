import { contextBridge, ipcRenderer, webFrame } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type { CppBuildOptions } from '../main/ipc/projects/projectCpp'

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('electronAPI', {
      scanEngines: () => ipcRenderer.invoke('scan-engines'),
      loadSavedEngines: () => ipcRenderer.invoke('load-saved-engines'),
      scanProjects: () => ipcRenderer.invoke('scan-projects'),
      launchEngine: (exePath) => ipcRenderer.invoke('launch-engine', exePath),
      launchProject: (projectPath) => ipcRenderer.invoke('launch-project', projectPath),
      openDirectory: (dirPath) => ipcRenderer.invoke('open-directory', dirPath),
      selectEngineFolder: () => ipcRenderer.invoke('select-engine-folder'),
      selectProjectFolder: () => ipcRenderer.invoke('select-project-folder'),
      windowMinimize: () => ipcRenderer.send('window-minimize'),
      windowMaximize: () => ipcRenderer.send('window-maximize'),
      windowClose: () => ipcRenderer.send('window-close'),
      windowIsMaximized: () => ipcRenderer.invoke('window-is-maximized'),
      setZoomFactor: (factor: number): void => {
        webFrame.setZoomFactor(factor)
      },
      getZoomFactor: (): number => {
        return webFrame.getZoomFactor()
      },
      onWindowMaximizedChange: (callback: (isMaximized: boolean) => void): (() => void) => {
        const listener = (_event: Electron.IpcRendererEvent, isMaximized: boolean): void =>
          callback(isMaximized)
        ipcRenderer.on('window-maximized-change', listener)
        return (): void => {
          ipcRenderer.removeListener('window-maximized-change', listener)
        }
      },
      deleteEngine: (directoryPath) => ipcRenderer.invoke('delete-engine', directoryPath),
      deleteProject: (projectPath) => ipcRenderer.invoke('delete-project', projectPath),
      eraseProjectFromDisk: (projectPath: string) =>
        ipcRenderer.invoke('erase-project-from-disk', projectPath),
      onSizeCalculated: (
        callback: (data: { type: 'engine' | 'project'; path: string; size: string }) => void
      ): (() => void) => {
        const listener = (
          _event: Electron.IpcRendererEvent,
          data: { type: 'engine' | 'project'; path: string; size: string }
        ): void => callback(data)
        ipcRenderer.on('size-calculated', listener)
        return (): void => {
          ipcRenderer.removeListener('size-calculated', listener)
        }
      },
      onProjectRemoved: (callback: (data: { projectPath: string }) => void): (() => void) => {
        const listener = (_event: Electron.IpcRendererEvent, data: { projectPath: string }): void =>
          callback(data)
        ipcRenderer.on('project-removed', listener)
        return (): void => {
          ipcRenderer.removeListener('project-removed', listener)
        }
      },
      calculateEngineSize: (directoryPath) =>
        ipcRenderer.invoke('calculate-engine-size', directoryPath),
      updateEngineAlias: (directoryPath: string, alias: string) =>
        ipcRenderer.invoke('update-engine-alias', directoryPath, alias),
      calculateProjectSize: (projectPath) =>
        ipcRenderer.invoke('calculate-project-size', projectPath),
      calculateAllProjectSizes: () => ipcRenderer.invoke('calculate-all-project-sizes'),
      openExternal: (url) => ipcRenderer.invoke('open-external', url),
      checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
      downloadUpdate: () => ipcRenderer.invoke('download-update'),
      installUpdate: () => ipcRenderer.invoke('install-update'),
      getAppVersion: () => ipcRenderer.invoke('get-app-version'),
      checkGithubVersion: () => ipcRenderer.invoke('check-github-version'),
      onDownloadProgress: (
        callback: (progress: {
          percent: number
          bytesPerSecond: number
          transferred: number
          total: number
        }) => void
      ): (() => void) => {
        const listener = (
          _event: Electron.IpcRendererEvent,
          progress: { percent: number; bytesPerSecond: number; transferred: number; total: number }
        ): void => callback(progress)
        ipcRenderer.on('download-progress', listener)
        return (): void => {
          ipcRenderer.removeListener('download-progress', listener)
        }
      },
      getTracerStartup: () => ipcRenderer.invoke('tracer-get-startup'),
      setTracerStartup: (enabled: boolean) => ipcRenderer.invoke('tracer-set-startup', enabled),
      isTracerRunning: () => ipcRenderer.invoke('tracer-is-running'),
      getTracerDataDir: () => ipcRenderer.invoke('tracer-get-data-dir'),
      getTracerMerge: () => ipcRenderer.invoke('tracer-get-merge'),
      setTracerMerge: (enabled: boolean) => ipcRenderer.invoke('tracer-set-merge', enabled),
      getRegistryEngines: () => ipcRenderer.invoke('engines-get-registry'),
      setRegistryEngines: (enabled: boolean) => ipcRenderer.invoke('engines-set-registry', enabled),
      sendDiscordWebhook: (webhookUrl: string, payload: string) =>
        ipcRenderer.invoke('send-discord-webhook', webhookUrl, payload),
      getNativeStatus: () => ipcRenderer.invoke('get-native-status'),
      clearAppData: () => ipcRenderer.invoke('clear-app-data'),
      clearTracerData: () => ipcRenderer.invoke('clear-tracer-data'),
      openLogsFolder: () => ipcRenderer.invoke('open-logs-folder'),
      clearLogs: () => ipcRenderer.invoke('clear-logs'),
      logActivity: (activity: Record<string, unknown>) =>
        ipcRenderer.invoke('log-activity', activity),
      getMainSettings: () => ipcRenderer.invoke('get-main-settings'),
      getRunningProjects: () => ipcRenderer.invoke('get-running-projects'),
      platform: process.platform,
      appVersion: '',
      electronVersion: process.versions.electron ?? '',
      saveMainSettings: (settings) => ipcRenderer.invoke('save-main-settings', settings),
      selectFolder: () => ipcRenderer.invoke('select-folder'),
      selectFile: (filters?: Array<{ name: string; extensions: string[] }>) =>
        ipcRenderer.invoke('select-file', filters),
      loadSavedProjects: () => ipcRenderer.invoke('load-saved-projects'),
      updateProjectVersion: (projectPath: string, newVersion: string) =>
        ipcRenderer.invoke('update-project-version', projectPath, newVersion),
      scanEnginePlugins: (engineDir: string) =>
        ipcRenderer.invoke('scan-engine-plugins', engineDir),
      toggleEnginePluginDefault: (pluginPath: string, enabled: boolean) =>
        ipcRenderer.invoke('toggle-engine-plugin-default', pluginPath, enabled),
      clearEnginePluginCache: () => ipcRenderer.invoke('clear-engine-plugin-cache'),
      getEnginePluginCacheTTL: () => ipcRenderer.invoke('get-engine-plugin-cache-ttl'),
      setEnginePluginCacheTTL: (ms: number) =>
        ipcRenderer.invoke('set-engine-plugin-cache-ttl', ms),
      projectScanPlugins: (projectPath: string) =>
        ipcRenderer.invoke('project-scan-plugins', projectPath),
      clearProjectPluginCache: () => ipcRenderer.invoke('clear-project-plugin-cache'),
      getProjectPluginCacheTTL: () => ipcRenderer.invoke('get-project-plugin-cache-ttl'),
      setProjectPluginCacheTTL: (ms: number) =>
        ipcRenderer.invoke('set-project-plugin-cache-ttl', ms),
      projectTogglePlugin: (projectPath: string, pluginName: string, enabled: boolean) =>
        ipcRenderer.invoke('project-toggle-plugin', projectPath, pluginName, enabled),
      fabGetDefaultPath: () => ipcRenderer.invoke('fab-get-default-path'),
      fabSelectFolder: () => ipcRenderer.invoke('fab-select-folder'),
      fabScanFolder: (folderPath: string) => ipcRenderer.invoke('fab-scan-folder', folderPath),
      fabSavePath: (folderPath: string) => ipcRenderer.invoke('fab-save-path', folderPath),
      fabLoadPath: () => ipcRenderer.invoke('fab-load-path'),
      projectReadLog: (projectPath: string, fromByte?: number) =>
        ipcRenderer.invoke('project-read-log', projectPath, fromByte ?? 0),
      projectCheckHealth: (projectPath: string) =>
        ipcRenderer.invoke('project-check-health', projectPath),
      projectAnalyzeAssets: (projectPath: string) =>
        ipcRenderer.invoke('project-analyze-assets', projectPath),
      projectExportAssetReport: (
        projectPath: string,
        reportContent: string,
        format: 'json' | 'md'
      ) => ipcRenderer.invoke('project-export-asset-report', projectPath, reportContent, format),
      projectGetSnapshots: (projectPath: string) =>
        ipcRenderer.invoke('project-get-snapshots', projectPath),
      projectCreateSnapshot: (projectPath: string, name: string) =>
        ipcRenderer.invoke('project-create-snapshot', projectPath, name),
      projectCreateSnapshotWithProgress: (projectPath: string, name: string) =>
        ipcRenderer.invoke('project-create-snapshot-with-progress', projectPath, name),
      projectRestoreSnapshot: (projectPath: string, snapshotId: string) =>
        ipcRenderer.invoke('project-restore-snapshot', projectPath, snapshotId),
      projectDeleteSnapshot: (projectPath: string, snapshotId: string) =>
        ipcRenderer.invoke('project-delete-snapshot', projectPath, snapshotId),
      projectGitStatus: (projectPath: string) =>
        ipcRenderer.invoke('project-git-status', projectPath),
      projectGitStatusBulk: (projectPaths: string[]) =>
        ipcRenderer.invoke('project-git-status-bulk', projectPaths),
      projectGitInit: (projectPath: string) => ipcRenderer.invoke('project-git-init', projectPath),
      projectLaunchGame: (projectPath: string) =>
        ipcRenderer.invoke('launch-project-game', projectPath),
      projectOpenUproject: (projectPath: string) =>
        ipcRenderer.invoke('project-open-uproject', projectPath),
      projectOpenDefaultConfig: (projectPath: string) =>
        ipcRenderer.invoke('project-open-default-config', projectPath),
      projectOpenSubfolder: (projectPath: string, subfolder: string) =>
        ipcRenderer.invoke('project-open-subfolder', projectPath, subfolder),
      projectGenerateFiles: (projectPath: string) =>
        ipcRenderer.invoke('project-generate-files', projectPath),
      projectCleanIntermediate: (projectPath: string) =>
        ipcRenderer.invoke('project-clean-intermediate', projectPath),
      projectOpenRemote: (remoteUrl: string) =>
        ipcRenderer.invoke('project-open-remote', remoteUrl),
      projectGitReinit: (projectPath: string) =>
        ipcRenderer.invoke('project-git-reinit', projectPath),
      projectGitWriteGitignore: (projectPath: string) =>
        ipcRenderer.invoke('project-git-write-gitignore', projectPath),
      projectGitInitLfs: (projectPath: string) =>
        ipcRenderer.invoke('project-git-init-lfs', projectPath),
      projectGitHasChanges: (projectPath: string) =>
        ipcRenderer.invoke('project-git-has-changes', projectPath),
      projectGitCommit: (projectPath: string, message: string) =>
        ipcRenderer.invoke('project-git-commit', projectPath, message),
      projectGitBranches: (projectPath: string) =>
        ipcRenderer.invoke('project-git-branches', projectPath),
      projectGitSwitchBranch: (
        projectPath: string,
        branch: string,
        create: boolean,
        strategy?: string
      ) =>
        ipcRenderer.invoke(
          'project-git-switch-branch',
          projectPath,
          branch,
          create,
          strategy ?? 'normal'
        ),
      projectGitFileStatus: (projectPath: string) =>
        ipcRenderer.invoke('project-git-file-status', projectPath),
      projectOpenTerminal: (projectPath: string) =>
        ipcRenderer.invoke('project-open-terminal', projectPath),
      projectOpenGithub: (projectPath: string) =>
        ipcRenderer.invoke('project-open-github', projectPath),
      projectReadTextFile: (filePath: string, projectPath: string) =>
        ipcRenderer.invoke('project-read-text-file', filePath, projectPath),
      projectWriteTextFile: (filePath: string, content: string, projectPath: string) =>
        ipcRenderer.invoke('project-write-text-file', filePath, content, projectPath),
      projectResolveConfigPath: (projectPath: string) =>
        ipcRenderer.invoke('project-resolve-config-path', projectPath),
      projectResolveUprojectPath: (projectPath: string) =>
        ipcRenderer.invoke('project-resolve-uproject-path', projectPath),
      projectListFiles: (projectPath: string, subDir?: string) =>
        ipcRenderer.invoke('project-list-files', projectPath, subDir),
      projectRunCommand: (projectPath: string, command: string) =>
        ipcRenderer.invoke('project-run-command', projectPath, command),
      // Engine scan paths (Linux)
      getEngineScanPaths: () => ipcRenderer.invoke('get-engine-scan-paths'),
      saveEngineScanPaths: (paths: string[]) => ipcRenderer.invoke('save-engine-scan-paths', paths),
      // Project scan paths
      getProjectScanPaths: () => ipcRenderer.invoke('get-project-scan-paths'),
      saveProjectScanPaths: (paths: string[]) =>
        ipcRenderer.invoke('save-project-scan-paths', paths),
      // Launch configs
      launchConfigsGet: () => ipcRenderer.invoke('launch-configs-get'),
      launchConfigsSave: (configs: unknown[]) => ipcRenderer.invoke('launch-configs-save', configs),
      launchEngineWithConfig: (exePath: string, config: unknown) =>
        ipcRenderer.invoke('launch-engine-with-config', exePath, config),
      launchProjectWithConfig: (projectPath: string, config: unknown) =>
        ipcRenderer.invoke('launch-project-with-config', projectPath, config),
      onOpenCommandPalette: (callback: () => void): (() => void) => {
        const listener = (): void => callback()
        ipcRenderer.on('open-command-palette', listener)
        return (): void => {
          ipcRenderer.removeListener('open-command-palette', listener)
        }
      },
      onWindowFocus: (callback: () => void): (() => void) => {
        const listener = (): void => callback()
        ipcRenderer.on('app:window-focus', listener)
        return (): void => {
          ipcRenderer.removeListener('app:window-focus', listener)
        }
      },
      onWindowBlur: (callback: () => void): (() => void) => {
        const listener = (): void => callback()
        ipcRenderer.on('app:window-blur', listener)
        return (): void => {
          ipcRenderer.removeListener('app:window-blur', listener)
        }
      },
      // Push events from the palette window (routed via main process)
      onPaletteNavigate: (callback: (route: string) => void): (() => void) => {
        const listener = (_event: Electron.IpcRendererEvent, route: string): void => callback(route)
        ipcRenderer.on('palette-navigate', listener)
        return (): void => {
          ipcRenderer.removeListener('palette-navigate', listener)
        }
      },
      onPaletteAction: (callback: (commandId: string) => void): (() => void) => {
        const listener = (_event: Electron.IpcRendererEvent, commandId: string): void =>
          callback(commandId)
        ipcRenderer.on('palette-action', listener)
        return (): void => {
          ipcRenderer.removeListener('palette-action', listener)
        }
      },
      onSnapshotProgress: (
        callback: (data: {
          current: number
          total: number
          message: string
          percentage: number
        }) => void
      ): (() => void) => {
        const listener = (
          _event: Electron.IpcRendererEvent,
          data: {
            current: number
            total: number
            message: string
            percentage: number
          }
        ): void => callback(data)
        ipcRenderer.on('snapshot-progress', listener)
        return (): void => {
          ipcRenderer.removeListener('snapshot-progress', listener)
        }
      },
      taskManagerGetProcesses: () => ipcRenderer.invoke('task-manager-get-processes'),
      taskManagerKillProcess: (pid: number) => ipcRenderer.invoke('task-manager-kill-process', pid),
      relaunchApp: () => ipcRenderer.invoke('relaunch-app'),
      checkVsSetup: () => ipcRenderer.invoke('vs:check-setup'),
      repairVsSetup: (options?: { targetInstallPath?: string; missingComponentIds?: string[] }) =>
        ipcRenderer.invoke('vs:repair-setup', options),
      onVsLogOutput: (
        callback: (log: {
          timestamp: string
          text: string
          type: 'info' | 'success' | 'warning' | 'error'
        }) => void
      ): (() => void) => {
        const listener = (
          _event: Electron.IpcRendererEvent,
          log: {
            timestamp: string
            text: string
            type: 'info' | 'success' | 'warning' | 'error'
          }
        ): void => callback(log)
        ipcRenderer.on('vs:log-output', listener)
        return (): void => {
          ipcRenderer.removeListener('vs:log-output', listener)
        }
      },
      projectCppScan: (projectPath: string) => ipcRenderer.invoke('project-cpp-scan', projectPath),
      projectCppCreateStructure: (projectPath: string) =>
        ipcRenderer.invoke('project-cpp-create-structure', projectPath),
      projectCppFixTargetRules: (projectPath: string) =>
        ipcRenderer.invoke('project-cpp-fix-target-rules', projectPath),
      projectCppOpenSln: (projectPath: string, ide?: 'vs' | 'rider', customRiderPath?: string) =>
        ipcRenderer.invoke('project-cpp-open-sln', projectPath, ide, customRiderPath),
      projectCppBuild: (options: CppBuildOptions) =>
        ipcRenderer.invoke('project-cpp-build', options),
      projectCppDebug: (projectPath: string, config?: string) =>
        ipcRenderer.invoke('project-cpp-debug', projectPath, config),
      projectCppStopDebug: (projectPath: string) =>
        ipcRenderer.invoke('project-cpp-stop-debug', projectPath),
      projectCppCheckDebug: (projectPath: string) =>
        ipcRenderer.invoke('project-cpp-check-debug', projectPath),
      projectCppCancelBuild: () => ipcRenderer.invoke('project-cpp-cancel-build'),
      projectCppFetchSavedLogs: (projectPath: string) =>
        ipcRenderer.invoke('project-cpp-fetch-saved-logs', projectPath),
      projectCppSaveLogFile: (projectPath: string, content: string) =>
        ipcRenderer.invoke('project-cpp-save-log-file', projectPath, content),
      onCppDebugStatus: (
        callback: (status: { isDebugging: boolean; projectPath: string; exeName?: string }) => void
      ): (() => void) => {
        const listener = (
          _event: Electron.IpcRendererEvent,
          status: { isDebugging: boolean; projectPath: string; exeName?: string }
        ): void => callback(status)
        ipcRenderer.on('cpp-debug-status', listener)
        return (): void => {
          ipcRenderer.removeListener('cpp-debug-status', listener)
        }
      },
      onCppLogOutput: (
        callback: (log: {
          timestamp: string
          text: string
          type: 'info' | 'success' | 'warning' | 'error'
          projectPath: string
        }) => void
      ): (() => void) => {
        const listener = (
          _event: Electron.IpcRendererEvent,
          log: {
            timestamp: string
            text: string
            type: 'info' | 'success' | 'warning' | 'error'
            projectPath: string
          }
        ): void => callback(log)
        ipcRenderer.on('project-cpp-log-output', listener)
        return (): void => {
          ipcRenderer.removeListener('project-cpp-log-output', listener)
        }
      }
    })
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
}
