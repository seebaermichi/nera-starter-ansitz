import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { frontmatter, listFiles, loadYaml } from '@nera-static/test-utils'
import { cmsSuite } from '@nera-static/test-utils/cms'

const ROOT = path.resolve(import.meta.dirname, '..')
const CMS_FILE = path.join(ROOT, 'config/cms.yaml')
const pagesDir = path.join(ROOT, 'pages')

const POST_LAYOUT = 'pages/post.pug'

cmsSuite({
    file: CMS_FILE,
    pages: pagesDir,
    // The starter's own views win over the theme's.
    views: [
        path.join(ROOT, 'theme/views'),
        path.join(ROOT, 'node_modules/@nera-static/theme-ansitz/views'),
    ],
    folders: { [POST_LAYOUT]: 'posts' },
})

const samples = listFiles(pagesDir, ['.md']).map((file) => ({
    name: `pages/${file}`,
    front: frontmatter(path.join(pagesDir, file)),
}))
const posts = samples.filter(({ front }) => front.layout === POST_LAYOUT)
const postFields = loadYaml(CMS_FILE).page_types[POST_LAYOUT].fields

describe('config/cms.yaml and the sample posts', () => {
    it('finds a layout on every sample page, so none is typed by its folder', () => {
        for (const { name, front } of samples) expect(front.layout, name).toBeTruthy()
    })

    it('lives in config/, which Nera never copies into public/', () => {
        // Only the assets folder reaches public/; the site keeps core's
        // default, theme/assets/, and no copy of the file sits there.
        const app = loadYaml(path.join(ROOT, 'config', 'app.yaml'))
        expect(app.folders?.assets).toBeUndefined()
        const assets = fs.readdirSync(path.join(ROOT, 'theme', 'assets'), { recursive: true })
        expect(assets.some((file) => path.basename(file) === 'cms.yaml')).toBe(false)
    })

    it('types the post fields the way the sample posts write them', () => {
        expect(postFields.date.type).toBe('date')
        expect(postFields.updated.type).toBe('date')
        expect(postFields.tags.type).toBe('list')
        expect(postFields.series_part.type).toBe('number')
        expect(postFields.facts.type).toBe('list_of_objects')
        expect(postFields.is_post.type).toBe('boolean')
    })

    it('starts a new post as an article, and gives no other field a default', () => {
        expect(postFields.is_post.default).toBe(true)
        expect(Object.keys(postFields).filter((name) => 'default' in postFields[name])).toEqual(['is_post'])
    })

    it('offers the shared blog contract fields and the photo fields Ansitz shows', () => {
        for (const name of ['series', 'series_part', 'facts', 'location', 'image_note']) {
            expect(postFields[name], name).toBeDefined()
        }
        for (const name of ['series', 'location', 'image_note', 'image', 'image_alt']) {
            expect(postFields[name].type, name).toBeUndefined()
        }
    })

    it('asks for image_alt wherever a post sets image', () => {
        expect(postFields.image_alt.help).toMatch(/^Required when the post has a cover image/)
        const withImage = posts.filter(({ front }) => front.image !== undefined)
        expect(withImage.length).toBeGreaterThan(0)
        for (const { name, front } of withImage) {
            expect(typeof front.image_alt, name).toBe('string')
            expect(front.image_alt.trim(), name).not.toBe('')
        }
        // A post without a picture sets neither key: an image_alt alone would
        // describe nothing.
        for (const { name, front } of posts.filter(({ front }) => front.image === undefined)) {
            expect(front.image_alt, name).toBeUndefined()
        }
    })

    it('points every sample image at a photograph the starter ships', () => {
        for (const { name, front } of posts.filter(({ front }) => front.image !== undefined)) {
            const file = front.image.split('?')[0]
            expect(file.startsWith('/images/'), name).toBe(true)
            expect(fs.existsSync(path.join(ROOT, 'theme', 'assets', file)), name).toBe(true)
        }
    })

    it('gives the write-a-post sample every post field but author', () => {
        const sample = posts.find(({ name }) => name === 'pages/posts/write-a-post.md')
        expect(sample).toBeDefined()
        const missing = Object.keys(postFields).filter((key) => !(key in sample.front))
        expect(missing).toEqual(['author'])
    })

    it('matches the facts entries to every sample post that writes facts', () => {
        const entries = Object.keys(postFields.facts.entries).sort()
        const withFacts = posts.filter(({ front }) => front.facts !== undefined)
        expect(withFacts.length).toBeGreaterThan(0)
        for (const { name, front } of withFacts) {
            expect(front.facts.length, name).toBeLessThanOrEqual(4)
            for (const fact of front.facts) expect(Object.keys(fact).sort(), name).toEqual(entries)
        }
    })

    it('finds is_post: true in every sample post, the key structured data reads', () => {
        expect(posts.length).toBeGreaterThan(0)
        for (const { name, front } of posts) expect(front.is_post, name).toBe(true)
    })
})
