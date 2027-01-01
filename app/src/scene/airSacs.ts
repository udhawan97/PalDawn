import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const { PI, cos, sin, sqrt, acos } = Math
const V = T.Vector3

// A simplified teaching cutaway. Colors, network topology and fluid volume are illustrative.
export function createAirSacs() {
  const tissue = new T.Group(), vessels = new T.Group(), fluid = new T.Group()
  const wall = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .48, clearcoat: .19, clearcoatRoughness: .42 })
  const lining = new T.MeshStandardMaterial({ color: '#c16864', roughness: .53, side: T.BackSide })
  const rim = new T.MeshStandardMaterial({ color: '#ffbb9f', roughness: .46, side: T.DoubleSide })
  const exudate = new T.MeshPhysicalMaterial({ color: '#e6a654', roughness: .32, clearcoat: .65, side: T.DoubleSide })
  const sacs = [
    [-.83,.29,.04,.46], [-.25,.49,.12,.43], [.47,.45,.07,.47], [.89,.14,-.04,.4],
    [-.96,-.38,-.03,.45], [.93,-.44,.03,.47], [-.66,-.92,.05,.44], [.67,-.94,.04,.43],
    [.04,-1,-.22,.49], [-.05,.24,-.53,.45], [-.55,-.3,-.52,.57], [.48,-.27,-.54,.64],
    [-.24,-.85,-.48,.43], [.29,-.84,-.47,.45],
  ].map(([x,y,z,r]) => ({ center: new V(x,y,z), r }))
  const focus = new V(.03,-.36,.75)
  const outer = .703, inner = .636, cut = .267
  const chambers = [...sacs, { center: focus, r: outer }]
  const shells: T.BufferGeometry[] = []
  const capillaries: T.BufferGeometry[] = []
  const point = new V(), tint = new T.Color(), rose = new T.Color('#f1a794')
  const shade = (shape: T.BufferGeometry, center: T.Vector3) => {
    const pos = shape.getAttribute('position')
    const colors = new Float32Array(pos.count * 3)
    for (let i=0; i<pos.count; i++) {
      point.fromBufferAttribute(pos, i)
      const {x,y,z} = point
      let gap = .22
      for (const sac of chambers) if (sac.center !== center) gap = Math.min(gap, point.distanceTo(sac.center)-sac.r)
      const grain = .06*sin(184*y+cos(131*x))*cos(232*z) + .04*cos(34*y+33*x)*sin(21*z)
      tint.copy(rose).multiplyScalar(.54 + .46*T.MathUtils.smoothstep(gap, -.06, .22) + grain).toArray(colors,i*3)
    }
    shape.setAttribute('color', new T.BufferAttribute(colors, 3))
    shells.push(shape)
  }

  // Project a branching network onto each curved wall, using the same relief for both.
  const poly = new T.DodecahedronGeometry(1)
  const edges = new T.EdgesGeometry(poly)
  const ends = edges.getAttribute('position')
  sacs.forEach(({center, r}, index) => {
    const surface = (p: T.Vector3) => {
      p.normalize()
      const {x,y,z} = p
      return p.multiplyScalar(r*(1+.05*sin(3*x+index)*cos(4*y)+.014*sin(7*y+z)*cos(9*x))).add(center)
    }
    const shell = new T.SphereGeometry(1,48,32)
    const pos = shell.attributes.position
    for (let i=0; i<pos.count; i++) {
      surface(point.fromBufferAttribute(pos,i))
      pos.setXYZ(i,point.x,point.y,point.z)
    }
    shell.computeVertexNormals()
    shade(shell, center)
    const rotation = new T.Euler(index*.7,index*1.3,index*.4)
    for (let i=0; i<ends.count; i+=2) {
      const a = new V().fromBufferAttribute(ends,i).applyEuler(rotation)
      const b = new V().fromBufferAttribute(ends,i+1).applyEuler(rotation)
      const bend = new V().crossVectors(a,b).normalize()
      const path = Array.from({length:7},(_,n) => {
        const t = n/6
        return surface(a.clone().lerp(b,t).addScaledVector(bend,.05*sin(t*PI*2+i)*sin(t*PI)))
      })
      const arc = new T.CatmullRomCurve3(path)
      arc.arcLengthDivisions = 12
      capillaries.push(new T.TubeGeometry(arc,9,.013+.003*sin(i),6))
    }
  })
  poly.dispose()
  edges.dispose()
  const duct = new T.LatheGeometry([[.35,.37],[.25,.8],[.23,1.21],[.27,1.46],[.26,1.49]].map(([x,y])=>new T.Vector2(x,y)),64)
  const bendDuct = (g: T.BufferGeometry) => {
    const pos = g.attributes.position
    for (let i=0; i<pos.count; i++) {
      const y = pos.getY(i)
      pos.setXYZ(i, pos.getX(i)-.12*y, y, pos.getZ(i)-.12+.22*(y-1)**2)
    }
    g.computeVertexNormals()
    return g
  }
  shade(bendDuct(duct), new V())
  tissue.add(new T.Mesh(bendDuct(new T.CylinderGeometry(.204,.197,.99,64,16,true).translate(0,.995,0)),lining))
  tissue.add(new T.Mesh(bendDuct(new T.RingGeometry(.204,.26,64).rotateX(-PI/2).translate(0,1.49,0)),rim))
  for (const side of [-1,1]) {
    const route = [[.269,1.46,-.052],[.235,1.03,.013],[.42,.79,.2],[.66,.63,.38],[.84,.34,.45],[1,.07,.32],[1.21,-.17,.33],[1.35,-.52,.17]]
    const curve = new T.CatmullRomCurve3(route.map(([x,y,z])=>new V(side*x-.12*Math.max(0,y),y,z)))
    capillaries.push(new T.TubeGeometry(curve,60,.046,12))
  }
  const web = mergeGeometries(capillaries)
  const colors = new Float32Array(web.attributes.position.count*3)
  const red = new T.Color('#ac3340'), blue = new T.Color('#42648e')
  for (let i=0; i<web.attributes.position.count; i++) {
    tint.copy(blue).lerp(red, T.MathUtils.smoothstep(web.attributes.position.getX(i),-.72,.72)).toArray(colors,i*3)
  }
  web.setAttribute('color',new T.BufferAttribute(colors,3))
  vessels.add(new T.Mesh(web,new T.MeshPhysicalMaterial({vertexColors:true,roughness:.37,clearcoat:.38})))

  const bowl = (r: number) => {
    const start = acos(cut/r)
    return new T.SphereGeometry(r,96,52,0,PI*2,start,PI-start).rotateX(PI/2).translate(...focus.toArray())
  }
  shade(bowl(outer), focus)
  tissue.add(new T.Mesh(mergeGeometries(shells),wall),new T.Mesh(bowl(inner),lining))
  const opening = (r:number) => sqrt(r*r-cut*cut)
  const lip = new T.RingGeometry(opening(inner), opening(outer),96).translate(focus.x,focus.y,focus.z+cut)
  tissue.add(new T.Mesh(lip,rim))
  const level = new T.Shape()
  const angle = Math.asin(cut/inner)
  level.absarc(0,0,inner,PI-angle,2*PI+angle,false)
  const top = new T.ShapeGeometry(level,64).rotateX(PI/2).translate(...focus.toArray())
  const section = new T.CircleGeometry(opening(inner),64,PI,PI).translate(focus.x,focus.y,focus.z+cut)
  fluid.add(new T.Mesh(section,exudate),new T.Mesh(top,exudate))
  fluid.visible = false
  return { tissue, vessels, fluid }
}
