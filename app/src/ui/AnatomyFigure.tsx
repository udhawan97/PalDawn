import { lazy, Suspense, useState, useCallback } from 'react'
import { BODY_PART_LABELS, type BodyPartId } from '../data/diseases'
import { hasAnatomyAnchor } from '../anatomy/studyLinks'
import { OrganPlate, plateOrgans } from './OrganPlate'

const AlveoliStudy = lazy(() => import('../scene/AlveoliStudy').catch(() => ({
  default: () => <p role="alert">Air sacs could not load. Switch to Drawing or reload the page.</p>,
})))
const ReferenceViewer = import.meta.env.VITE_ANATOMY_PREVIEW ? lazy(() => import('../anatomy/ReferenceViewer')) : null

export function AnatomyFigure({ organ, onOrgan, textOnly = false, pneumonia = false }: {
  organ: BodyPartId
  onOrgan?: (part: BodyPartId) => void
  textOnly?: boolean
  pneumonia?: boolean
}) {
  const [mode, setMode] = useState(ReferenceViewer ? 'reference' : pneumonia ? 'air' : 'drawing')
  const [unavailable, setUnavailable] = useState(false)
  const fallback = useCallback(() => { setUnavailable(true); setMode('drawing') }, [])
  const airOption = organ === 'lungs' && (pneumonia || onOrgan) && !textOnly
  const air = airOption && mode === 'air'
  const [whole, setWhole] = useState(Boolean(onOrgan))
  const hasPlate = plateOrgans.includes(organ)
  const live = ReferenceViewer && !textOnly && (mode === 'reference' || !hasPlate)
  const displayed = live || hasPlate ? organ : 'lungs'
  const fallbackToDrawing = () => { setMode('drawing'); setWhole(false) }
  const label = air ? 'Alveoli' : BODY_PART_LABELS[displayed]
  const options = live ? (Object.keys(BODY_PART_LABELS) as BodyPartId[]).filter(hasAnatomyAnchor) : plateOrgans
  return <div className="anatomy-figure">
    <div className="figure-heading">
      {onOrgan ? <label>Explore
        <select aria-label="Choose an organ" value={live && whole ? '' : displayed} onChange={e => {
          if (air) setMode('drawing')
          setWhole(!e.target.value)
          if (e.target.value) onOrgan(e.target.value as BodyPartId)
        }}>
          {live && <option value="">Whole body</option>}
          {options.map(id => <option key={id} value={id}>{BODY_PART_LABELS[id]}</option>)}
        </select>
      </label> : <strong>{live && whole ? 'Whole body' : label}</strong>}
      {(ReferenceViewer || airOption) && !textOnly && hasPlate && <div className="figure-switch" role="group" aria-label="Study view">
        {ReferenceViewer && <button aria-pressed={!!live} onClick={() => setMode('reference')}>3D model</button>}
        {airOption && <button aria-pressed={air} disabled={unavailable} onClick={() => { setMode('air'); setWhole(false) }}>Air sacs · 3D</button>}
        <button aria-pressed={!live && !air} onClick={fallbackToDrawing}>Drawing</button>
      </div>}
    </div>
    <Suspense fallback={<p role="status">Opening the 3D viewer…</p>}>
      {air ? <AlveoliStudy onFailure={fallback}/> : live && ReferenceViewer ?
        <ReferenceViewer organ={whole ? null : organ} toggleWhole={() => setWhole(!whole)} onDrawing={hasPlate ? fallbackToDrawing : undefined} />
        : <OrganPlate organ={displayed}/>}
    </Suspense>
    {unavailable && airOption && <small role="status">3D is unavailable. Showing the lung drawing.</small>}
  </div>
}
