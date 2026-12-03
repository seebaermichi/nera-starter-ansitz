// Shared by test/global-setup.js and the test files.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const CLI = path.join(ROOT, 'node_modules', '@nera-static', 'nera', 'bin', 'nera.js')

// Run the devDependency `nera` CLI in `cwd`; throws on a non-zero exit.
export const nera = (args, cwd) =>
    execFileSync(process.execPath, [CLI, ...args], {
        cwd,
        encoding: 'utf-8',
        stdio: 'pipe',
    })
