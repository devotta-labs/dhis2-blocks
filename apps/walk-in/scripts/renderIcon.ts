// Renders icon/icon.svg into the PNGs the DHIS2 app platform serves from public/: the app icon, the favicons and the
// install icons. Uses the checkout's Playwright Chromium, so no image tool is needed.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const APP = join(import.meta.dirname, '..')
const require = createRequire(join(APP, '..', '..', 'package.json'))
const { chromium } = require('@playwright/test')

const SIZES: Record<string, number> = {
    'dhis2-app-icon.png': 48,
    'favicon-16x16.png': 16,
    'favicon-32x32.png': 32,
    'favicon-48x48.png': 48,
    'apple-touch-icon.png': 180,
    'android-chrome-192x192.png': 192,
    'android-chrome-384x384.png': 384,
    'mstile-150x150.png': 150,
    'icon-1024.png': 1024,
}

const svg = readFileSync(join(APP, 'icon', 'icon.svg'), 'utf8')
const browser = await chromium.launch()
const page = await browser.newPage()
const pngs = new Map<number, Buffer>()
for (const [name, size] of Object.entries(SIZES)) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(
        `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`
    )
    const png: Buffer = await page.screenshot({ omitBackground: true })
    pngs.set(size, png)
    const out =
        name === 'icon-1024.png'
            ? join(APP, 'icon', name)
            : join(APP, 'public', name)
    writeFileSync(out, png)
}
await browser.close()

// A favicon.ico holding the 16, 32 and 48 pixel PNGs, as browsers read PNG entries in an ICO.
const entries = [16, 32, 48].map((size) => ({ size, png: pngs.get(size)! }))
const header = Buffer.alloc(6 + 16 * entries.length)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(entries.length, 4)
let offset = header.length
entries.forEach(({ size, png }, index) => {
    const at = 6 + 16 * index
    header.writeUInt8(size, at)
    header.writeUInt8(size, at + 1)
    header.writeUInt8(0, at + 2)
    header.writeUInt8(0, at + 3)
    header.writeUInt16LE(1, at + 4)
    header.writeUInt16LE(32, at + 6)
    header.writeUInt32LE(png.length, at + 8)
    header.writeUInt32LE(offset, at + 12)
    offset += png.length
})
writeFileSync(
    join(APP, 'public', 'favicon.ico'),
    Buffer.concat([header, ...entries.map(({ png }) => png)])
)
copyFileSync(
    join(APP, 'icon', 'mark.svg'),
    join(APP, 'public', 'safari-pinned-tab.svg')
)
