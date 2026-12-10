import fs from 'fs'

import { describe, expect, test, vi } from 'vitest'

import sharp from 'sharp'
import { fileTypeFromBuffer } from 'file-type'

import {
  SURROGATE_ENUMS,
  makeLanguageSurrogateKey,
} from '@/frame/middleware/set-fastly-surrogate-key'
import { get, head } from '@/tests/helpers/e2etest'

const screenshotSize = fs.statSync('assets/images/_fixtures/screenshot.png').size

describe('dynamic assets', () => {
  vi.setConfig({ testTimeout: 3 * 60 * 1000 })

  test('GET PNG as a WebP', async () => {
    const res = await get('/assets/images/_fixtures/screenshot.webp', {
      responseType: 'buffer',
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('image/webp')

    const fileTypeResult = await fileTypeFromBuffer(res.body)
    if (!fileTypeResult) throw new Error('fileTypeFromBuffer failed')
    const { mime } = fileTypeResult
    expect(mime).toBe('image/webp')
  })

  test('HEAD PNG as a WebP', async () => {
    const res = await head('/assets/images/_fixtures/screenshot.webp')
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('image/webp')
  })

  test('get PNG as a WebP with cache busting prefix', async () => {
    const res = await get(`/assets/cb-${screenshotSize}/images/_fixtures/screenshot.webp`)
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toContain('public')
    expect(res.headers['cache-control']).toMatch(/max-age=[1-9]/)
    expect(res.headers['surrogate-key']).toBe(SURROGATE_ENUMS.MANUAL)
  })

  test.each(['12345', `0${screenshotSize}`])(
    'non-canonical cache busting prefix (%p) redirects to the cb-free URL',
    async (cb) => {
      const res = await get(`/assets/cb-${cb}/mw-1440/images/_fixtures/screenshot.webp`)
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe('/assets/mw-1440/images/_fixtures/screenshot.webp')
      expect(res.headers['cache-control']).toContain('public')
      expect(res.headers['cache-control']).toMatch(/max-age=[1-9]/)
      expect(res.headers['surrogate-key']).toBe(makeLanguageSurrogateKey())

      const redirected = await get(res.headers.location as string)
      expect(redirected.statusCode).toBe(200)
      expect(redirected.headers['content-type']).toBe('image/webp')
    },
  )

  test('PNG with a non-canonical cache busting prefix is still served', async () => {
    const res = await get('/assets/cb-12345/images/_fixtures/screenshot.png')
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('image/png')
  })

  test.each([
    '/assets/images//_fixtures/screenshot.webp',
    `/assets/cb-${screenshotSize}//images/_fixtures/screenshot.webp`,
    '/assets/images/cb-12345/_fixtures/screenshot.webp',
  ])('non-canonical WebP path %p gets a 404', async (url) => {
    const res = await get(url)
    expect(res.statusCode).toBe(404)
    expect(res.headers['content-type']).toMatch(/text\/plain/)
  })

  test('max-width=1000 as a WebP', async () => {
    // _fixtures/screenshot.png is 2000x1494, larger than 1000.
    const res = await get('/assets/images/mw-1000/_fixtures/screenshot.webp', {
      responseType: 'buffer',
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('image/webp')
    const image = sharp(res.body)
    const { width, height } = await image.metadata()
    expect(width).toBe(1000)
    expect(height).toBe(747)
  })

  test('max-width not necessary as a WebP', async () => {
    // _fixtures/electrocat.png is 448x448, smaller than 1000.
    const res = await get('/assets/images/mw-1000/_fixtures/electrocat.webp', {
      responseType: 'buffer',
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('image/webp')
    const image = sharp(res.body)
    const { width, height } = await image.metadata()
    expect(width).toBe(448)
    expect(height).toBe(448)
  })

  test("can't set max-width indicator on the PNG that is already on disk", async () => {
    const res = await get(`/assets/images/mw-1000/_fixtures/screenshot.png`)
    expect(res.statusCode).toBe(404)
  })

  test('max-width has to be a valid number when converting to WebP', async () => {
    {
      const res = await get('/assets/images/mw-0/_fixtures/screenshot.webp')
      expect(res.statusCode).toBe(400)
      expect(res.headers['content-type']).toMatch('text/plain')
      expect(res.body).toMatch('Error: width number (0) is not a valid number')
    }
    {
      const res = await get('/assets/images/mw-1234/_fixtures/screenshot.webp')
      expect(res.statusCode).toBe(400)
      expect(res.headers['content-type']).toMatch('text/plain')
      expect(res.body).toMatch('Error: width number (1234) is not a valid number')
    }
    {
      const res = await get('/assets/images/mw-01440/_fixtures/screenshot.webp')
      expect(res.statusCode).toBe(400)
      expect(res.body).toMatch('Error: width number (01440) is not a valid number')
    }
  })

  test('unrecognized extensions get a 404', async () => {
    const res = await get('/assets/images/_fixtures/screenshot.xxx')
    expect(res.statusCode).toBe(404)
    expect(res.headers['content-type']).toMatch(/text\/plain/)
  })

  test('unrecognized as source PNG get a 404', async () => {
    const res = await get('/assets/images/_fixtures/sceeeeenshoot.png')
    expect(res.statusCode).toBe(404)
    expect(res.headers['content-type']).toMatch(/text\/plain/)
  })

  test('recognized extensions but no equivalent .png get a 404', async () => {
    const res = await get('/assets/images/_fixtures/neverheardof.webp')
    expect(res.statusCode).toBe(404)
    expect(res.headers['content-type']).toMatch(/text\/plain/)
  })

  test('WebP path through an existing PNG gets a 404', async () => {
    const res = await get('/assets/images/_fixtures/screenshot.png/x.webp')
    expect(res.statusCode).toBe(404)
    expect(res.headers['content-type']).toMatch(/text\/plain/)
  })

  test('WebP filename longer than the filesystem limit gets a 404', async () => {
    const res = await get(`/assets/images/${'a'.repeat(300)}.webp`)
    expect(res.statusCode).toBe(404)
    expect(res.headers['content-type']).toMatch(/text\/plain/)
  })

  test.each(['key', 'key=value', '', '&'])(
    'any query string (%p) triggers a redirect',
    async (qs) => {
      const res = await get(`/assets/images/_fixtures/screenshot.webp?${qs}`)
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe('/assets/images/_fixtures/screenshot.webp')
      expect(res.headers['cache-control']).toContain('public')
      expect(res.headers['cache-control']).toMatch(/max-age=[1-9]/)
    },
  )
})
