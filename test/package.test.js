import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { satisfiesFloor } from '@nera-static/plugin-utils/guard'

const ROOT = path.resolve(import.meta.dirname, '..')
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf-8'))
const pkg = readJson('package.json')

// What `nera new --starter` copies into a site (nera-cli/src/starter.js).
const STARTER_ENTRIES = ['pages', 'config', 'theme', 'assets', 'plugins', '.neraignore']

// The theme and the plugins a scaffolded site gets (ROADMAP-themes.md §S14 item 4).
const DEPENDENCIES = [
    '@nera-static/plugin-canonical-links',
    '@nera-static/plugin-feed',
    '@nera-static/plugin-images',
    '@nera-static/plugin-link-attributes',
    '@nera-static/plugin-navigation',
    '@nera-static/plugin-page-pagination',
    '@nera-static/plugin-search',
    '@nera-static/plugin-sitemap',
    '@nera-static/plugin-social-media-links',
    '@nera-static/plugin-structured-data',
    '@nera-static/plugin-tags',
    '@nera-static/theme-ansitz',
]

// Whether a caret range's floor reaches `floor` within the same major.
const atLeast = (range, floor) => {
    const version = range.slice(1)
    return version.split('.')[0] === floor.split('.')[0] && satisfiesFloor(version, floor)
}
const dep = (name) => pkg.dependencies[`@nera-static/${name}`]

describe('package.json starter contract', () => {
    it('names the starter with a label and a description', () => {
        expect(pkg.name).toBe('@nera-static/starter-ansitz')
        expect(pkg.nera.starter.label).toBe('Photo blog')
        expect(pkg.nera.starter.description.trim()).not.toBe('')
        // The `nera new` picker shows the npm description, so both say the same.
        expect(pkg.description).toBe(pkg.nera.starter.description)
    })

    it('is found by the starter search', () => {
        expect(pkg.keywords).toContain('nera-starter')
    })

    it('runs on the Node floor of theme-ansitz and the CLI', () => {
        expect(pkg.engines).toEqual({ node: '>=22.12.0' })
    })

    it('depends on theme-ansitz and its eleven plugins (no code blocks in a photo blog), with caret ranges', () => {
        expect(Object.keys(pkg.dependencies).sort()).toEqual(DEPENDENCIES)
        for (const range of Object.values(pkg.dependencies)) expect(range).toMatch(/^\^\d+\.\d+\.\d+$/)
        expect(pkg.peerDependencies).toBeUndefined()
        expect(pkg.optionalDependencies).toBeUndefined()
        // A site keeps its own CLI entry; the starter must not bring one.
        expect(pkg.dependencies['@nera-static/nera']).toBeUndefined()
    })

    it('uses theme-ansitz 2 and every plugin at least at the theme\'s peer floor', () => {
        expect(atLeast(dep('theme-ansitz'), '2.0.0')).toBe(true)
        const theme = readJson('node_modules/@nera-static/theme-ansitz/package.json')
        for (const [name, peer] of Object.entries(theme.peerDependencies)) {
            expect(pkg.dependencies[name], name).toBeDefined()
            expect(atLeast(pkg.dependencies[name], peer.slice(1)), `${name} ${peer}`).toBe(true)
        }
    })

    it('uses plugin-search 3 (its client in /_nera/) and plugin-page-pagination 2.4.0 (its labelled <nav>)', () => {
        expect(atLeast(dep('plugin-search'), '3.0.0')).toBe(true)
        expect(atLeast(dep('plugin-page-pagination'), '2.4.0')).toBe(true)
    })

    it('has no lifecycle scripts besides prepare', () => {
        const lifecycle = [
            'preinstall', 'install', 'postinstall', 'prepublish',
            'preprepare', 'postprepare', 'prepublishOnly', 'prepack', 'postpack',
            'publish', 'postpublish',
        ]
        expect(Object.keys(pkg.scripts).filter((s) => lifecycle.includes(s))).toEqual([])
        expect(Object.keys(pkg.scripts).sort()).toEqual(['lint', 'prepare', 'test', 'test:watch'])
        expect(pkg.scripts.prepare).toBe('husky')
    })

    it('ships only starter folders plus the changelog, and every starter folder it has', () => {
        // The photo credits travel inside theme/ (theme/assets/images/CREDITS.md).
        const documents = ['CHANGELOG.md']
        for (const entry of documents) expect(pkg.files).toContain(entry)
        const folders = pkg.files.filter((entry) => !documents.includes(entry) && !entry.startsWith('!'))
        for (const entry of folders) expect(STARTER_ENTRIES, entry).toContain(entry)
        for (const entry of STARTER_ENTRIES.filter((e) => fs.existsSync(path.join(ROOT, e)))) {
            expect(pkg.files, entry).toContain(entry)
        }
    })

    it('ends the README with First steps, the section nera new prints', () => {
        const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf-8')
        expect(readme.match(/^## .+$/gm).at(-1)).toBe('## First steps')
    })

    it('leaves out only the search index plugin-search writes into theme/assets/ on a local build', () => {
        expect(pkg.files.filter((entry) => entry.startsWith('!'))).toEqual(['!theme/assets/search-index*.json'])
    })

    it('is published publicly from its own repo', () => {
        expect(pkg.publishConfig).toEqual({ access: 'public' })
        expect(pkg.repository.url).toBe('git+https://github.com/seebaermichi/nera-starter-ansitz.git')
        expect(pkg.license).toBe('SEE LICENSE IN LICENSE')
    })

    it('needs sharp only to downscale the photographs, as a devDependency at plugin-images\' range', () => {
        expect(pkg.dependencies.sharp).toBeUndefined()
        const images = readJson('node_modules/@nera-static/plugin-images/package.json')
        expect(pkg.devDependencies.sharp).toBe(images.dependencies.sharp)
    })
})

describe('LICENSE', () => {
    const license = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf-8')

    it('is the MIT licence', () => {
        expect(license).toMatch(/^MIT License\n/)
    })

    it('does not claim the pictures: it excludes theme/assets/images/ and points to the credits', () => {
        expect(license).toMatch(/does not cover the pictures in `theme\/assets\/images\/`/)
        expect(license).toContain('Unsplash License')
        expect(license).toContain('`theme/assets/images/CREDITS.md`')
    })
})
