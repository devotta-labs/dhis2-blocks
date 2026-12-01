// Installs the registry blocks into this app from the checkout's own registry. Never passes
// --overwrite, so an edit to an installed file survives a re-run.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareLocalRegistry } from '../../../tools/registry/localRegistry.ts'

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..')
const APP = join(import.meta.dirname, '..')

// Their registry dependencies (primitives, theme) follow.
const BLOCKS = [
    'org-unit-switcher',
    'tracked-entity-finder',
    'tracked-entity-header',
    'observation-cards',
    'timeline',
    'dhis2-value-display',
    'dhis2-value-input',
    'event-form',
    'visit-form',
    'visit-viewer',
    'alert-dialog',
    'alert',
    'badge',
    'button',
    'table',
    'skeleton',
]

const run = (args: string[], cwd: string) =>
    execFileSync('pnpm', ['exec', 'shadcn', ...args], {
        cwd,
        stdio: 'inherit',
        env: { ...process.env, CI: 'true' },
    })

const work = mkdtempSync(join(tmpdir(), 'walk-in-blocks-'))
try {
    const output = join(work, 'r')
    run(['build', 'registry.json', '--output', output], REPO_ROOT)
    prepareLocalRegistry(output)
    run(
        [
            'add',
            ...BLOCKS.map((name) => join(output, `${name}.json`)),
            '-y',
            '--cwd',
            APP,
        ],
        REPO_ROOT
    )
} finally {
    rmSync(work, { recursive: true, force: true })
}
