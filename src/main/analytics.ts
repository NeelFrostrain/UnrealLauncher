// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { app } from 'electron'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { loadMainSettings } from './store'

type AnalyticsEvent = 'app_first_open' | 'app_open' | 'app_session_end'

interface AnalyticsState {
  installId: string
  firstOpenSent: boolean
}

const DEFAULT_ANALYTICS_URL = process.env.UL_ANALYTICS_URL || ''
let sessionStartMs = Date.now()
let cachedState: AnalyticsState | null = null

function getStateFilePath(): string {
  return path.join(app.getPath('userData'), 'analytics.json')
}

function loadOrCreateState(): AnalyticsState {
  if (cachedState) return cachedState
  const file = getStateFilePath()
  try {
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<AnalyticsState>
      if (parsed.installId) {
        cachedState = {
          installId: parsed.installId,
          firstOpenSent: Boolean(parsed.firstOpenSent)
        }
        return cachedState
      }
    }
  } catch {
    /* recreate */
  }
  cachedState = { installId: crypto.randomUUID(), firstOpenSent: false }
  saveState(cachedState)
  return cachedState
}

function saveState(state: AnalyticsState): void {
  try {
    fs.writeFileSync(getStateFilePath(), JSON.stringify(state), 'utf8')
  } catch {
    /* ignore */
  }
}

function isAnalyticsEnabled(): boolean {
  if (!DEFAULT_ANALYTICS_URL) return false
  try {
    const settings = loadMainSettings() as unknown as Record<string, unknown>
    if (settings.analyticsEnabled === false) return false
  } catch {
    /* default enabled when endpoint configured */
  }
  return true
}

async function sendEvent(event: AnalyticsEvent, durationSec?: number): Promise<void> {
  if (!isAnalyticsEnabled()) return
  const state = loadOrCreateState()
  try {
    await fetch(DEFAULT_ANALYTICS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(3000),
      body: JSON.stringify({
        installId: state.installId,
        event,
        appVersion: app.getVersion(),
        os: process.platform,
        arch: process.arch,
        locale: app.getLocale(),
        ...(typeof durationSec === 'number' ? { durationSec } : {})
      })
    })
  } catch {
    /* never block or throw on analytics failure */
  }
}

export function initAnalytics(): void {
  sessionStartMs = Date.now()
  if (!isAnalyticsEnabled()) return
  const state = loadOrCreateState()
  if (!state.firstOpenSent) {
    state.firstOpenSent = true
    saveState(state)
    void sendEvent('app_first_open')
  }
  void sendEvent('app_open')
}

export function shutdownAnalytics(): void {
  if (!isAnalyticsEnabled()) return
  const durationSec = Math.max(0, Math.round((Date.now() - sessionStartMs) / 1000))
  void sendEvent('app_session_end', durationSec)
}
