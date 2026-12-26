// Hard rule 1 check: no dash characters in visible text or in asset, file or folder names.
// Package names and code syntax are exempt, so this checks names, the story config,
// JSX text, visible attributes, and index.html. It also lists open placeholders.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const problems = []
const DASHES = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212\uFE58\uFE63\uFF0D]/ // never valid, even in code
const HYPHEN = /-/

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue
    const p = join(dir, name)
    out.push(p)
    if (statSync(p).isDirectory()) walk(p, out)
  }
  return out
}

// 1. File and folder names the owner handles.
const scanned = ['src', 'public', 'scripts', 'dist'].map((d) => join(root, d)).filter(existsSync)
const files = scanned.flatMap((d) => walk(d))
for (const p of files) {
  const rel = relative(root, p)
  const base = rel.split('/').pop()
  if (HYPHEN.test(base) || DASHES.test(base)) problems.push(`name: ${rel}`)
}

// 2. Typographic dashes and minus signs anywhere in source or public text files.
for (const p of files) {
  if (statSync(p).isDirectory() || !/\.(tsx?|css|json|md|html|mjs|txt|vtt)$/.test(p)) continue
  readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
    if (DASHES.test(line)) problems.push(`dash character: ${relative(root, p)}:${i + 1}`)
  })
}

// 3. Every string in the story config and the museum's words.
for (const name of ['src/config/journey.ts', 'src/config/museum.ts']) {
  readFileSync(join(root, name), 'utf8').split('\n').forEach((line, i) => {
    if (/^(\/\/|\*|\/\*|import )/.test(line.trim())) return
    for (const m of line.matchAll(/'([^'\\]*(?:\\.[^'\\]*)*)'|`([^`]*)`/g)) {
      if (HYPHEN.test(m[1] ?? m[2])) problems.push(`visible string: ${name}:${i + 1} "${m[1] ?? m[2]}"`)
    }
  })
}

// 4. JSX text and visible attributes in components.
for (const p of files.filter((f) => f.endsWith('.tsx'))) {
  const src = readFileSync(p, 'utf8')
  const rel = relative(root, p)
  for (const m of src.matchAll(/>([^<>{}]+)</g)) {
    const t = m[1].trim()
    const arrowOrCompare = src[m.index - 1] === '=' || /^[\w.]+\(|[<>]=?\s*\d/.test(t) || /\)\s*$/.test(t)
    if (t && !arrowOrCompare && HYPHEN.test(t)) problems.push(`jsx text: ${rel} "${t}"`)
  }
  for (const m of src.matchAll(/\b(alt|title|aria-label|placeholder|label)=["']([^"']*)["']/g)) {
    if (HYPHEN.test(m[2])) problems.push(`visible attribute: ${rel} ${m[1]}="${m[2]}"`)
  }
}

// 5. index.html title and meta content.
const html = readFileSync(join(root, 'index.html'), 'utf8')
for (const m of html.matchAll(/<title>([^<]*)<\/title>|content="([^"]*)"/g)) {
  const t = m[1] ?? m[2]
  if (HYPHEN.test(t) && !t.includes('width=device')) problems.push(`index.html: "${t}"`)
}

// Placeholder report (information only).
const placeholders = (['journey', 'museum'].map((n) => readFileSync(join(root, `src/config/${n}.ts`), 'utf8')).join('').match(/placeholder: true|placeholderFields: draft/g) || []).length

if (problems.length) {
  console.error(`Dash check FAILED, ${problems.length} problem(s):`)
  for (const p of problems) console.error('  ' + p)
  process.exit(1)
}
console.log(`Dash check passed: ${files.length} names and all visible strings are dash free.`)
console.log(`Open placeholders in the story and the museum: ${placeholders} (none may ship).`)
