// Scaffold the sites the tests read once per run, before any test file, and
// hand their paths to them (`inject('sites')`). The temporary folder is
// removed afterwards.
//
// The default site is built here once: plugin-images encodes the photographs
// into the site's `.nera-cache` (cold: about a minute and a half), which is
// then copied to test/.nera-cache (git-ignored, cached in CI) and into every
// other site, so each later build in the tests starts warm.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ROOT, nera } from './helpers.js'

const CACHE = path.join(ROOT, 'test', '.nera-cache')

// Each site: its folder name and the extra `nera new` arguments.
const SITES = {
    site: [],
    siteDe: ['--name', 'Brot & Zeit', '--lang', 'de'],
}

let tmp

// Scaffold `name` from this repo with the devDependency CLI, offline: a
// local starter path is read in place and --no-install skips npm. The site
// then resolves the CLI, the theme and the plugins from this repo's
// node_modules (they are this package's dependencies).
function scaffold(name, extra) {
    nera(['new', name, '--starter', ROOT, '--yes', '--no-install', ...extra], tmp)
    const site = path.join(tmp, name)
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(site, 'node_modules'), 'dir')
    if (fs.existsSync(CACHE)) fs.cpSync(CACHE, path.join(site, '.nera-cache'), { recursive: true })
    return site
}

export function setup(project) {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nera-starter-ansitz-'))
    const sites = Object.fromEntries(Object.entries(SITES).map(([name, extra]) => [name, scaffold(name, extra)]))

    nera(['build'], sites.site)
    const cache = path.join(sites.site, '.nera-cache')
    fs.rmSync(CACHE, { recursive: true, force: true })
    fs.cpSync(cache, CACHE, { recursive: true })
    for (const site of Object.values(sites).filter((site) => site !== sites.site)) {
        fs.rmSync(path.join(site, '.nera-cache'), { recursive: true, force: true })
        fs.cpSync(cache, path.join(site, '.nera-cache'), { recursive: true })
    }

    project.provide('sites', sites)
}

export function teardown() {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true })
}
