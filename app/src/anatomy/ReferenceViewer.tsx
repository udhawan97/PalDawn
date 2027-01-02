import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { FittedLayers, fullCoverage, partSource, useReferenceFile } from './FittedLayers'
import { BODY_PART_LABELS, type BodyPartId } from '../data/diseases'
import { useSettings } from '../state/settings'
import { applyAtlasLabels, DEFAULT_VISIBLE, type Atlas, type SystemId, type View } from './anatomy'
import { ORGAN_ANCHORS, studyId } from './studyLinks'
import AnatomyScene from './scene'

const femaleVisible: SystemId[] = [...DEFAULT_VISIBLE, 'integumentary']

export default function ReferenceViewer({ organ, toggleWhole, onDrawing }: {
  organ: BodyPartId | null
  toggleWhole: () => void
  onDrawing?: () => void
}) {
  const [sex, setSex] = useState(() => new URL(location.href).searchParams.get('reference') === 'female' ? 'female' : 'male')
  const layers = useReferenceFile(sex)
  const [atlas, setAtlas] = useState<Atlas | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [explode, setExplode] = useState(0)
  const [rotate, setRotate] = useState(false)
  const [view, setView] = useState<View>('front')
  const [reset, setReset] = useState(0)
  const [picked, setPicked] = useState('')
  const [isolated, setIsolated] = useState(false)
  const reducedMotion = useSettings(s => s.reducedMotion)
  useEffect(() => {
    const abort = new AbortController()
    fetch(`${import.meta.env.BASE_URL}anatomy/models/${layers.file}?v=${import.meta.env.VITE_PACK_REVISION}`, { signal: abort.signal })
      .then(response => {
        if (!response.ok) throw new Error('Reference data unavailable.')
        return response.json()
      })
      .then(data => { if (!abort.signal.aborted) setAtlas(applyAtlasLabels(data)) })
      .catch(() => { if (!abort.signal.aborted) setError('Could not load the 3D reference. Check your connection and retry.') })
    return () => abort.abort()
  }, [layers.file, attempt])
  useLayoutEffect(() => { setExplode(0); setPicked(''); setIsolated(false) }, [organ])
  const selected = useMemo(() => {
    const ids = new Set(ORGAN_ANCHORS.filter(anchor => anchor.part === organ).map(anchor => anchor.id))
    if (organ === 'lungs') {
      for (const id of ['FMA7394', 'FMA7395', 'FMA7396', 'HRA:VH_F_trachea', 'HRA:VH_F_bronchi']) ids.add(id)
    }
    const pieces = new Set(atlas?.concepts.filter(concept => ids.has(concept.id)).flatMap(concept => concept.elements))
    // These two source fragments sit below the thorax. Keep them available in the full lab.
    if (organ === 'lungs') { pieces.delete('FJ2041'); pieces.delete('FJ2044') }
    return [...pieces]
  }, [atlas, organ])
  const part = atlas?.parts.find(item => item.id === picked)
  const missing = atlas && organ && !selected.length
  const solo = isolated && part
  const canExpand = !solo && !missing && (!organ || selected.length > 1)
  const retry = () => { setAtlas(null); setProgress(0); setError(''); setPicked(''); setIsolated(false); setExplode(0); setAttempt(n => n + 1) }
  const label = organ ? BODY_PART_LABELS[organ] : 'Whole body'
  return <>
    <div className="figure-canvas">
      {atlas && !error && !missing && <AnatomyScene atlas={atlas} state={{
        visible: sex === 'female' ? femaleVisible : DEFAULT_VISIBLE,
        selected: solo ? [picked] : selected, picked, isolate: !!(solo || organ), explode: solo ? 0 : explode, view, rotate,
        quality: 'high', presentation: true, reducedMotion, reset,
      }} onSelect={id => { setPicked(id); setRotate(false) }} onError={setError} onProgress={setProgress}/>}
      {missing || error ? <div className="figure-error" role="alert">
        <p>{error || `${label} has no mapped structure in this reference. Try the other reference.`}</p>
        {error && <button onClick={retry}>Retry viewer</button>}
        {onDrawing && <button onClick={onDrawing}>See drawing</button>}
      </div> : progress < 100 && <p className="figure-progress" role="status">Loading {sex} reference · {progress}%</p>}
      <div className="figure-switch" role="group" aria-label="Preview reference">
        {['male', 'female'].map(id => <button key={id} aria-pressed={sex === id} onClick={() => {
          if (sex === id) return
          const url = new URL(location.href)
          url.searchParams.set('reference', id)
          history.replaceState(history.state, '', url)
          setSex(id); retry()
        }}>{id === 'male' ? 'Male' : 'Female'}</button>)}
      </div>
      {sex === 'female' && <FittedLayers mode={layers.mode} change={next => { setRotate(false); retry(); layers.change(next) }} />}
      {part && <div className="picked-part" aria-live="polite">
        <button onClick={() => window.dispatchEvent(new CustomEvent('paldawn:open-anatomy', { detail: { conceptId: studyId(part) } }))}>Study {part.name}{part.graft ? ' · ' + partSource(part) : ''} ↗</button>
        <button onClick={() => { setRotate(false); setIsolated(!isolated) }}>{solo ? 'Restore view' : 'Isolate'}</button>
      </div>}
    </div>
    <div className="figure-tools">
      <div>
        <button onClick={toggleWhole}>{organ ? 'Whole body' : 'Organ view'}</button>
        {(['front','side','back'] as View[]).map(v => <button key={v} aria-pressed={view === v} onClick={() => { setView(v); setRotate(false); setReset(n => n + 1) }}>{v}</button>)}
        {canExpand && <button onClick={() => { setRotate(false); setExplode(explode ? 0 : 1) }}>{explode ? 'Reassemble' : 'Expand'}</button>}
        <button disabled={reducedMotion || (!solo && explode >= .4)} aria-pressed={rotate && !reducedMotion} onClick={() => setRotate(!rotate)}>{rotate && !reducedMotion ? 'Pause' : 'Rotate'}</button>
      </div>
      {canExpand && <label>Separate {organ ? 'pieces' : 'anatomy'}
        <input type="range" min="0" max="100" value={Math.round(explode * 100)} onChange={e => { setRotate(false); setExplode(Number(e.target.value) / 100) }}/>
        <output>{Math.round(explode * 100)}%</output>
      </label>}
      {organ === 'lungs' && <small>{sex === 'male' ? 'Airways and vessels · No lung surfaces · Two unplaced fragments omitted' : 'Airways and lung segments'}</small>}
      <small>{sex === 'male' ? 'BodyParts3D · DBCLS' : layers.mode === 'full' ? fullCoverage(atlas) : layers.mode === 'female' ? 'Female sources only · Partial coverage' : 'Original HRA · Partial bones and muscles'} {sex === 'female' && layers.mode !== 'hra' && '· Approximate placement · Estimated finger joint boundaries'} · <a href={import.meta.env.BASE_URL + 'anatomy/ATTRIBUTION.md'} target="_blank" rel="noreferrer">Credits · CC BY 4.0</a> · {solo ? '1 mesh' : organ ? selected.length + ' meshes' : (atlas?.parts.length.toLocaleString() ?? '…') + ' meshes in inventory'}</small>
    </div>
  </>
}
