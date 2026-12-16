import nodePath from 'path'

import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Response } from 'express'

import type { ExtendedRequest } from '@/types'

const { readFile, stat } = vi.hoisted(() => ({ readFile: vi.fn(), stat: vi.fn() }))

vi.mock('fs/promises', () => ({ default: { readFile, stat } }))

const { default: dynamicAssets } = await import('@/assets/middleware/dynamic-assets')

function makeReq(path: string, originalUrl = path) {
  return { url: path, path, originalUrl, method: 'GET', query: {} } as unknown as ExtendedRequest
}

function makeRes() {
  const res = {
    status: vi.fn(() => res),
    type: vi.fn(() => res),
    set: vi.fn(() => res),
    setHeader: vi.fn(() => res),
    hasHeader: vi.fn(() => false),
    getHeader: vi.fn(),
    send: vi.fn(() => res),
    safeRedirect: vi.fn(),
  }
  return res
}

describe('dynamic assets error handling', () => {
  afterEach(() => {
    readFile.mockReset()
    stat.mockReset()
  })

  test('rethrows when sharp cannot decode the source PNG', async () => {
    readFile.mockResolvedValue(Buffer.from('garbage'))
    const res = makeRes()
    await expect(
      dynamicAssets(makeReq('/assets/images/x.webp'), res as unknown as Response, vi.fn()),
    ).rejects.toThrow()
    expect(res.status).not.toHaveBeenCalledWith(404)
  })

  test('rethrows when a resized source PNG cannot be decoded', async () => {
    readFile.mockResolvedValue(Buffer.from('garbage'))
    const res = makeRes()
    await expect(
      dynamicAssets(makeReq('/assets/mw-1440/images/x.webp'), res as unknown as Response, vi.fn()),
    ).rejects.toThrow()
    expect(res.status).not.toHaveBeenCalledWith(404)
  })

  test('responds 404 when the source PNG does not exist', async () => {
    readFile.mockRejectedValue(Object.assign(new Error('not found'), { code: 'ENOENT' }))
    const res = makeRes()
    await dynamicAssets(makeReq('/assets/images/x.webp'), res as unknown as Response, vi.fn())
    expect(readFile).toHaveBeenCalledWith(nodePath.resolve('assets/images/x.png'))
    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.send).toHaveBeenCalledWith('Asset not found')
  })

  test('redirects a stale cache busting prefix without reading the source PNG', async () => {
    stat.mockResolvedValue({ size: 42 })
    const res = makeRes()
    await dynamicAssets(
      makeReq('/assets/images/x.webp', '/assets/cb-41/images/x.webp'),
      res as unknown as Response,
      vi.fn(),
    )
    expect(res.safeRedirect).toHaveBeenCalledWith(302, '/assets/images/x.webp')
    expect(readFile).not.toHaveBeenCalled()
  })

  test('pods with different PNG sizes redirect to the same cb-free URL', async () => {
    // During a rollout, the old pod has the 41 byte PNG and the new pod has the 42 byte PNG.
    for (const [podSize, cb] of [
      [41, 42],
      [42, 41],
    ]) {
      stat.mockResolvedValue({ size: podSize })
      const res = makeRes()
      await dynamicAssets(
        makeReq('/assets/mw-1440/images/x.webp', `/assets/cb-${cb}/mw-1440/images/x.webp`),
        res as unknown as Response,
        vi.fn(),
      )
      expect(res.safeRedirect).toHaveBeenCalledWith(302, '/assets/mw-1440/images/x.webp')
    }

    // The cb-free URL never redirects, so no revision can send it back to a cb URL.
    stat.mockClear()
    readFile.mockResolvedValue(Buffer.from('garbage'))
    const res = makeRes()
    await expect(
      dynamicAssets(makeReq('/assets/mw-1440/images/x.webp'), res as unknown as Response, vi.fn()),
    ).rejects.toThrow()
    expect(stat).not.toHaveBeenCalled()
    expect(res.safeRedirect).not.toHaveBeenCalled()
  })
})
