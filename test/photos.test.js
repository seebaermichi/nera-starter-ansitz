import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const imagesDir = path.join(root, 'theme/assets/images')
// The theme's fixture, the only source scripts/downscale-photos.js reads.
// Absent in CI, where only this repo is checked out.
const originalsDir = path.join(root, '../nera-theme-ansitz/test/site/theme/assets/images')
const hasOriginals = fs.existsSync(originalsDir)

const LONG_EDGE = 2400
const images = fs.readdirSync(imagesDir).filter((file) => !file.startsWith('.')).sort()
const credits = fs.readFileSync(path.join(root, 'CREDITS.md'), 'utf-8')
const creditedFiles = [...credits.matchAll(/`theme\/assets\/images\/([^`]+)`/g)].map(
    (match) => match[1]
)

describe('sample photographs', () => {
    it('ships the fixture\'s twenty JPEGs', () => {
        expect(images).toHaveLength(20)
        expect(images.every((file) => file.endsWith('.jpg'))).toBe(true)
        const total = images.reduce(
            (sum, file) => sum + fs.statSync(path.join(imagesDir, file)).size,
            0
        )
        console.log(`theme/assets/images/: ${images.length} files, ${(total / 1024 / 1024).toFixed(1)} MB`)
    })

    it.each(images)('%s has a long edge of at most 2400 px and no metadata', async (file) => {
        const meta = await sharp(path.join(imagesDir, file)).metadata()
        expect(meta.format).toBe('jpeg')
        expect(Math.max(meta.width, meta.height)).toBeLessThanOrEqual(LONG_EDGE)
        expect(meta.exif).toBeUndefined()
        expect(meta.xmp).toBeUndefined()
        expect(meta.iptc).toBeUndefined()
        expect(meta.icc).toBeUndefined()
        expect(meta.orientation).toBeUndefined()
    })

    it('credits every file, and only files that exist', () => {
        expect([...creditedFiles].sort()).toEqual(images)
    })

    it('says the files are downscaled copies under the Unsplash License', () => {
        expect(credits).toContain('https://unsplash.com/license')
        expect(credits).toContain('downscaled')
        expect(credits).not.toMatch(/unmodified originals/)
    })

    describe.runIf(hasOriginals)('against the fixture\'s originals', () => {
        it('has exactly the fixture\'s file names', () => {
            const originals = fs.readdirSync(originalsDir).filter((file) => file.endsWith('.jpg')).sort()
            expect(images).toEqual(originals)
        })

        it.each(images)('%s is no larger than its original and keeps its aspect ratio', async (file) => {
            const copy = path.join(imagesDir, file)
            const original = path.join(originalsDir, file)
            const [a, b] = await Promise.all([sharp(copy).metadata(), sharp(original).metadata()])
            expect(a.width).toBeLessThanOrEqual(b.width)
            expect(a.height).toBeLessThanOrEqual(b.height)
            // Downscaling to the long edge exactly, or not at all.
            expect(Math.max(a.width, a.height)).toBe(Math.min(LONG_EDGE, Math.max(b.width, b.height)))
            expect(Math.abs(a.width / a.height - b.width / b.height)).toBeLessThan(0.01)
            expect(fs.statSync(copy).size).toBeLessThanOrEqual(fs.statSync(original).size)
        })
    })
})
