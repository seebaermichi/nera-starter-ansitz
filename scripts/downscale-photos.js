// Writes the starter's sample photographs: downscaled copies of the
// originals in the theme's fixture (nera-theme-ansitz/test/site), so the
// package stays small while plugin-images still gets its 2400 px width.
//
//     node scripts/downscale-photos.js [<folder with the originals> [<target folder>]]
//
// Re-runnable and deterministic: every run rewrites the JPEGs in
// theme/assets/images/ from the originals and removes stale ones. Every other
// file there, above all CREDITS.md, is kept. Not part of the published package.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

// The long edge the copies get; config/images.yaml asks for at most 2400.
const LONG_EDGE = 2400
const QUALITY = 82

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.resolve(
    process.argv[2] ||
        path.join(root, '../nera-theme-ansitz/test/site/theme/assets/images'),
)
const target = path.resolve(process.argv[3] || path.join(root, 'theme/assets/images'))

if (!fs.existsSync(source)) {
    console.error(`No originals found at ${source}`)
    process.exit(1)
}

const originals = fs.readdirSync(source).filter((file) => file.endsWith('.jpg')).sort()

fs.mkdirSync(target, { recursive: true })
// Only stale JPEGs go; the credits and anything else next to them stay.
for (const file of fs.readdirSync(target)) {
    if (file.endsWith('.jpg') && !originals.includes(file)) fs.rmSync(path.join(target, file))
}

let total = 0
for (const file of originals) {
    // sharp writes no metadata unless asked to, so EXIF, GPS and the ICC
    // profile are dropped; rotate() first bakes any EXIF orientation in.
    const { data, info } = await sharp(path.join(source, file))
        .rotate()
        .resize({
            width: LONG_EDGE,
            height: LONG_EDGE,
            fit: 'inside',
            withoutEnlargement: true,
        })
        .jpeg({ quality: QUALITY, mozjpeg: true })
        .toBuffer({ resolveWithObject: true })
    fs.writeFileSync(path.join(target, file), data)
    total += data.length
    console.log(`${file}  ${info.width} × ${info.height}  ${Math.round(data.length / 1024)} KB`)
}
console.log(`${originals.length} files, ${(total / 1024 / 1024).toFixed(1)} MB in ${path.relative(root, target)}/`)
