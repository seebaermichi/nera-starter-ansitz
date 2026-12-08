// Writes the starter's sample photographs: downscaled copies of the
// originals in the theme's fixture (nera-theme-ansitz/test/site), so the
// package stays small while plugin-images still gets its 2400 px width.
//
//     node scripts/downscale-photos.js [<folder with the originals> [<target folder>]]
//
// The image work is `downscalePhotos` from @nera-static/test-utils/photos:
// re-runnable and deterministic, every run rewrites the JPEGs in
// theme/assets/images/ from the originals and removes stale ones. Every other
// file there, above all CREDITS.md, is kept. Not part of the published package.
import fs from 'node:fs'
import path from 'node:path'
import { downscalePhotos } from '@nera-static/test-utils/photos'

// The long edge the copies get; config/images.yaml asks for at most 2400.
const LONG_EDGE = 2400
const QUALITY = 82

const root = path.resolve(import.meta.dirname, '..')
const source = path.resolve(
    process.argv[2] ||
        path.join(root, '../nera-theme-ansitz/test/site/theme/assets/images'),
)
const target = path.resolve(process.argv[3] || path.join(root, 'theme/assets/images'))

if (!fs.existsSync(source)) {
    console.error(`No originals found at ${source}`)
    process.exit(1)
}

const written = await downscalePhotos({ source, target, longEdge: LONG_EDGE, quality: QUALITY })

let total = 0
for (const { file, width, height, size } of written) {
    total += size
    console.log(`${file}  ${width} × ${height}  ${Math.round(size / 1024)} KB`)
}
console.log(`${written.length} files, ${(total / 1024 / 1024).toFixed(1)} MB in ${path.relative(root, target)}/`)
