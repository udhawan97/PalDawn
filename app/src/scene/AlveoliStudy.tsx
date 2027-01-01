import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { tissueGrain } from './finish'
import { orbitKeys } from './orbitKeys'
import { createAirSacs } from './airSacs'

export default function AlveoliStudy({ onFailure }: { onFailure: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const controls = useRef<OrbitControls | null>(null)
  const [fluid, setFluid] = useState(false)
  const [vessels, setVessels] = useState(true)
  const model = useRef<ReturnType<typeof createAirSacs> | null>(null)
  useEffect(() => {
    const el = canvas.current!
    let renderer: T.WebGLRenderer
    try { renderer = new T.WebGLRenderer({ canvas: el, antialias: true, alpha: true }) }
    catch { onFailure(); return }
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(32, 1, .03, 50)
    const orbit = controls.current = new OrbitControls(camera, el)
    orbit.enablePan = false
    orbit.minDistance = 2.2
    orbit.maxDistance = 14
    const subject = model.current = createAirSacs()
    const finish = tissueGrain()
    subject.tissue.traverse(object => {
      if (!(object instanceof T.Mesh)) return
      const surface: T.MeshStandardMaterial = object.material
      surface.onBeforeCompile = shader => {
        shader.uniforms.finish = { value: finish }
        shader.vertexShader = 'varying vec3 wallPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwallPoint = position;')
        shader.fragmentShader = 'varying vec3 wallPoint; uniform highp sampler3D finish;\n' + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float ripple = texture(finish, wallPoint * 0.6).r - 0.5;
          float grain = texture(finish, wallPoint * 3.6 + ripple * .16).r - 0.5;
          diffuseColor.rgb *= 1.0 + vec3(0.7, 1.1, 1.3) * (ripple * .22 + grain * .54);
          roughnessFactor += grain * .24;`)
      }
    })
    scene.add(subject.tissue, subject.vessels, subject.fluid)
    const bounds = new T.Box3().setFromObject(scene)
    orbit.target.copy(bounds.getCenter(new T.Vector3()))
    const size = bounds.getSize(new T.Vector3())
    const key = new T.DirectionalLight(0xffe6cc, 2.35)
    key.position.set(-3, 5, 4)
    const rim = new T.DirectionalLight(0xb2edff, 3.2)
    rim.position.set(2, 1, -3)
    scene.add(key, rim, new T.HemisphereLight(0xf7f9ff, 0x634849, .68))
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.toneMappingExposure = .79
    renderer.toneMapping = T.ACESFilmicToneMapping
    const environment = new RoomEnvironment()
    const pmrem = new T.PMREMGenerator(renderer)
    const studio = pmrem.fromScene(environment)
    environment.dispose()
    pmrem.dispose()
    scene.environment = studio.texture
    scene.environmentIntensity = .44
    const render = () => renderer.render(scene, camera)
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const distance = Math.max(size.y, size.x / camera.aspect) * 1.95 + size.z * .31
      camera.position.copy(orbit.target).add(new T.Vector3(.12, .19, 1).multiplyScalar(distance))
      orbit.update()
      orbit.saveState()
      render()
    }
    const keys = (event: KeyboardEvent) => orbitKeys(event, orbit)
    el.addEventListener('keydown', keys)
    const resize = new ResizeObserver(fit)
    resize.observe(el)
    orbit.addEventListener('change', render)
    el.addEventListener('webglcontextlost', onFailure)
    return () => {
      resize.disconnect()
      el.removeEventListener('keydown', keys)
      el.removeEventListener('webglcontextlost', onFailure)
      orbit.removeEventListener('change', render)
      orbit.dispose()
      controls.current = null
      model.current = null
      scene.traverse(object => {
        if (!(object instanceof T.Mesh)) return
        object.geometry.dispose()
        for (const mat of [object.material].flat()) {
          mat.dispose()
        }
      })
      finish.dispose()
      studio.dispose()
      renderer.dispose()
    }
  }, [onFailure])
  useEffect(() => {
    if (!model.current) return
    model.current.fluid.visible = fluid
    model.current.vessels.visible = vessels
    controls.current?.dispatchEvent({ type: 'change' })
  }, [fluid, vessels])
  return <>
    <div className="air-sacs">
      <canvas ref={canvas} tabIndex={0} aria-label="Alveoli in section. Drag or use arrow keys to rotate, plus and minus to zoom."/>
      <span>Alveolar cutaway</span>
    </div>
    <div className="figure-tools">
      <div>
        <button aria-pressed={!fluid} onClick={() => setFluid(false)}>Air space</button>
        <button aria-pressed={fluid} onClick={() => setFluid(true)}>Pneumonia</button>
        <button aria-pressed={vessels} onClick={() => setVessels(!vessels)}>Capillaries</button>
        <button onClick={() => controls.current?.reset()}>Reset view</button>
      </div>
      <small aria-live="polite">{fluid ? 'Fluid can collect in a sac and hinder oxygen transfer.' : 'Oxygen crosses the thin air sac wall into tiny blood vessels.'}</small>
      <small>Illustrative scale and fluid amount · <a href="https://www.nhlbi.nih.gov/health/pneumonia" target="_blank" rel="noreferrer">NHLBI ↗</a></small>
    </div>
  </>
}
