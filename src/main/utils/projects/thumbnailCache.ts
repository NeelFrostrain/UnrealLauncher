// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import { app, nativeImage } from 'electron'
import crypto from 'crypto'
import { promises as fsPromises } from 'fs'
import path from 'path'
import { getNative } from '../native'

const THUMBNAIL_WIDTH = 320

function getThumbnailCacheDir(): string {
  return path.join(app.getPath('userData'), 'save', 'thumbnails')
}

function getCachePath(sourcePath: string, mtimeMs: number): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    // native loaded statically
    const native = getNative()
    if (native?.getThumbnailCacheFilenameNative) {
      const filename = native.getThumbnailCacheFilenameNative(sourcePath, mtimeMs)
      return path.join(getThumbnailCacheDir(), filename)
    }
  } catch {
    /* fallback */
  }

  const hash = crypto
    .createHash('sha1')
    .update(`${path.normalize(sourcePath).toLowerCase()}:${mtimeMs}`)
    .digest('hex')
  return path.join(getThumbnailCacheDir(), `${hash}.png`)
}

export function getThumbnailCacheRoot(): string {
  return getThumbnailCacheDir()
}

export async function cacheProjectThumbnailAsync(
  thumbnailPath: string | null | undefined
): Promise<string | null> {
  if (!thumbnailPath) return null

  try {
    const stats = await fsPromises.stat(thumbnailPath)
    const cachePath = getCachePath(thumbnailPath, stats.mtimeMs)
    try {
      await fsPromises.access(cachePath)
      return cachePath
    } catch {
      /* not cached yet */
    }

    const image = nativeImage.createFromPath(thumbnailPath)
    if (image.isEmpty()) return thumbnailPath

    const size = image.getSize()
    const resized =
      size.width > THUMBNAIL_WIDTH
        ? image.resize({ width: THUMBNAIL_WIDTH, quality: 'good' })
        : image

    await fsPromises.mkdir(path.dirname(cachePath), { recursive: true })
    await fsPromises.writeFile(cachePath, resized.toPNG())
    return cachePath
  } catch {
    return thumbnailPath
  }
}
