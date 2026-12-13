// Converts a supplied image to WebP for the site, without any colour change.
// Usage: node scripts/convertImage.mjs input.jpg public/images/chapter03MilkyWay.webp [maxSize] [quality]
import sharp from 'sharp'

const [input, output, maxSize = '4096', quality = '84'] = process.argv.slice(2)
if (!input || !output) {
  console.error('Usage: node scripts/convertImage.mjs input output.webp [maxSize] [quality]')
  process.exit(1)
}
if (/[\u2010-\u2015\u2212-]/.test(output.split('/').pop())) {
  console.error('Output file name must not contain a dash (Hard rule 1).')
  process.exit(1)
}
const size = Number(maxSize)
const info = await sharp(input, { limitInputPixels: false })
  .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
  .keepIccProfile()
  .webp({ quality: Number(quality), effort: 6 })
  .toFile(output)
console.log(`${output}: ${info.width} x ${info.height}, ${(info.size / 1024 / 1024).toFixed(2)} MB`)
