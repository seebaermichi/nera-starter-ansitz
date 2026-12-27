import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, inject, it } from 'vitest'
import {
    $, expectCleanBuild, frontmatter, jsonLd, listFiles, loadYaml, pages, parseYaml, readPublic, STRICT_VALIDATE,
} from '@nera-static/test-utils'

const ROOT = path.resolve(import.meta.dirname, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'))

// Scaffolded (and the default site built once) by test/global-setup.js.
const { site, siteDe } = inject('sites')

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

// The pages with an external link in their content.
const LINK_PAGES = ['about.html']

// Every rule of `nera check`, the opt-in ones included.
const RULES = Object.keys(parseYaml(STRICT_VALIDATE).rules)

// The canonical link plugin-canonical-links writes into every page.
const CANONICAL = /<link href="https:\/\/example\.com\/[^"]*" rel="canonical">/g

// An element that loads a file from another host.
const THIRD_PARTY = /<(?:link|img|source|iframe|video|audio|script)\b[^>]*\s(?:href|src|srcset)="(?:https?:)?\/\//i

// Every string theme-ansitz renders through t() (its README, "Translations").
const THEME_KEYS = [
    'About the author', 'All posts', 'Language', 'Legal', 'Main navigation', 'Part',
    'Published', 'Read more', 'Recent posts', 'Series', 'Skip to content', 'Updated', 'posts',
]

// The one German text of the starter, in config/link-attributes.yaml.
const HINT_DE = '  de: "(öffnet in neuem Tab)"\n'

const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf-8')
const publicDir = (dir) => path.join(dir, 'public')

// Every file of the starter folders, as paths relative to the repo root.
const starterFiles = () => STARTER_ENTRIES
    .filter((entry) => fs.existsSync(path.join(ROOT, entry)))
    .flatMap((entry) => (fs.statSync(path.join(ROOT, entry)).isDirectory()
        ? listFiles(path.join(ROOT, entry)).map((file) => `${entry}/${file}`)
        : [entry]))

// The Markdown pages of this repo (theme/assets/images/CREDITS.md is no page).
const pageFiles = () => starterFiles().filter((file) => file.startsWith('pages/') && file.endsWith('.md'))

const postFiles = () => listFiles(path.join(ROOT, 'pages', 'posts'), ['.md'])
const builtPosts = () => postFiles().map((file) => `posts/${file.replace(/\.md$/, '.html')}`).sort()

// A post's date as `YYYY-MM-DD` (core's frontmatter options read it as a Date).
const postDate = (file) => new Date(frontmatter(path.join(ROOT, 'pages', 'posts', file)).date)
    .toISOString().slice(0, 10)

// Every built page with a BlogPosting node, as paths relative to public/.
const blogPostings = (dir) => pages(publicDir(dir))
    .filter(({ html }) => jsonLd(html).some((ld) => ld['@graph'].some((node) => node['@type'] === 'BlogPosting')))
    .map(({ file }) => file)

// Every external link in page content ends with `hint`, once, and the
// footer's social media links, which the plugin does not see, have none.
function expectNewTabHint(dir, hint) {
    const hinted = new Set()
    for (const { file, html } of pages(publicDir(dir))) {
        const dom = $(html)
        dom('a[href^="http"]').each((_, el) => {
            const link = dom(el)
            const label = `${file} → ${link.attr('href')}`
            const hints = link.children('.nera-new-tab-hint')
            expect(link.attr('target'), label).toBe('_blank')
            if (link.is('.social-media-links__link')) {
                expect(hints, label).toHaveLength(0)
                return
            }
            expect(hints, label).toHaveLength(1)
            expect(link.text().endsWith(` ${hint}`), label).toBe(true)
            expect(link.text().split(hint), label).toHaveLength(2)
            hinted.add(file)
        })
        // No hint outside those links.
        expect(dom('.nera-new-tab-hint'), file).toHaveLength(dom('a[href^="http"] > .nera-new-tab-hint').length)
    }
    expect([...hinted].sort()).toEqual(LINK_PAGES)
}

describe('the starter files', () => {
    it('are English only: no German pages, menu, links or translations', () => {
        expect(fs.existsSync(path.join(ROOT, 'pages', 'de'))).toBe(false)
        expect(Object.keys(loadYaml(path.join(ROOT, 'config/app.yaml')).translations)).toEqual(['en'])
        expect(Array.isArray(loadYaml(path.join(ROOT, 'config/navigation.yaml')).elements)).toBe(true)
        const theme = loadYaml(path.join(ROOT, 'config/theme.yaml'))
        for (const link of theme.footer_links) expect(typeof link.href, link.label).toBe('string')
        expect(typeof theme.author.href).toBe('string')
        const { legal } = loadYaml(path.join(ROOT, 'config/validate.yaml'))
        expect(Object.keys(legal.imprint)).toEqual(['en'])
        expect(Object.keys(legal.privacy)).toEqual(['en'])
        // The hint ships in German too, for a site made with --lang de.
        for (const file of starterFiles().filter((f) => /\.(?:md|ya?ml|pug)$/.test(f))) {
            expect(read(ROOT, file).replace(HINT_DE, ''), file).not.toMatch(/\/de\/|main_de|main_en|^\s*de:/m)
        }
        // A page without `lang` follows `lang` in config/app.yaml, so
        // `nera new --lang` switches every page at once.
        for (const file of pageFiles()) {
            expect(read(ROOT, file), file).not.toMatch(/^lang:/m)
        }
    })

    it('use theme-ansitz and carry every theme and page text under translations.en', () => {
        const app = loadYaml(path.join(ROOT, 'config/app.yaml'))
        expect(app.theme).toBe('ansitz')
        expect(app.lang).toBe('en')
        expect(app.origin).toMatch(/^https:\/\//)
        expect(Object.keys(app.translations.en).sort()).toEqual([
            ...THEME_KEYS, 'language_name', 'Imprint', 'Privacy', 'Pagination', 'Search', 'No results',
        ].sort())
        // The theme's t() keys are its README's list, no more, no less.
        const views = path.join(ROOT, 'node_modules', '@nera-static', 'theme-ansitz', 'views')
        const used = new Set(listFiles(views, ['.pug'])
            .flatMap((f) => [...read(views, f).matchAll(/\bt\('([^']+)'\)/g)].map(([, key]) => key)))
        expect([...used].sort()).toEqual([...THEME_KEYS].sort())
    })

    it('turn every check rule on at error, except a11y-target-blank', () => {
        const { rules } = loadYaml(path.join(ROOT, 'config/validate.yaml'))
        expect(RULES).toContain('a11y-target-blank')
        expect(Object.keys(rules).sort()).toEqual([...RULES].sort())
        for (const rule of RULES) expect(rules[rule], rule).toBe(rule === 'a11y-target-blank' ? 'off' : 'error')
    })

    it('ship every plugin\'s published views unedited, as the installed version publishes them', () => {
        const vendor = path.join(ROOT, 'theme', 'views', 'vendor')
        const plugins = fs.readdirSync(vendor).sort()
        // Every plugin dependency that publishes views, except plugin-search:
        // the starter's own page type writes its input (see below).
        expect(plugins).toEqual(Object.keys(pkg.dependencies)
            .filter((name) => name.startsWith('@nera-static/plugin-') && name !== '@nera-static/plugin-search')
            .map((name) => name.replace('@nera-static/', ''))
            .filter((name) => fs.existsSync(path.join(ROOT, 'node_modules', '@nera-static', name, 'views'))))
        for (const plugin of plugins) {
            const views = path.join(ROOT, 'node_modules', '@nera-static', plugin, 'views')
            expect(listFiles(path.join(vendor, plugin)), plugin).toEqual(listFiles(views))
            for (const file of listFiles(views)) {
                expect(read(vendor, `${plugin}/${file}`), `${plugin}/${file}`).toBe(read(views, file))
            }
        }
    })

    it('load plugin-search\'s client from /_nera/ in scripts-extra, with their own search page type and no index', () => {
        // plugin-search >= 3.0.0 copies its client to public/_nera/search.js on every build.
        expect(starterFiles().filter((file) => file.endsWith('.js'))).toEqual([])
        expect(read(ROOT, 'theme/views/partials/scripts-extra.pug'))
            .toMatch(/^if meta\.layout === 'pages\/search\.pug'\n {4}script\(src='\/_nera\/search\.js'\)\n$/m)
        // No starter file points at the old place of the copy.
        for (const file of starterFiles().filter((f) => /\.(?:md|ya?ml|pug)$/.test(f))) {
            expect(read(ROOT, file), file).not.toMatch(/(?<!_nera)\/js\/search\.js/)
        }
        expect(read(ROOT, 'theme/views/pages/search.pug')).not.toContain('include /vendor/plugin-search')
        expect(starterFiles().filter((f) => /search-index|\.nera-cache/.test(f))).toEqual([])
    })

    it('include the canonical links and the structured data from head-extra', () => {
        const head = read(ROOT, 'theme/views/partials/head-extra.pug')
        expect(head).toContain('include /vendor/plugin-canonical-links/index')
        expect(head).toContain('include /vendor/plugin-structured-data/index')
    })

    it('name the photographer as the structured-data entity and mark posts by is_post', () => {
        const data = loadYaml(path.join(ROOT, 'config/structured-data.yaml'))
        expect(data.entity).toMatchObject({ type: 'Person', url: '/about.html' })
        // Set explicitly, so `nera new --name` renames the site, not its author.
        expect(data.entity.name).toBe(loadYaml(path.join(ROOT, 'config/theme.yaml')).author.name)
        const social = loadYaml(path.join(ROOT, 'config/social-media-links.yaml')).social_media_links.map((link) => link.href)
        expect(data.entity.same_as).toEqual(social)
        expect(data.articles).toEqual({ key: 'is_post' })
    })

    it('run canonical links, structured data and search after plugin-tags, search last', () => {
        expect(loadYaml(path.join(ROOT, 'config/plugin-order.yaml'))['plugin-order']).toEqual([
            { end: ['plugin-canonical-links', 'plugin-structured-data', 'plugin-search'] },
        ])
    })

    it('give every page a layout, every post a date and is_post, and keep the originals out of public/', () => {
        for (const file of pageFiles()) {
            const front = frontmatter(path.join(ROOT, file))
            expect(front.layout, file).toBeTruthy()
            const isPost = file.startsWith('pages/posts/')
            if (isPost) expect(front.date, file).toBeTruthy()
            expect(front.is_post, file).toBe(isPost ? true : undefined)
        }
        for (const slug of [...FIXTURE_POSTS, 'write-a-post']) expect(postFiles(), slug).toContain(`${slug}.md`)
        // plugin-images publishes the variants; the originals keep their EXIF.
        expect(read(ROOT, '.neraignore').trim()).toBe('images')
    })

    it('reference only photographs they ship', () => {
        for (const file of pageFiles()) {
            for (const [, image] of read(ROOT, file).matchAll(/(\/images\/[^\s)"'?`]+)/g)) {
                expect(fs.existsSync(path.join(ROOT, 'theme', 'assets', image)), `${file} → ${image}`).toBe(true)
            }
        }
    })
})

describe('nera new --starter <this repo>', () => {
    const pub = publicDir(site)

    it('scaffolds a site that builds, checks and validates clean', async () => {
        await expectCleanBuild(site)
    })

    it('renders every page, post and tag page, the feed, the search client and index', () => {
        for (const file of [
            ...PAGES, ...builtPosts(), ...TAGS.map((tag) => `tags/${tag}.html`),
            'feed.xml', '_nera/search.js', 'search-index.json',
        ]) {
            expect(fs.existsSync(path.join(pub, file)), file).toBe(true)
        }
        // Scripts come from the plugins' getAssets alone: the starter ships no copy.
        expect(listFiles(pub, ['.js']).filter((file) => !file.startsWith('_nera/'))).toEqual([])
        expect(listFiles(path.join(pub, 'tags'))).toEqual(TAGS.map((tag) => `${tag}.html`))
        const feed = readPublic(site, 'feed.xml')
        expect(feed).toContain('<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">')
        expect(feed.match(/<entry>/g)).toHaveLength(builtPosts().length)
        for (const post of builtPosts()) {
            expect(feed).toContain(`<link rel="alternate" type="text/html" href="https://example.com/${post}"/>`)
        }
    })

    it('fills the home: hero with location and exposure, wall, strip, featured series, author', () => {
        const home = readPublic(site, 'index.html')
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
        const post = readPublic(site, 'posts/bear-blizzard.html')
        expect(post).toMatch(/<div class="post__media">\s*<picture>/)
        expect(post).toContain('alt="A brown bear lying in the snow, its head resting on its paws, snowflakes in its fur"')
        expect(post).toContain('class="post__location">Kuhmo, Finland<')
        const facts = [...post.matchAll(/<dd class="post-facts__value">([^<]*)<\/dd>/g)].map(([, value]) => value)
        expect(facts).toEqual(['61 h', '−19 °C', '2,300', '4'])
        expect(post).toContain('<a class="tag-links__item" href="/tags/bears.html">Bears</a>')
        expect(post).toContain('<nav class="page-pagination" aria-label="Pagination">')
        expect(post).toContain('page-pagination__link--previous" href="/posts/owl-waited-longer.html"')

        const series = readPublic(site, 'posts/lake-without-wind.html')
        expect(series).toContain('<p class="post__series">Series: North, without colour · Part 2</p>')
        expect(series).toContain('<nav class="post-series" aria-label="Series">')
    })

    it('renders the archive by year, a tag page, the about page and the search page', () => {
        const years = new Set(postFiles().map((file) => postDate(file).slice(0, 4)))
        const archive = readPublic(site, 'archive.html')
        expect(archive).toContain('<h1 class="page__title">All stories</h1>')
        expect(archive.match(/class="post-archive__year"/g)).toHaveLength(years.size)

        const tag = readPublic(site, 'tags/bears.html')
        expect(tag).toContain('<h1 class="tag-overview__title">Bears</h1>')
        expect(tag).toContain('<time class="tag-overview__item-date" datetime="2026-11-14">November 14, 2026</time>')

        expect(readPublic(site, 'about.html')).toContain('<h1 class="page__title">About</h1>')

        const search = readPublic(site, 'search.html')
        expect(search.match(/<h1[\s>]/g)).toHaveLength(1)
        expect(search).toContain('<input class="search__input" type="search" aria-label="Search" data-search-input data-search-index="/search-index.json" data-results="[data-search__results]" data-search-empty="No results">')
        expect(search.match(/<script src="\/_nera\/search\.js"><\/script>/g)).toHaveLength(1)
        // At the end of <body>, after <main>.
        expect(search.indexOf('</main>')).toBeLessThan(search.indexOf('<script src="/_nera/search.js">'))

        const hrefs = JSON.parse(readPublic(site, 'search-index.json')).map((entry) => entry.href)
        for (const slug of FIXTURE_POSTS) expect(hrefs, slug).toContain(`/posts/${slug}.html`)
        expect(hrefs).toContain('/tags/bears.html')
    })

    it('loads JavaScript on the search page only and makes no third-party request', () => {
        for (const { file, html } of pages(pub)) {
            // JSON-LD is data, not a script the browser runs.
            if (file !== 'search.html') expect(html, file).not.toMatch(/<script(?![^>]*type="application\/ld\+json")/i)
            // The canonical link names the page's own address, not a request.
            expect(html.replace(CANONICAL, ''), file).not.toMatch(THIRD_PARTY)
        }
        for (const file of listFiles(pub, ['.css'])) {
            expect(readPublic(site, file), file).not.toMatch(/url\(\s*['"]?(?:https?:)?\/\/|@import/i)
        }
        expect(readPublic(site, '_nera/search.js')).not.toMatch(/https?:\/\//)
    })

    it('says in words that a content link opens in a new tab', () => {
        expectNewTabHint(site, '(opens in new tab)')
    })

    it('links only to pages and files that exist, and publishes no original photograph', () => {
        for (const { file, html } of pages(pub)) {
            for (const [, url] of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
                expect(fs.existsSync(path.join(pub, url)), `${file} → ${url}`).toBe(true)
            }
        }
        expect(fs.existsSync(path.join(pub, 'images'))).toBe(false)
    })

    it('copies the photo credits next to the pictures and keeps them out of public/', () => {
        const credits = path.join('theme', 'assets', 'images', 'CREDITS.md')
        expect(fs.readFileSync(path.join(site, credits)).equals(fs.readFileSync(path.join(ROOT, credits)))).toBe(true)
        expect(listFiles(pub).filter((file) => /credits/i.test(file))).toEqual([])
    })

    it('gives every page one JSON-LD graph, and a BlogPosting to the posts only', () => {
        const built = pages(pub)
        expect(built.length).toBeGreaterThan(PAGES.length + FIXTURE_POSTS.length)
        for (const { file, html } of built) {
            const graphs = jsonLd(html)
            expect(graphs, file).toHaveLength(1)
            const [{ '@context': context, '@graph': graph }] = graphs
            expect(context, file).toBe('https://schema.org')
            expect(graph[0], file).toMatchObject({
                '@id': 'https://example.com/#entity', '@type': 'Person', name: 'Ines Okafor',
                url: 'https://example.com/about.html',
            })
            expect(graph[1], file).toMatchObject({ '@type': 'WebSite', name: 'Ansitz', inLanguage: 'en' })
        }
        expect(blogPostings(site)).toEqual(builtPosts())

        const [{ '@graph': graph }] = jsonLd(readPublic(site, 'posts/bear-blizzard.html'))
        expect(graph.find((node) => node['@type'] === 'BlogPosting')).toMatchObject({
            '@id': 'https://example.com/posts/bear-blizzard.html#page',
            headline: 'The bear who slept through the blizzard',
            datePublished: '2026-11-14T00:00:00Z',
            dateModified: '2026-11-16T00:00:00Z',
            author: { '@id': 'https://example.com/#entity' },
        })
    })

    it('gives every page an absolute canonical link and lists every indexed page in the sitemap', () => {
        const html = listFiles(pub, ['.html'])
        for (const file of html) {
            const links = readPublic(site, file).match(CANONICAL)
            expect(links, file).toEqual([`<link href="https://example.com/${file}" rel="canonical">`])
        }
        const sitemap = readPublic(site, 'sitemap.xml')
        const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, loc]) => loc).sort()
        // Imprint and privacy set `robots: noindex,follow`, so they stay out.
        const noindex = ['imprint.html', 'privacy.html']
        for (const file of noindex) {
            expect(readPublic(site, file), file).toContain('<meta name="robots" content="noindex,follow">')
        }
        expect(locs).toEqual(html.filter((file) => !noindex.includes(file)).map((file) => `https://example.com/${file}`))
        expect(locs).toContain('https://example.com/tags/bears.html')
        expect(readPublic(site, 'robots.txt')).toContain('Sitemap: https://example.com/sitemap.xml')
    })

    it('renders "Write your first post" with every key, as the oldest post: not on the home, last in the archive', () => {
        const post = readPublic(site, 'posts/write-a-post.html')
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
        const dates = postFiles().map(postDate).sort()
        expect(postDate('write-a-post.md')).toBe(dates[0])
        expect(readPublic(site, 'index.html')).not.toContain('/posts/write-a-post.html')
        const archive = readPublic(site, 'archive.html')
        const archived = [...archive.matchAll(/href="\/posts\/([^"]+)\.html"/g)].map(([, slug]) => slug)
        expect(archived.at(-1)).toBe('write-a-post')
        for (const series of ['kirkjufell-rain', 'lake-without-wind']) {
            expect(readPublic(site, `posts/${series}.html`), series).not.toContain('/posts/write-a-post.html')
        }
    })

    it('copies only the starter folders into the site, byte for byte', () => {
        for (const file of [
            'README.md', 'CHANGELOG.md', 'CREDITS.md', 'LICENSE', 'eslint.config.js', 'vitest.config.js',
            'package-lock.json', 'test', 'scripts', '.github', '.husky', '.editorconfig', 'plans',
        ]) {
            expect(fs.existsSync(path.join(site, file)), file).toBe(false)
        }
        const files = starterFiles()
        expect(files.length).toBeGreaterThan(50)
        for (const file of files) {
            expect(fs.readFileSync(path.join(site, file)).equals(fs.readFileSync(path.join(ROOT, file))), file)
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
    it('sets name and lang and copies the English texts into a de entry', () => {
        const app = loadYaml(path.join(siteDe, 'config/app.yaml'))
        expect(app.name).toBe('Brot & Zeit')
        expect(app.lang).toBe('de')
        expect(app.theme).toBe('ansitz')
        expect(app.translations.de).toEqual(app.translations.en)
    })

    it('still builds, checks and validates clean, every page in German markup', async () => {
        await expectCleanBuild(siteDe)
        const pub = publicDir(siteDe)
        const home = readPublic(siteDe, 'index.html')
        expect(home).toContain('<html lang="de">')
        expect(home).toContain('– Brot &amp; Zeit</title>')
        // No page sets its own `lang`, so the menu and the links stay at the root.
        expect(home).toContain('href="/about.html"')
        expect(home).not.toContain('href="/en/')
        expect(home).toMatch(/<section class="home-series">/)
        expect(readPublic(siteDe, 'posts/bear-blizzard.html')).toContain('<html lang="de">')
        const search = readPublic(siteDe, 'search.html')
        expect(search).toContain('data-search-index="/search-index.json"')
        // The no-results text comes from the site's own language entry.
        expect(search).toContain(`data-search-empty="${loadYaml(path.join(siteDe, 'config/app.yaml')).translations.de['No results']}"`)
        expectNewTabHint(siteDe, '(öffnet in neuem Tab)')
        // is_post carries no language, so the posts keep their BlogPosting.
        expect(blogPostings(siteDe)).toEqual(builtPosts())
        expect(fs.existsSync(path.join(pub, 'feed.xml'))).toBe(true)
        expect(fs.existsSync(path.join(pub, 'tags', 'bears.html'))).toBe(true)
    })
})
