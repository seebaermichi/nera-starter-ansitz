import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const imagesDir = path.join(root, 'theme/assets/images')
// The theme's fixture, the only source scripts/downscale-photos.js reads.
// Absent in CI, where only this repo is checked out.
const originalsDir = path.join(root, '../nera-theme-ansitz/test/site/theme/assets/images')
const hasOriginals = fs.existsSync(originalsDir)

const LONG_EDGE = 2400
// The credits live next to the pictures, so `nera new` copies them into the site.
const CREDITS = 'CREDITS.md'
const entries = fs.readdirSync(imagesDir).filter((file) => !file.startsWith('.')).sort()
const images = entries.filter((file) => file !== CREDITS)
const credits = fs.readFileSync(path.join(imagesDir, CREDITS), 'utf-8')
// File names relative to the folder: the table's last column and the hero note.
const creditedFiles = [...credits.matchAll(/`([^`/\s]+\.jpg)`/g)].map((match) => match[1])

describe('sample photographs', () => {
    it('ships the fixture\'s twenty JPEGs and their credits, nothing else', () => {
        expect(entries).toEqual([...images, CREDITS].sort())
        expect(images).toHaveLength(20)
        expect(images.every((file) => file.endsWith('.jpg'))).toBe(true)
        const total = images.reduce(
            (sum, file) => sum + fs.statSync(path.join(imagesDir, file)).size,
            0,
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

    it('credits every file, and only files that exist, by paths relative to the folder', () => {
        expect([...creditedFiles].sort()).toEqual(images)
        // Inside a scaffolded site the starter's paths would point nowhere.
        expect(credits).not.toContain('theme/assets/images/')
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

    // A re-run must never delete the credits that sit next to the pictures.
    it('downscale-photos.js replaces only JPEGs and keeps CREDITS.md', async () => {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ansitz-downscale-'))
        try {
            const source = path.join(tmp, 'originals')
            const target = path.join(tmp, 'images')
            fs.mkdirSync(source)
            fs.mkdirSync(target)
            await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#808080' } })
                .jpeg()
                .toFile(path.join(source, 'kept.jpg'))
            fs.writeFileSync(path.join(target, CREDITS), '# Credits\n')
            fs.writeFileSync(path.join(target, 'stale.jpg'), 'old')
            execFileSync(process.execPath, [path.join(root, 'scripts/downscale-photos.js'), source, target])
            expect(fs.readdirSync(target).sort()).toEqual([CREDITS, 'kept.jpg'])
            expect(fs.readFileSync(path.join(target, CREDITS), 'utf-8')).toBe('# Credits\n')
            const meta = await sharp(path.join(target, 'kept.jpg')).metadata()
            expect([meta.width, meta.height]).toEqual([LONG_EDGE, LONG_EDGE / 2])
        } finally {
            fs.rmSync(tmp, { recursive: true, force: true })
        }
    })
})
