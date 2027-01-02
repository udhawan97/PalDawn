import { useState } from 'react'

export function useReferenceFile(sex: string) {
  const [enabled, setEnabled] = useState(() => new URL(location.href).searchParams.get('layers') !== 'hra')
  const file = sex === 'male' ? 'atlas.json' : enabled ? 'atlas-female-fitted.json' : 'atlas-female.json'
  const toggle = () => {
    const url = new URL(location.href)
    if (enabled) url.searchParams.set('layers', 'hra')
    else url.searchParams.delete('layers')
    history.replaceState(history.state, '', url)
    setEnabled(!enabled)
  }
  return { file, enabled, toggle }
}

export function FittedLayers({ enabled, toggle }: { enabled: boolean; toggle: () => void }) {
  return <button type="button" className="fitted-layers" aria-label="Fitted layers" aria-pressed={enabled} onClick={toggle}
    title={enabled ? 'Show the original Human Reference Atlas only' : 'Add fitted bones, muscles, nerves and vessels'}>
    <span aria-hidden="true" />Fitted layers
  </button>
}
