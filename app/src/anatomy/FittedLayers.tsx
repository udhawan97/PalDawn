import { useState } from 'react'
import type { Part } from './anatomy'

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
  denver: 'Visible Human Female · Denver',
  ct: 'Female CT · TotalSegmentator',
}

export const partSource = (p: Part) => p.graft ? sources[p.graft] : 'HRA female v1.5'

export function groupSource(parts: Part[]) {
  const labels = new Set(parts.map(partSource))
  if (labels.size === 1) return partSource(parts[0])
  return parts.some(p => p.graft === 'bp3d-male') ? 'Female sources and male fits' : 'Multiple female sources'
}
