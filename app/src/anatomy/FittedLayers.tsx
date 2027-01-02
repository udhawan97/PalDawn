import { useState } from 'react'
import type { Atlas, Part } from './anatomy'

const files = { full: 'atlas-female-fitted.json', female: 'atlas-female-only.json', hra: 'atlas-female.json' }
type Mode = keyof typeof files

export function useReferenceFile(sex: string) {
  const [mode, setMode] = useState<Mode>(() => {
    const requested = new URL(location.href).searchParams.get('layers')
    return requested === 'female' || requested === 'hra' ? requested : 'full'
  })
  const change = (next: Mode) => {
    const url = new URL(location.href)
    if (next === 'full') url.searchParams.delete('layers')
    else url.searchParams.set('layers', next)
    history.replaceState(history.state, '', url)
    setMode(next)
  }
  return { file: sex === 'male' ? 'atlas.json' : files[mode], mode, change }
}

export function FittedLayers({ mode, change }: { mode: Mode; change: (next: Mode) => void }) {
  return <select className="fitted-layers" aria-label="Female anatomy sources" value={mode}
    onChange={event => { if (event.target.value !== mode) change(event.target.value as Mode) }}>
    <option value="full">Full · includes male fits</option>
    <option value="female">Female sources only</option>
    <option value="hra">Original HRA</option>
  </select>
}

const sources = {
  'bp3d-male': 'Fitted from male BodyParts3D',
  'hra-1.10': 'HRA female v1.10',
  bonehub: 'Female CT · BoneHub',
  utah: 'Female CT · Utah',
  vienna: 'Female CT · Vienna',
  denver: 'Visible Human Female · Denver',
  ct: 'Female CT · TotalSegmentator',
  'ct-neck': 'Female CT · TotalSegmentator neck',
  hvm: 'Female CT · Hepatic Vessel Map',
}

export function fullCoverage(atlas: Atlas | null) {
  if (!atlas) return 'Full model includes male fits'
  const fits = atlas.parts.filter(p => p.graft === 'bp3d-male').length
  return `Full model includes ${fits.toLocaleString()} male-derived meshes out of ${atlas.parts.length.toLocaleString()}`
}

export const partSource = (p: Part) => groupSource([p])

export function groupSource(parts: Part[]) {
  const grafts = new Set(parts.map(p => p.graft))
  let label = grafts.has('bp3d-male') ? 'Female sources and male fits' : 'Multiple female sources'
  if (grafts.size === 1) {
    const { graft } = parts[0]
    label = graft ? sources[graft] : 'HRA female v1.5'
  }
  if (grafts.size === 1 && parts.every(p => p.sourcePart?.startsWith('MuscleMap'))) label += ' · MuscleMap'
  if (parts.some(p => p.sourcePart?.startsWith('PHALANGE_HAND_'))) label += ' · Estimated finger joint boundaries'
  if (grafts.has('hvm')) label += ' · Estimated portal branches'
  if (parts.some(p => p.sourcePart?.startsWith('MuscleMap') && p.sourcePart.includes('estimated'))) label += ' · Estimated deltoid boundaries'
  if (parts.some(p => p.graft === 'ct' && /^(aorta|iliac_)/.test(p.sourcePart ?? ''))) label += ' · Estimated vessel boundaries'
  return label
}
