import { describe, it, expect, inject } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import { ROOT as root, nera } from './helpers.js'

// Scaffolded (and the default site built once) by test/global-setup.js.
const sites = inject('sites')

// What `nera new --starter` copies into a site (nera-cli/src/starter.js).
const STARTER_ENTRIES = ['pages', 'config', 'theme', 'assets', 'plugins', '.neraignore']

// The English posts of the theme's fixture "Ansitz" (nera-theme-ansitz test/site).
const FIXTURE_POSTS = [
    'bear-blizzard', 'field-red-nine-days', 'frame-bee-thistle', 'frame-ladybird-leaf',
    'frame-ladybird-stem', 'frame-parakeet', 'frame-warbler', 'horses-do-swim',
    'jay-would-not-turn', 'kirkjufell-rain', 'lake-without-wind', 'long-legs-flat-water',
    'mountain-in-cloud', 'owl-waited-longer', 'small-birds-bad-light', 'two-lovebirds',
    'two-metres-down', 'water-falling', 'winter-hide-checklist',
]
const PAGES = ['index.html', 'archive.html', 'about.html', 'search.html', 'imprint.html', 'privacy.html']
const TAGS = [
    'bears', 'birds', 'black-and-white', 'egypt', 'finland', 'flowers', 'frames', 'garden',
    'hides', 'insects', 'kenya', 'landscape', 'owls', 'spring', 'water', 'winter', 'writing',
]

// Every rule of `nera check`, the opt-in ones included.
const RULES = [
    'a11y-html-lang', 'a11y-title', 'a11y-h1', 'a11y-heading-skip', 'a11y-img-alt',
    'a11y-form-label', 'a11y-link-name', 'a11y-main', 'a11y-skip-link', 'a11y-nav-name',
    'a11y-duplicate-id', 'a11y-viewport-zoom', 'a11y-link-lang', 'a11y-target-blank',
    'a11y-reduced-motion', 'privacy-third-party', 'privacy-consent-leak', 'privacy-insecure',
    'privacy-storage', 'legal-imprint-link', 'legal-privacy-link', 'legal-outdated-law',
    'seo-jsonld',
]

// The canonical link plugin-canonical-links writes into every page.
const CANONICAL = /<link href="https:\/\/example\.com\/[^"]*" rel="canonical">/g

// Every string theme-ansitz renders through t() (its README, "Translations").
const THEME_KEYS = [
    'About the author', 'All posts', 'Language', 'Legal', 'Main navigation', 'Part',
    'Published', 'Read more', 'Recent posts', 'Series', 'Skip to content', 'Updated', 'posts',
]

const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf-8')
const readYaml = (dir, file) => parse(read(dir, file))
const frontmatter = (dir, file) => parse(read(dir, file).match(/^---\r?\n([\s\S]*?)\r?\n---/)[1])

// Every file below `dir`, as paths relative to it.
function walk(dir, base = dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name)
        return entry.isDirectory() ? walk(full, base) : [path.relative(base, full)]
    })
}

// The files of this repo a site receives (`.neraignore` is a file, the rest folders).
const starterFiles = () => STARTER_ENTRIES
    .filter((e) => fs.existsSync(path.join(root, e)))
    .flatMap((e) => fs.statSync(path.join(root, e)).isDirectory()
        ? walk(path.join(root, e)).map((f) => path.join(e, f))
        : [e])

// The Markdown pages of this repo (theme/assets/images/CREDITS.md is no page).
const pageFiles = () => starterFiles().filter((f) => f.startsWith(`pages${path.sep}`) && f.endsWith('.md'))

const postFiles = () => fs.readdirSync(path.join(root, 'pages', 'posts')).filter((f) => f.endsWith('.md'))
const builtPosts = () => postFiles().map((f) => `posts/${f.replace(/\.md$/, '.html')}`).sort()

// The JSON-LD graphs of a built page.
const jsonLd = (page) => [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([, json]) => JSON.parse(json))

// Every built page with a BlogPosting node, as paths relative to `pub`.
const blogPostings = (pub) => walk(pub)
    .filter((f) => f.endsWith('.html'))
    .filter((f) => jsonLd(read(pub, f)).some((ld) => ld['@graph'].some((node) => node['@type'] === 'BlogPosting')))
    .sort()

// Build, check and validate: no finding, and no warning from core or a
// plugin anywhere in the build's text output.
function expectCleanBuild(site) {
    const out = nera(['build', '--check'], site)
    expect(out).toContain('No problems found')
    expect(out).not.toMatch(/\d+ error\(s\), \d+ warning\(s\)/)
    expect(out).not.toMatch(/warn|⚠|❌|deprecat|Views folder not found/i)

    const json = JSON.parse(nera(['build', '--check', '--json'], site))
    expect(json).toEqual({ ok: true, results: [] })

    expect(nera(['validate'], site)).toContain('No problems found')
    expect(JSON.parse(nera(['validate', '--json'], site))).toEqual({ ok: true, results: [] })
}

describe('the starter files', () => {
    it('are English only: no German pages, menu, links or translations', () => {
        expect(fs.existsSync(path.join(root, 'pages', 'de'))).toBe(false)
        expect(Object.keys(readYaml(root, 'config/app.yaml').translations)).toEqual(['en'])
        expect(Array.isArray(readYaml(root, 'config/navigation.yaml').elements)).toBe(true)
        const theme = readYaml(root, 'config/theme.yaml')
        for (const link of theme.footer_links) expect(typeof link.href, link.label).toBe('string')
        expect(typeof theme.author.href).toBe('string')
        const { legal } = readYaml(root, 'config/validate.yaml')
        expect(Object.keys(legal.imprint)).toEqual(['en'])
        expect(Object.keys(legal.privacy)).toEqual(['en'])
        for (const file of starterFiles().filter((f) => /\.(?:md|ya?ml|pug)$/.test(f))) {
            expect(read(root, file), file).not.toMatch(/\/de\/|main_de|main_en|^\s*de:/m)
        }
        // A page without `lang` follows `lang` in config/app.yaml, so
        // `nera new --lang` switches every page at once.
        for (const file of pageFiles()) {
            expect(read(root, file), file).not.toMatch(/^lang:/m)
        }
    })

    it('use theme-ansitz and carry every theme and page text under translations.en', () => {
        const app = readYaml(root, 'config/app.yaml')
        expect(app.theme).toBe('ansitz')
        expect(app.lang).toBe('en')
        expect(app.origin).toMatch(/^https:\/\//)
        expect(Object.keys(app.translations.en).sort()).toEqual([
            ...THEME_KEYS, 'language_name', 'Imprint', 'Privacy', 'Pagination', 'Search', 'No results',
        ].sort())
        // The theme's t() keys are its README's list, no more, no less.
        const views = path.join(root, 'node_modules', '@nera-static', 'theme-ansitz', 'views')
        const used = new Set(walk(views).filter((f) => f.endsWith('.pug'))
            .flatMap((f) => [...read(views, f).matchAll(/\bt\('([^']+)'\)/g)].map(([, key]) => key)))
        expect([...used].sort()).toEqual([...THEME_KEYS].sort())
    })

    it('turn every check rule on at error, except a11y-target-blank', () => {
        const { rules } = readYaml(root, 'config/validate.yaml')
        expect(Object.keys(rules).sort()).toEqual([...RULES].sort())
        for (const rule of RULES) expect(rules[rule], rule).toBe(rule === 'a11y-target-blank' ? 'off' : 'error')
    })

    it('ship plugin-search 2.4.0\'s client unedited, their own search page type, and no search index', () => {
        const searchPlugin = path.join(root, 'node_modules', '@nera-static', 'plugin-search')
        expect(read(root, 'theme/assets/js/search.js')).toBe(read(searchPlugin, 'views/search.js'))
        expect(fs.existsSync(path.join(root, 'theme/views/vendor/plugin-search'))).toBe(false)
        expect(read(root, 'theme/views/pages/search.pug')).not.toContain('include /vendor/plugin-search')
        expect(starterFiles().filter((f) => /search-index/.test(f))).toEqual([])
        expect(starterFiles().filter((f) => f.includes('.nera-cache'))).toEqual([])
    })

    it('ship the canonical-links and structured-data views unedited, included by head-extra', () => {
        const plugins = path.join(root, 'node_modules', '@nera-static')
        for (const [plugin, files] of [
            ['plugin-canonical-links', ['index.pug', 'partials/canonical-link.pug', 'partials/alternate-links.pug']],
            ['plugin-structured-data', ['index.pug']],
        ]) {
            for (const file of files) {
                expect(read(root, `theme/views/vendor/${plugin}/${file}`), `${plugin}/${file}`)
                    .toBe(read(path.join(plugins, plugin), `views/${file}`))
            }
        }
        const head = read(root, 'theme/views/partials/head-extra.pug')
        expect(head).toContain('include /vendor/plugin-canonical-links/index')
        expect(head).toContain('include /vendor/plugin-structured-data/index')
    })

    it('name the photographer as the structured-data entity and mark posts by is_post', () => {
        const data = readYaml(root, 'config/structured-data.yaml')
        expect(data.entity).toMatchObject({ type: 'Person', url: '/about.html' })
        // Set explicitly, so `nera new --name` renames the site, not its author.
        expect(data.entity.name).toBe(readYaml(root, 'config/theme.yaml').author.name)
        const social = readYaml(root, 'config/social-media-links.yaml').social_media_links.map((link) => link.href)
        expect(data.entity.same_as).toEqual(social)
        expect(data.articles).toEqual({ key: 'is_post' })
    })

    it('run canonical links, structured data and search after plugin-tags, search last', () => {
        expect(readYaml(root, 'config/plugin-order.yaml')['plugin-order']).toEqual([
            { end: ['plugin-canonical-links', 'plugin-structured-data', 'plugin-search'] },
        ])
    })

    it('give every page a layout, every post a date and is_post, and keep the originals out of public/', () => {
        for (const file of pageFiles()) {
            const front = frontmatter(root, file)
            expect(front.layout, file).toBeTruthy()
            const isPost = file.startsWith(path.join('pages', 'posts'))
            if (isPost) expect(front.date, file).toBeTruthy()
            expect(front.is_post, file).toBe(isPost ? true : undefined)
        }
        for (const slug of [...FIXTURE_POSTS, 'write-a-post']) expect(postFiles(), slug).toContain(`${slug}.md`)
        // plugin-images publishes the variants; the originals keep their EXIF.
        expect(read(root, '.neraignore').trim()).toBe('images')
    })

    it('reference only photographs they ship', () => {
        for (const file of pageFiles()) {
            for (const [, image] of read(root, file).matchAll(/(\/images\/[^\s)"'?`]+)/g)) {
                expect(fs.existsSync(path.join(root, 'theme', 'assets', image)), `${file} → ${image}`).toBe(true)
            }
        }
    })
})

describe('nera new --starter <this repo>', () => {
    const site = sites.site
    const pub = path.join(site, 'public')

    it('scaffolds a site that builds, checks and validates clean', () => {
        expectCleanBuild(site)
    })

    it('renders every page, post and tag page, the feed, the search client and index', () => {
        for (const file of [
            ...PAGES, ...builtPosts(), ...TAGS.map((tag) => `tags/${tag}.html`),
            'feed.xml', 'js/search.js', 'search-index.json',
        ]) {
            expect(fs.existsSync(path.join(pub, file)), file).toBe(true)
        }
        expect(walk(path.join(pub, 'tags')).sort()).toEqual(TAGS.map((tag) => `${tag}.html`))
        const feed = read(pub, 'feed.xml')
        expect(feed).toContain('<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">')
        expect(feed.match(/<entry>/g)).toHaveLength(builtPosts().length)
        for (const post of builtPosts()) {
            expect(feed).toContain(`<link rel="alternate" type="text/html" href="https://example.com/${post}"/>`)
        }
    })

    it('fills the home: hero with location and exposure, wall, strip, featured series, author', () => {
        const home = read(pub, 'index.html')
        expect(home).toMatch(/<section class="home-hero">\s*<div class="home-hero__image">\s*<picture>/)
        expect(home).toContain('<div class="home-hero__aside"><b>Kuhmo, Finland</b><span>600 mm, f/4, 1/1000 s, ISO 800</span></div>')
        expect(home).toContain('<h2 class="post-list__title">Recent posts</h2>')
        expect(home).toMatch(/<section class="home-highlight">\s*<h2>Frames<\/h2>/)
        expect(home).toMatch(new RegExp(
            /<section class="home-series">\s*<div>\s*<p>Series<\/p>\s*<h2>North, without colour<\/h2>/.source
            + /<a class="button" href="\/posts\/kirkjufell-rain\.html">Read more<\/a>/.source,
        ))
        expect(home).toMatch(new RegExp(
            /<section class="home-about"><span class="home-about__mark" aria-hidden="true">IO<\/span>/.source
            + /\s*<div>\s*<p>About the author<\/p>\s*<h2>Ines Okafor<\/h2>/.source,
        ))
        expect(home).toContain('<ul class="nav nav--list">')
        for (const href of ['/index.html', '/tags/frames.html', '/about.html', '/search.html', '/feed.xml']) {
            expect(home, href).toContain(`href="${href}"`)
        }
        expect(home).toContain('<link rel="alternate" type="application/atom+xml" href="/feed.xml" title="Ansitz">')
        expect(home).toContain('<nav class="social-media-links" aria-label="Elsewhere">')
    })

    it('fills a post: picture, location, facts, tags, series and prev/next', () => {
        const post = read(pub, 'posts/bear-blizzard.html')
        expect(post).toMatch(/<div class="post__media">\s*<picture>/)
        expect(post).toContain('alt="A brown bear lying in the snow, its head resting on its paws, snowflakes in its fur"')
        expect(post).toContain('class="post__location">Kuhmo, Finland<')
        const facts = [...post.matchAll(/<dd class="post-facts__value">([^<]*)<\/dd>/g)].map(([, value]) => value)
        expect(facts).toEqual(['61 h', '−19 °C', '2,300', '4'])
        expect(post).toContain('<a class="tag-links__item" href="/tags/bears.html">Bears</a>')
        expect(post).toContain('<nav class="page-pagination" aria-label="Pagination">')
        expect(post).toContain('page-pagination__link--previous" href="/posts/owl-waited-longer.html"')

        const series = read(pub, 'posts/lake-without-wind.html')
        expect(series).toContain('<p class="post__series">Series: North, without colour · Part 2</p>')
        expect(series).toContain('<nav class="post-series" aria-label="Series">')
    })

    it('renders the archive by year, a tag page, the about page and the search page', () => {
        const years = new Set(postFiles().map((f) => String(frontmatter(root, `pages/posts/${f}`).date).slice(0, 4)))
        const archive = read(pub, 'archive.html')
        expect(archive).toContain('<h1 class="page__title">All stories</h1>')
        expect(archive.match(/class="post-archive__year"/g)).toHaveLength(years.size)

        const tag = read(pub, 'tags/bears.html')
        expect(tag).toContain('<h1 class="tag-overview__title">Bears</h1>')
        expect(tag).toContain('<time class="tag-overview__item-date" datetime="2026-11-14">November 14, 2026</time>')

        expect(read(pub, 'about.html')).toContain('<h1 class="page__title">About</h1>')

        const search = read(pub, 'search.html')
        expect(search.match(/<h1[\s>]/g)).toHaveLength(1)
        expect(search).toContain('<input class="search__input" type="search" aria-label="Search" data-search-input data-search-index="/search-index.json" data-results="[data-search__results]" data-search-empty="No results">')
        expect(search.match(/<script src="\/js\/search\.js"><\/script>/g)).toHaveLength(1)

        const hrefs = JSON.parse(read(pub, 'search-index.json')).map((entry) => entry.href)
        for (const slug of FIXTURE_POSTS) expect(hrefs, slug).toContain(`/posts/${slug}.html`)
        expect(hrefs).toContain('/tags/bears.html')
    })

    it('loads JavaScript on the search page only and makes no third-party request', () => {
        for (const file of walk(pub).filter((f) => f.endsWith('.html'))) {
            const page = read(pub, file)
            // JSON-LD is data, not a script the browser runs.
            if (file !== 'search.html') expect(page, file).not.toMatch(/<script(?![^>]*type="application\/ld\+json")/i)
            // The canonical link names the page's own address, not a request.
            expect(page.replace(CANONICAL, ''), file).not.toMatch(/<(?:link|img|source|iframe|video|audio|script)\b[^>]*\s(?:href|src|srcset)="(?:https?:)?\/\//i)
        }
        for (const file of walk(pub).filter((f) => f.endsWith('.css'))) {
            expect(read(pub, file), file).not.toMatch(/url\(\s*['"]?(?:https?:)?\/\/|@import/i)
        }
        expect(read(pub, 'js/search.js')).not.toMatch(/https?:\/\//)
    })

    it('links only to pages and files that exist, and publishes no original photograph', () => {
        for (const file of walk(pub).filter((f) => f.endsWith('.html'))) {
            for (const [, url] of read(pub, file).matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
                expect(fs.existsSync(path.join(pub, url)), `${file} → ${url}`).toBe(true)
            }
        }
        expect(fs.existsSync(path.join(pub, 'images'))).toBe(false)
    })

    it('copies the photo credits next to the pictures and keeps them out of public/', () => {
        const credits = path.join('theme', 'assets', 'images', 'CREDITS.md')
        expect(fs.readFileSync(path.join(site, credits)).equals(fs.readFileSync(path.join(root, credits)))).toBe(true)
        expect(walk(pub).filter((f) => /credits/i.test(f))).toEqual([])
    })

    it('gives every page one JSON-LD graph, and a BlogPosting to the posts only', () => {
        const html = walk(pub).filter((f) => f.endsWith('.html'))
        expect(html.length).toBeGreaterThan(PAGES.length + FIXTURE_POSTS.length)
        for (const file of html) {
            const graphs = jsonLd(read(pub, file))
            expect(graphs, file).toHaveLength(1)
            const [{ '@context': context, '@graph': graph }] = graphs
            expect(context, file).toBe('https://schema.org')
            expect(graph[0], file).toMatchObject({
                '@id': 'https://example.com/#entity', '@type': 'Person', name: 'Ines Okafor',
                url: 'https://example.com/about.html',
            })
            expect(graph[1], file).toMatchObject({ '@type': 'WebSite', name: 'Ansitz', inLanguage: 'en' })
        }
        expect(blogPostings(pub)).toEqual(builtPosts())

        const [{ '@graph': graph }] = jsonLd(read(pub, 'posts/bear-blizzard.html'))
        expect(graph.find((node) => node['@type'] === 'BlogPosting')).toMatchObject({
            '@id': 'https://example.com/posts/bear-blizzard.html#page',
            headline: 'The bear who slept through the blizzard',
            datePublished: '2026-11-14T00:00:00Z',
            dateModified: '2026-11-16T00:00:00Z',
            author: { '@id': 'https://example.com/#entity' },
        })
    })

    it('gives every page an absolute canonical link and lists every indexed page in the sitemap', () => {
        const html = walk(pub).filter((f) => f.endsWith('.html')).sort()
        for (const file of html) {
            const links = read(pub, file).match(CANONICAL)
            expect(links, file).toEqual([`<link href="https://example.com/${file}" rel="canonical">`])
        }
        const sitemap = read(pub, 'sitemap.xml')
        const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, loc]) => loc).sort()
        // Imprint and privacy set `robots: noindex,follow`, so they stay out.
        const noindex = ['imprint.html', 'privacy.html']
        for (const file of noindex) expect(read(pub, file), file).toContain('<meta name="robots" content="noindex,follow">')
        expect(locs).toEqual(html.filter((file) => !noindex.includes(file)).map((file) => `https://example.com/${file}`))
        expect(locs).toContain('https://example.com/tags/bears.html')
        expect(read(pub, 'robots.txt')).toContain('Sitemap: https://example.com/sitemap.xml')
    })

    it('renders "Write your first post" with every key, as the oldest post: not on the home, last in the archive', () => {
        const post = read(pub, 'posts/write-a-post.html')
        expect(post).toContain('<p class="post__series">Series: Start here · Part 1</p>')
        const facts = [...post.matchAll(/<dd class="post-facts__value">([^<]*)<\/dd>/g)].map(([, value]) => value)
        expect(facts).toEqual(['1', '5'])
        expect(post).toMatch(/<div class="post__media">\s*<picture>/)
        expect(post).toContain('class="post__location">Your desk<')
        expect(post).toContain('35 mm, f/8, 1/60 s, ISO 400')
        expect(post).toContain('class="post__updated"')
        expect(post).toContain('<a class="tag-links__item" href="/tags/writing.html">Writing</a>')

        // The oldest post: the hero, the wall, the strip and the featured
        // series stay as in the theme's fixture.
        const dates = postFiles().map((f) => String(frontmatter(root, `pages/posts/${f}`).date)).sort()
        expect(String(frontmatter(root, 'pages/posts/write-a-post.md').date)).toBe(dates[0])
        expect(read(pub, 'index.html')).not.toContain('/posts/write-a-post.html')
        const archive = read(pub, 'archive.html')
        const archived = [...archive.matchAll(/href="\/posts\/([^"]+)\.html"/g)].map(([, slug]) => slug)
        expect(archived.at(-1)).toBe('write-a-post')
        for (const series of ['kirkjufell-rain', 'lake-without-wind']) {
            expect(read(pub, `posts/${series}.html`), series).not.toContain('/posts/write-a-post.html')
        }
    })

    it('copies only the starter folders into the site, byte for byte', () => {
        for (const file of [
            'README.md', 'CHANGELOG.md', 'CREDITS.md', 'LICENSE', 'eslint.config.js',
            'package-lock.json', 'test', 'scripts', '.github', '.husky', 'plans',
        ]) {
            expect(fs.existsSync(path.join(site, file)), file).toBe(false)
        }
        const files = starterFiles()
        expect(files.length).toBeGreaterThan(50)
        for (const file of files) {
            expect(fs.readFileSync(path.join(site, file)).equals(fs.readFileSync(path.join(root, file))), file)
                .toBe(true)
        }
    })

    it('leaves out the scaffold\'s nera:scaffold-default views', () => {
        for (const file of ['theme/views/layouts/layout.pug', 'theme/views/pages/default.pug']) {
            expect(fs.existsSync(path.join(site, file)), file).toBe(false)
        }
    })
})

describe('nera new --starter <this repo> --name "Brot & Zeit" --lang de', () => {
    const site = sites.siteDe

    it('sets name and lang and copies the English texts into a de entry', () => {
        const app = readYaml(site, 'config/app.yaml')
        expect(app.name).toBe('Brot & Zeit')
        expect(app.lang).toBe('de')
        expect(app.theme).toBe('ansitz')
        expect(app.translations.de).toEqual(app.translations.en)
    })

    it('still builds, checks and validates clean, every page in German markup', () => {
        expectCleanBuild(site)
        const pub = path.join(site, 'public')
        const home = read(pub, 'index.html')
        expect(home).toContain('<html lang="de">')
        expect(home).toContain('– Brot &amp; Zeit</title>')
        // No page sets its own `lang`, so the menu and the links stay at the root.
        expect(home).toContain('href="/about.html"')
        expect(home).not.toContain('href="/en/')
        expect(home).toMatch(/<section class="home-series">/)
        expect(read(pub, 'posts/bear-blizzard.html')).toContain('<html lang="de">')
        const search = read(pub, 'search.html')
        expect(search).toContain('data-search-index="/search-index.json"')
        // The no-results text comes from the site's own language entry.
        expect(search).toContain(`data-search-empty="${readYaml(site, 'config/app.yaml').translations.de['No results']}"`)
        // is_post carries no language, so the posts keep their BlogPosting.
        expect(blogPostings(pub)).toEqual(builtPosts())
        expect(fs.existsSync(path.join(pub, 'feed.xml'))).toBe(true)
        expect(fs.existsSync(path.join(pub, 'tags', 'bears.html'))).toBe(true)
    })
})
