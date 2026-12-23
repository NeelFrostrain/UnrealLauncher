// Copyright (c) 2026 NeelFrostrain. All rights reserved.
const TTL = 24 * 60 * 60 * 1000 // reuse results for 1 day
const JOB_TIMEOUT_MS = 8000 // never let one slow project stall the queue
let chain: Promise<unknown> = Promise.resolve()

export function getCachedHealthSync<T>(path: string): T | null {
  try {
    const saved = JSON.parse(localStorage.getItem(`health:${path}`) ?? 'null') as {
      at: number
      value: T
    } | null
    if (saved && Date.now() - saved.at < TTL) {
      return saved.value
    }
  } catch {
    /* ignore bad cache */
  }
  return null
}

export function queuedHealth<T>(
  path: string,
  fetcher: () => Promise<T | null>,
  isCancelled: () => boolean
): Promise<T | null> {
  const cached = getCachedHealthSync<T>(path)
  if (cached !== null) return Promise.resolve(cached)

  const key = `health:${path}`
  const job = chain.then(async () => {
    if (isCancelled()) return null // row is gone, skip the scan
    const value = await Promise.race([
      fetcher(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), JOB_TIMEOUT_MS))
    ])
    if (value !== null) {
      try {
        localStorage.setItem(key, JSON.stringify({ at: Date.now(), value }))
      } catch {
        /* storage full */
      }
    }
    return value
  })
  chain = job.catch(() => {})
  return job
}

export function clearQueuedHealthCache(path: string): void {
  try {
    localStorage.removeItem(`health:${path}`)
  } catch {
    /* ignore */
  }
}
