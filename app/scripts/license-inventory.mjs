#!/usr/bin/env node
/**
 * Transitive dependency license inventory for PalDawn.
 * Node built-ins only. Deterministic output (sorted, no timestamps).
 *
 * Policy (docs/PLAN.md — provenance-before-adoption):
 *   deny  : GPL, AGPL, CC BY-NC(-SA/ND), UNLICENSED, missing/unknown license
 *   review: LGPL, MPL, EPL, CDDL, anything not on the allowlist
 *   allow : permissive set, complete OR alternatives, reviewed build-only tools below
 * Exit code 1 if any denied entry exists; 0 otherwise.
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyLicenseExpression as classifyExpression } from './license-policy.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const NM = join(ROOT, 'node_modules')
const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8')).packages

// Exact npm artifacts checked against the upstream v1.33.0 LICENSE. See CREDITS.md.
const CSS_TOOLS = new Map([
  ['lightningcss', 'sha512-WkUDrojuJs0xkgGf2udWxa3yGBRxPtxUkB79i6aCZLRgc7PM8fZe9TosfPDcvEpQZbuFASnHYmRLBLUbmLOIIA=='],
  ['lightningcss-darwin-arm64', 'sha512-Sciaz8eenNTKn9b3t7+xr0ipTp9YxKQY4npwQ3mrRuL0BAVHBLyZxofhaKBAVtzmtRZ/zTyo0/to4B1uWG/Djg=='],
  ['lightningcss-linux-x64-gnu', 'sha512-ar+Ju7LmcN0Jo4FpL4hpFybwNG9/3A/Br5KW2n2jyODg3MEZXaDYADdemoNS+BDNfMgKvylJLj4S5tyRActuAg=='],
  ['lightningcss-linux-x64-musl', 'sha512-RYiYbkokw0trfKqqzfF55lginwEPrD3OJDfTuJzFs1MK6iFnDenaz1fqLLtX4ITG3OktJQXOeTaw1awrBAlZPw=='],
])
const CSS_NOTE = 'Reviewed for Vite build-only use. MPL-2.0 remains in force. See CREDITS.md for artifact and distribution checks.'

function reviewedCssTool(pkg, dir) {
  const locked = lock[`node_modules/${pkg.name}`]
  if (!CSS_TOOLS.has(pkg.name) || dir !== join(NM, pkg.name) || pkg.version !== '1.33.0' ||
      locked?.dev !== true || locked.version !== pkg.version || locked.license !== 'MPL-2.0' ||
      locked.integrity !== CSS_TOOLS.get(pkg.name)) return false
  const file = join(dir, 'LICENSE')
  return existsSync(file) && createHash('sha256').update(readFileSync(file)).digest('hex') ===
    '5eba353fe5076ac3432177f8ab1cf75e3afcd0584251e37c3bfead5f447d040e'
}

/**
 * Explicit fail-closed resolutions. A package lands here ONLY when its
 * published artifact carries a verifiable license despite missing/broken
 * package.json metadata. Each entry records the evidence; unknowns still deny.
 */
const RESOLUTIONS = new Map([
  ['webgl-constants@1.1.1', {
    license: 'MIT',
    evidence: 'Published npm tarball ships a verbatim MIT LICENSE file (Copyright (c) 2019 Tim van Scherpenzeel); sha256 0969fa65680b694452c2c65981df14af5c192da24f2b1f87bdd51d8ed24efcfa. Only the package.json license field is absent. Transitive via @react-three/drei -> detect-gpu.',
  }],
])

function licenseOf(pkg) {
  if (typeof pkg.license === 'string') return pkg.license
  if (pkg.license && typeof pkg.license.type === 'string') return pkg.license.type
  if (Array.isArray(pkg.licenses) && pkg.licenses.length > 0) {
    return pkg.licenses.map((l) => (typeof l === 'string' ? l : l.type)).join(' OR ')
  }
  return ''
}

const seen = new Map()
function walk(dir) {
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    if (entry.name.startsWith('.')) continue
    const full = join(dir, entry.name)
    if (entry.name.startsWith('@')) {
      walk(full)
      continue
    }
    const pj = join(full, 'package.json')
    if (existsSync(pj)) {
      try {
        const pkg = JSON.parse(readFileSync(pj, 'utf8'))
        if (pkg.name && pkg.version) {
          const key = `${pkg.name}@${pkg.version}`
          if (!seen.has(key) || seen.get(key).note === CSS_NOTE) {
            const license = licenseOf(pkg)
            const resolution = RESOLUTIONS.get(key)
            if (!license && resolution) {
              seen.set(key, { name: pkg.name, version: pkg.version, license: `${resolution.license} (resolved)`, verdict: classifyExpression(resolution.license), note: resolution.evidence })
            } else if (license === 'MPL-2.0' && reviewedCssTool(pkg, full)) {
              seen.set(key, { name: pkg.name, version: pkg.version, license, verdict: 'allow', note: CSS_NOTE })
            } else {
              seen.set(key, { name: pkg.name, version: pkg.version, license: license || '(none declared)', verdict: classifyExpression(license) })
            }
          }
        }
      } catch {
        /* unreadable package.json -> surfaced below as deny */
        const key = `${entry.name}@(unparsed)`
        if (!seen.has(key)) seen.set(key, { name: entry.name, version: '(unparsed)', license: '(unreadable package.json)', verdict: 'deny' })
      }
      const nested = join(full, 'node_modules')
      if (existsSync(nested)) walk(nested)
    }
  }
}

walk(NM)

const entries = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
const denied = entries.filter((e) => e.verdict === 'deny')
const review = entries.filter((e) => e.verdict === 'review')
const allowed = entries.filter((e) => e.verdict === 'allow')

const out = {
  note: 'PalDawn transitive license inventory. Deterministic; regenerate with `npm run licenses`. Policy: see scripts/license-inventory.mjs and docs/PLAN.md.',
  counts: { total: entries.length, allowed: allowed.length, review: review.length, denied: denied.length },
  denied,
  review,
  allowed,
}
writeFileSync(join(ROOT, 'third-party-license-inventory.json'), JSON.stringify(out, null, 2) + '\n')

console.log(`packages: ${entries.length}  allowed: ${allowed.length}  review: ${review.length}  denied: ${denied.length}`)
for (const e of entries.filter((x) => x.note)) console.log(`RESOLVED  ${e.name}@${e.version}  ${e.license}`)
for (const e of review) console.log(`REVIEW  ${e.name}@${e.version}  ${e.license}`)
for (const e of denied) console.log(`DENIED  ${e.name}@${e.version}  ${e.license}`)
process.exit(denied.length > 0 ? 1 : 0)
