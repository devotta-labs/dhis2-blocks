import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const sourceFiles: (directory: string) => string[] = (directory) =>
    readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name)
        if (entry.isDirectory()) {
            return entry.name === '__tests__' ? [] : sourceFiles(path)
        }
        return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
            ? [path]
            : []
    })

test('reads its source files', () => {
    expect(sourceFiles(ROOT).length).toBeGreaterThan(5)
})

test.each([
    ['new Date', /\bnew\s+Date\b/],
    ['Date.parse', /\bDate\.parse\b/],
    ['fetch(', /\bfetch\s*\(/],
])(
    'no source file uses %s: dates come as stored and reads go through the source',
    (_name, pattern) => {
        const offenders = sourceFiles(ROOT)
            .filter((file) => pattern.test(readFileSync(file, 'utf8')))
            .map((file) => relative(ROOT, file))
        expect(offenders).toEqual([])
    }
)
