// Adapted from Human Atlas, Copyright (c) 2026 ashemag, MIT. See LICENSE and UPSTREAM.md.
import {useEffect,useRef} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {tissueGrain} from '../scene/finish';
import {orbitKeys} from '../scene/orbitKeys';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createExplosionLayout} from './explosion-layout';
import {decodeModelResponse} from './model-download';
import {FramePacing} from './frame-pacing';
import {PointerTap} from './pointer-tap';
import {SYSTEMS,type Atlas,type SceneState} from './anatomy';
interface Props {atlas:Atlas;state:SceneState;onSelect:(id:string)=>void;onProgress:(n:number)=>void;onError:(s:string)=>void}
export default function AnatomyScene({atlas,state,onSelect,onProgress,onError}:Props){
 const host=useRef<HTMLDivElement>(null),latest=useRef(state),select=useRef(onSelect);
 latest.current=state;select.current=onSelect;
 useEffect(()=>{
  const el=host.current!;let disposed=false,frame=0,dirty=true,ready=false,lastView='',lastReset=-1,lastIsolate='',layoutKey='',amount=0;
  let lastState:SceneState|null=null;
  const abort=new AbortController();
  let renderer:T.WebGLRenderer;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch{onError('This browser could not start the 3D viewer. Please try a browser with WebGL enabled.');return;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<768?1.5:2));renderer.setClearColor('#edf2f1');renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;el.appendChild(renderer.domElement);
  renderer.domElement.tabIndex=0;
  renderer.domElement.setAttribute('aria-label','Interactive human anatomy. Drag to orbit, pinch or scroll to zoom, and tap a structure to inspect it. Use arrow keys to orbit or pan separated pieces, plus and minus to zoom.');
  renderer.domElement.style.visibility='hidden';
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  // The light is fixed. Camera-only frames can reuse the full-resolution map.
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.005,100),controls=new OrbitControls(camera,renderer.domElement);
  camera.position.set(1.4,1.05,3.6);controls.target.set(0,.85,0);controls.enableDamping=true;controls.dampingFactor=.085;controls.minDistance=.07;controls.maxDistance=40;controls.maxPolarAngle=Math.PI*.96;controls.addEventListener('change',()=>{dirty=true;});
  const cameraGoal=new T.Vector3(),targetGoal=new T.Vector3();let framing=false,lastQuality='';
  const frameCamera=(target:T.Vector3,position:T.Vector3)=>{cameraGoal.copy(position);targetGoal.copy(target);if(!ready||latest.current.reducedMotion){camera.position.copy(position);controls.target.copy(target);framing=false;}else framing=true;dirty=true;};
  controls.addEventListener('start',()=>{framing=false;});
  renderer.domElement.addEventListener('keydown',event=>{
   if(ready&&orbitKeys(event,controls))framing=false;
  });
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;scene.environmentIntensity=.31;room.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xfff8eb,0x8090a6,.52));
  const key=new T.DirectionalLight(0xfff8f1,1.85);key.position.set(-3,4,3);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-1.5;key.shadow.camera.right=1.5;key.shadow.camera.top=2.5;key.shadow.camera.bottom=-1;key.shadow.camera.near=.1;key.shadow.camera.far=12;key.shadow.bias=-.00015;key.shadow.normalBias=.002;key.shadow.radius=2;scene.add(key);
  const rim=new T.DirectionalLight(0xe2f1ff,1.2);rim.position.set(2,2,-3);scene.add(rim);
  const ground=new T.Mesh(new T.CircleGeometry(30,96),new T.ShadowMaterial({color:0x3b535b,opacity:.12}));ground.receiveShadow=true;ground.rotation.x=-Math.PI/2;ground.position.y=-.019;scene.add(ground);
  const platform=new T.Mesh(new T.CylinderGeometry(.68,.7,.028,100),new T.MeshStandardMaterial({color:0xeeeeec,metalness:.12,roughness:.67}));platform.receiveShadow=true;platform.position.y=-.016;scene.add(platform);
  const ring=new T.Mesh(new T.RingGeometry(.63,.632,128),new T.MeshBasicMaterial({color:0x8c969f,transparent:true,opacity:.4,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.001;scene.add(ring);
  const innerRing=new T.Mesh(new T.RingGeometry(.55,.551,128),new T.MeshBasicMaterial({color:0xa4aeb8,transparent:true,opacity:.16,side:T.DoubleSide}));innerRing.rotation.x=-Math.PI/2;innerRing.position.y=.001;scene.add(innerRing);
  const width=T.MathUtils.ceilPowerOfTwo(atlas.parts.length),data=new Float32Array(width*4),partTexture=new T.DataTexture(data,width,1,T.RGBAFormat,T.FloatType);partTexture.needsUpdate=true;
  const selectedData=new Uint8Array(width*4),selectionTexture=new T.DataTexture(selectedData,width,1);selectionTexture.needsUpdate=true;
  const materials:T.Material[]=[],geometries:T.BufferGeometry[]=[],pickers:(T.Mesh|undefined)[]=[],centers=atlas.parts.map(p=>new T.Vector3().fromArray(p.bounds[0]).add(new T.Vector3().fromArray(p.bounds[1])).multiplyScalar(.5));
  const offsets:T.Vector3[]=[],bounds=atlas.parts.map(p=>new T.Box3(new T.Vector3().fromArray(p.bounds[0]),new T.Vector3().fromArray(p.bounds[1])));
  let packingWidth=1,packingHeight=1;
  const markerPositions=new Float32Array(atlas.parts.length*3),markerGeometry=new T.BufferGeometry();markerGeometry.setAttribute('position',new T.BufferAttribute(markerPositions,3));
  const markerMaterial=new T.PointsMaterial({color:0x64748b,size:5,sizeAttenuation:false,transparent:true,opacity:.72,depthTest:false});
  markerMaterial.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;');};
  const markers=new T.Points(markerGeometry,markerMaterial);markers.frustumCulled=false;markers.renderOrder=10;markers.visible=false;scene.add(markers);
  const hover=document.createElement('div');hover.className='part-hover';hover.setAttribute('role','tooltip');hover.hidden=true;el.appendChild(hover);
  type Target={index:number;x:number;y:number;left:number;right:number;top:number;bottom:number};let targets:Target[]=[];
  const projected=new T.Vector3();
  const findTarget=(x:number,y:number,radius:number)=>{
   let best=-1,score=Infinity;
   for(const t of targets){const dx=Math.max(t.left-x,0,x-t.right),dy=Math.max(t.top-y,0,y-t.bottom),distance=Math.hypot(dx,dy);if(distance>radius)continue;const candidate=distance+Math.hypot(t.x-x,t.y-y)*.025;if(candidate<score){score=candidate;best=t.index;}}
   return best;
  };
  // All vertices of a triangle belong to one part. Clip hidden parts before
  // rasterization so both passes can depth-test without a fragment discard.
  const movePart='#include <begin_vertex>\nvec2 stateUv = vec2((partIndex + 0.5) / stateWidth, 0.5); vec4 state = texture2D(partState, stateUv); transformed += state.xyz;';
  const clipHidden='#include <project_vertex>\nif (state.w < 0.5) gl_Position = vec4(2.0, 0.0, 0.0, 1.0);';
  // A small repeatable grain volume avoids UV seams. Sampling the unshifted
  // positions keeps the finish attached to each part during disassembly.
  const finish=tissueGrain();
  const materialFor=(system:string,surface=system==='integumentary')=>{
   const m=new T.MeshPhysicalMaterial({color:SYSTEMS.find(s=>s.id===system)?.color??'#aebbb8',metalness:0,roughness:system==='skeletal'?.78:.43,clearcoat:system==='skeletal'?0:.18,clearcoatRoughness:.38,sheen:system==='muscular'?.22:0,sheenColor:new T.Color('#a65960'),side:T.DoubleSide,transparent:surface,opacity:surface?.1:1,depthWrite:!surface});
   m.onBeforeCompile=shader=>{
    shader.uniforms.partState={value:partTexture};shader.uniforms.selectionState={value:selectionTexture};shader.uniforms.finish={value:finish};
    shader.uniforms.grainStrength={value:['arterial','venous','skeletal','integumentary'].includes(system)?.45:1};shader.uniforms.stateWidth={value:width};
    shader.vertexShader='attribute float partIndex; uniform sampler2D partState; uniform sampler2D selectionState; uniform float stateWidth; varying vec3 tissuePoint; varying float partSelected;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',movePart+' tissuePoint = position; vec2 emphasis = texture2D(selectionState, stateUv).rg; partSelected = emphasis.r + 3.0 * emphasis.g;').replace('#include <project_vertex>',clipHidden);
    shader.fragmentShader='varying vec3 tissuePoint; varying float partSelected; uniform highp sampler3D finish; uniform float grainStrength;\n'+shader.fragmentShader;
    // High detail enables shadows. Mipmaps smooth the grain at whole-body scale.
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     #ifdef USE_SHADOWMAP
      float softGrain = texture(finish, tissuePoint * 6.3).r - 0.5;
      float fineGrain = texture(finish, tissuePoint * 43.0 + softGrain * 0.18).r - 0.5;
      float grain = grainStrength * (softGrain * 0.14 + fineGrain * 0.34);
      diffuseColor.rgb *= 1.0 + grain * vec3(0.65, 1.0, 1.2);
      roughnessFactor = clamp(roughnessFactor + grain * 0.6, 0.24, 0.95);
     #endif`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58, 0.38, 0.15), partSelected * 0.10);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat selectionEdge = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0); totalEmissiveRadiance += vec3(0.48, 0.28, 0.07) * selectionEdge * partSelected * 0.55;');
   };materials.push(m);return m;
  };
  const depthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  depthMaterial.onBeforeCompile=shader=>{
   shader.uniforms.partState={value:partTexture};shader.uniforms.stateWidth={value:width};
   shader.vertexShader='attribute float partIndex; uniform sampler2D partState; uniform float stateWidth;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',movePart).replace('#include <project_vertex>',clipHidden);
  };materials.push(depthMaterial);
  const mats=new Map(SYSTEMS.map(s=>[s.id,materialFor(s.id)]));
  // HRA groups the mammary glands with the outer skin. Only the shell is transparent.
  const surface=mats.get('integumentary')!;
  const shell=atlas.parts.findIndex(p=>p.id==='VH_F_skin');
  const glands=shell<0?surface:materialFor('integumentary',false);
  const partMaterials=atlas.parts.map((p,i)=>p.system==='integumentary'&&i!==shell?glands:mats.get(p.system)!);
  const clipPlane=new T.Plane(new T.Vector3(0,0,-1),0);let lastCut=-1;const front=Math.max(...atlas.parts.map(p=>p.bounds[1][2])),back=Math.min(...atlas.parts.map(p=>p.bounds[0][2]));
  // Skip entire batches outside the isolated organ before submitting vertices to the GPU.
  const batches:{mesh:T.Mesh;parts:number[]}[]=[];
  let loaded=0;
  const loadChunk=async(ci:number)=>{
   const chunk=atlas.chunks[ci],compressed=!!chunk.gzip&&typeof DecompressionStream!=='undefined';const response=await fetch(`${import.meta.env.BASE_URL}anatomy/models/${(compressed?chunk.gzip!:chunk.url).split('/').pop()}?v=${import.meta.env.VITE_PACK_REVISION}`,{signal:abort.signal});const buffer=await decodeModelResponse(response,chunk.bytes,compressed);if(disposed)return;
   const groups=new Map<T.MeshPhysicalMaterial,T.BufferGeometry[]>();
   atlas.parts.forEach((p,i)=>{
    if(p.chunk!==ci)return;
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(buffer,p.positions,p.vertexCount*3),3));
    // GPU normalized signed-short normals keep the complete atlas compact in memory.
    g.setAttribute('normal',new T.BufferAttribute(new Int16Array(buffer,p.normals,p.vertexCount*3),3,true));g.setIndex(new T.BufferAttribute(new Uint32Array(buffer,p.indices,p.indexCount),1));
    g.boundingBox=bounds[i].clone();g.computeBoundingSphere();const pick=new T.Mesh(g);pick.matrixAutoUpdate=false;pickers[i]=pick;geometries.push(g);
    g.setAttribute('partIndex',new T.BufferAttribute(new Float32Array(p.vertexCount).fill(i),1));
    const material=partMaterials[i],list=groups.get(material)??[];list.push(g);groups.set(material,list);
   });
   groups.forEach((gs,material)=>{const geometry=mergeGeometries(gs,false);if(!geometry)throw new Error('Could not assemble anatomy geometry.');geometries.push(geometry);const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.castShadow=material!==surface;mesh.receiveShadow=true;mesh.customDepthMaterial=depthMaterial;scene.add(mesh);batches.push({mesh,parts:gs.map(g=>g.getAttribute('partIndex').getX(0))});});
   if(++loaded<atlas.chunks.length)onProgress(Math.round(loaded/atlas.chunks.length*100));
  };
  const fit=(view:string,extent=0)=>{
   const h=el.clientHeight, w=el.clientWidth, availableHeight=Math.max(100,h-(latest.current.presentation?65:285));
   const normalDistance=1.9/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*(h/availableHeight);
   const atlasDistance=Math.max(packingHeight*h/availableHeight,packingWidth/camera.aspect)*1.12/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
   const distance=T.MathUtils.lerp(normalDistance,Math.max(.2,atlasDistance),extent);if(extent>.8)view='front';
   const direction=view==='front'?new T.Vector3(0,.02,1):view==='back'?new T.Vector3(0,.02,-1):view==='side'?new T.Vector3(1,.02,0):new T.Vector3(.35,.06,1).normalize();
   camera.setViewOffset(w,h,0,latest.current.presentation?-14:85,w,h);const target=new T.Vector3(0,.85,0);frameCamera(target,target.clone().addScaledVector(direction,distance));dirty=true;
  };
  const resize=()=>{layoutKey='';lastState=null;renderer.setPixelRatio(Math.min(devicePixelRatio,el.clientWidth<768||el.clientHeight<600?1.5:2));camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight);fit(latest.current.view,amount);};const observer=new ResizeObserver(resize);observer.observe(el);
  const raycaster=new T.Raycaster(),pointer=new T.Vector2(),tap=new PointerTap(),worldBox=new T.Box3(),hitPoint=new T.Vector3();
  const down=(e:PointerEvent)=>{hover.hidden=true;tap.down(e.pointerId,e.clientX,e.clientY,e.pointerType==='touch'?12:5);};
  const move=(e:PointerEvent)=>{tap.move(e.pointerId,e.clientX,e.clientY);if(e.buttons||amount<.5||e.pointerType==='touch'){hover.hidden=true;return;}const rect=el.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,index=findTarget(x,y,12);hover.hidden=index<0;renderer.domElement.style.cursor=index<0?'grab':'pointer';if(index>=0){hover.textContent=latest.current.concealNames?'Recall structure':atlas.parts[index].name;hover.style.left=`${Math.max(8,Math.min(x+14,el.clientWidth-260))}px`;hover.style.top=`${Math.max(8,Math.min(y+18,el.clientHeight-55))}px`;}};
  const cancel=(e:PointerEvent)=>tap.cancel(e.pointerId);
  let hasSolid=false,fadeShell=false;
  const selectable=(i:number)=>data[i*4+3]>.5&&(!hasSolid||partMaterials[i]!==surface);
  const up=(e:PointerEvent)=>{
   const validTap=tap.up(e.pointerId,e.clientX,e.clientY);if(!validTap||!ready)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);
   let nearest=Infinity,found=-1;
   pickers.forEach((mesh,i)=>{if(!mesh||!selectable(i))return;worldBox.copy(bounds[i]).translate(mesh.position);if(!raycaster.ray.intersectBox(worldBox,hitPoint))return;const hits=raycaster.intersectObject(mesh,false).filter(hit=>!latest.current.cutaway||clipPlane.distanceToPoint(hit.point)>=0);if(hits[0]&&hits[0].distance<nearest){nearest=hits[0].distance;found=i;}});
   if(found<0&&amount>.45)found=findTarget(e.clientX-rect.left,e.clientY-rect.top,e.pointerType==='touch'?24:16);if(found>=0){hover.hidden=true;select.current(atlas.parts[found].id);}
  };
  renderer.domElement.addEventListener('pointerdown',down);renderer.domElement.addEventListener('pointermove',move);renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('pointercancel',cancel);
  const enabled=new Uint8Array(atlas.parts.length);
  const fitted=atlas.parts.some(p=>p.graft==='bp3d-male');
  // Cardiac and arterial layers each carry a descending aorta. Keep both
  // study cards and expansion cells but show one copy when assembled.
  const aortaPairs = [['VH_F_descending_aorta_a', 'G_FJ1931'], ['VH_F_descending_aorta_b', 'G_FJ1932']]
    .map(ids => ids.map(id => atlas.parts.findIndex(p => p.id === id))).filter(pair => pair.every(i => i >= 0))
  const alternate = new Set<number>()
  // The fitted abdominal wall intersects native viscera. Reveal those interiors
  // on separation, dissection, selection, or when muscles are switched off.
  const interior=atlas.parts.map(p=>fitted&&['digestive','lymphatic','urinary'].includes(p.system));
  const pacing=new FramePacing(renderer.getContext() as WebGL2RenderingContext);
  let previous=performance.now(),lastExtent=-1;
  const animate=()=>{
   if(disposed)return;frame=requestAnimationFrame(animate);if(document.hidden){previous=performance.now();return;}const now=performance.now();
   if(!pacing.ready(now))return;
   const dt=(now-previous)/1000,s=latest.current;previous=now;
   if(lastCut!==(s.cutaway??0)){lastCut=s.cutaway??0;clipPlane.constant=T.MathUtils.lerp(front+.01,back-.01,lastCut);renderer.clippingPlanes=lastCut>0?[clipPlane]:[];renderer.shadowMap.needsUpdate=true;dirty=true;}
   if(lastQuality!==s.quality){const high=s.quality==='high';renderer.setPixelRatio(Math.min(devicePixelRatio,high?2.5:1.25));renderer.shadowMap.enabled=high;renderer.shadowMap.needsUpdate=high;lastQuality=s.quality??'';dirty=true;}
   if(framing){const t=1-Math.exp(-dt*7);camera.position.lerp(cameraGoal,t);controls.target.lerp(targetGoal,t);if(camera.position.distanceTo(cameraGoal)<.0002&&controls.target.distanceTo(targetGoal)<.0002){camera.position.copy(cameraGoal);controls.target.copy(targetGoal);framing=false;}dirty=true;}
   controls.enableDamping=!s.reducedMotion;
   const changed=lastState?.cutaway!==s.cutaway||lastState?.picked!==s.picked||lastState?.visible!==s.visible||lastState?.selected!==s.selected||lastState?.isolate!==s.isolate;
   if(lastState&&lastState.isolate!==s.isolate)amount=s.explode;
   const moving=Math.abs(amount-s.explode)>.0001;
   if(moving){amount=s.reducedMotion||dt>.5?s.explode:T.MathUtils.damp(amount,s.explode,8,dt);dirty=true;}
   if(changed||moving||lastExtent<0){
    renderer.shadowMap.needsUpdate=true;
    if(changed){
     const visible=new Set(s.visible),selection=new Set(s.selected);
     atlas.parts.forEach((p,i)=>{
      const selected=selection.has(p.id);
      enabled[i]=selected||(!s.isolate&&visible.has(p.system))?1:0;
      selectedData[i*4]=!s.presentation&&selected?255:0;selectedData[i*4+1]=s.picked===p.id?255:0;
     });
     alternate.clear()
     for(const [hra,ct] of aortaPairs){
      if(enabled[hra]&&enabled[ct])alternate.add(selectedData[ct*4]?hra:ct)
     }
     hasSolid=partMaterials.some((material,i)=>enabled[i]&&material!==surface);
     // Fade the life-size shell before packing, unless explicitly studying it.
     fadeShell=shell>=0&&!!enabled[shell]&&hasSolid&&!selection.has(atlas.parts[shell].id);
     const visibleParts=atlas.parts.filter((_,i)=>enabled[i]&&!(fadeShell&&i===shell));
     const nextLayoutKey=visibleParts.map(p=>p.id).join(',')+':'+camera.aspect.toFixed(3);
     if(nextLayoutKey!==layoutKey){const layout=createExplosionLayout(visibleParts,camera.aspect);packingWidth=layout.width;packingHeight=layout.height;atlas.parts.forEach((p,i)=>{const cell=layout.cells.get(p.id);offsets[i]=cell?new T.Vector3(cell.x,cell.y+.85,0):centers[i].clone();});layoutKey=nextLayoutKey;if(amount>.05&&!s.isolate)fit(s.view,Math.max(0,(amount-.3)/.7));}

     selectionTexture.needsUpdate=true;
    }
    const assembled=fitted&&!s.isolate&&!s.cutaway&&amount<.08&&s.visible.includes('muscular');
    atlas.parts.forEach((p,i)=>{
     const c=centers[i],destination=offsets[i];let dx=0,dy=0,dz=0;
     if(s.isolate){dx=(destination.x-c.x)*amount;dy=(destination.y-c.y)*amount;dz=-c.z*amount;}
     else if(amount<=.45){const t=amount/.45;const group=SYSTEMS.findIndex(sys=>sys.id===p.system);const angle=group/SYSTEMS.length*Math.PI*2;dx=Math.sin(angle)*t*.48;dy=(c.y-.85)*t*.28;dz=Math.cos(angle)*t*.48;}
     else {const t=(amount-.45)/.55,group=SYSTEMS.findIndex(sys=>sys.id===p.system),angle=group/SYSTEMS.length*Math.PI*2;dx=T.MathUtils.lerp(Math.sin(angle)*.48,destination.x-c.x,t);dy=T.MathUtils.lerp((c.y-.85)*.28,destination.y-c.y,t);dz=T.MathUtils.lerp(Math.cos(angle)*.48,-c.z,t);}
     const covered=(assembled&&interior[i]&&!selectedData[i*4]&&!selectedData[i*4+1])||(amount<.08&&alternate.has(i));
     data.set([dx,dy,dz,covered||(fadeShell&&i===shell&&amount>=.45)?0:enabled[i]],i*4);
     markerPositions.set(data[i*4+3]>.5?[c.x+dx,c.y+dy,c.z+dz]:[10000,10000,10000],i*3);const mesh=pickers[i];if(mesh){mesh.position.set(dx,dy,dz);mesh.updateMatrix();mesh.updateMatrixWorld(true);}
    });
    if(changed||((fitted||aortaPairs.length>0)&&(lastExtent<.08)!==(amount<.08))||(fadeShell&&(lastExtent>=.45)!==(amount>=.45)))for(const batch of batches)batch.mesh.visible=batch.parts.some(i=>data[i*4+3]>.5);
    partTexture.needsUpdate=true;markerGeometry.attributes.position.needsUpdate=true;lastState=s;lastExtent=amount;dirty=true;
   }
   const opacity=(s.surfaceOpacity??(fitted&&fadeShell?0:.1))*(fadeShell?Math.max(0,1-amount/.45):1);
   if(surface.opacity!==opacity){surface.opacity=opacity;surface.visible=opacity>0;dirty=true;}
   if(s.view!==lastView||s.reset!==lastReset){fit(s.view,amount);lastView=s.view;lastReset=s.reset;}
   if(moving&&!s.isolate)fit(amount>.5?'front':s.view,Math.max(0,(amount-.3)/.7));
   const isolateKey=s.isolate?s.selected.join(',')+':'+s.view+':'+s.reset+':'+s.inspectorOpen+':'+camera.aspect:'';
   if(isolateKey!==lastIsolate||(s.isolate&&moving)){
    if(s.isolate){const box=new T.Box3();atlas.parts.forEach((p,i)=>{if(s.selected.includes(p.id))box.union(bounds[i].clone().translate(new T.Vector3(data[i*4],data[i*4+1],data[i*4+2])));});
     if(!box.isEmpty()){const center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());const w=el.clientWidth,h=el.clientHeight;const left=20,right=w-20,top=s.presentation&&w>475?10:55,bottom=h-(s.presentation?10:225);const availableWidth=Math.max(150,right-left),availableHeight=Math.max(40,bottom-top);camera.setViewOffset(w,h,w/2-(left+right)/2,h/2-(top+bottom)/2,w,h);const distance=Math.max(.07,Math.max(size.y*h/availableHeight,size.x*w/availableWidth/camera.aspect,size.z)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*(s.presentation?1.18:1.35));controls.maxDistance=Math.max(40,distance*2);frameCamera(center,center.clone().add((s.view==='front'?new T.Vector3(0,0,1):s.view==='back'?new T.Vector3(0,0,-1):s.view==='side'?new T.Vector3(1,0,0):new T.Vector3(.2,.1,1).normalize()).multiplyScalar(distance)));dirty=true;}
    }else if(lastIsolate){camera.clearViewOffset();fit(s.view,amount);}
    lastIsolate=isolateKey;
   }
   controls.enableRotate=amount<.8;controls.mouseButtons.LEFT=amount<.8?T.MOUSE.ROTATE:T.MOUSE.PAN;controls.touches.ONE=amount<.8?T.TOUCH.ROTATE:T.TOUCH.PAN;ground.visible=platform.visible=ring.visible=innerRing.visible=amount<.5&&!s.isolate;markers.visible=amount>.75;controls.autoRotate=!framing&&s.rotate&&!s.reducedMotion&&amount<.4;controls.autoRotateSpeed=.65;controls.update(Math.min(dt,.2));if(controls.autoRotate)dirty=true;
   if(dirty){renderer.render(scene,camera);pacing.submitted(now);targets=[];if(amount>.45){atlas.parts.forEach((p,i)=>{if(!selectable(i))return;let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;for(let corner=0;corner<8;corner++){projected.set(p.bounds[(corner&1)?1:0][0]+data[i*4],p.bounds[(corner&2)?1:0][1]+data[i*4+1],p.bounds[(corner&4)?1:0][2]+data[i*4+2]).project(camera);const x=(projected.x+1)*el.clientWidth/2,y=(1-projected.y)*el.clientHeight/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}projected.copy(centers[i]).add(new T.Vector3(data[i*4],data[i*4+1],data[i*4+2])).project(camera);if(projected.z< -1||projected.z>1)return;targets.push({index:i,x:(projected.x+1)*el.clientWidth/2,y:(1-projected.y)*el.clientHeight/2,left,right,top,bottom});});}dirty=false;}

   if(!ready){ready=true;renderer.domElement.style.visibility='';onProgress(100);}
  };
  // Drawing each incomplete batch repeats every earlier mesh and shadow pass.
  // Keep reporting download progress, then submit the assembled reference once.
  (async()=>{
   try{
    let cursor=0;
    await Promise.all(Array.from({length:3},async()=>{while(!disposed&&cursor<atlas.chunks.length)await loadChunk(cursor++);}));
    if(!disposed)frame=requestAnimationFrame(animate);
   }catch(e){if(!disposed)onError(e instanceof Error?e.message:'Could not load the anatomy.');}
  })();
  const contextLost=(e:Event)=>{e.preventDefault();onError('The 3D session was paused by your device. Reload to continue.');};renderer.domElement.addEventListener('webglcontextlost',contextLost);
  return()=>{disposed=true;abort.abort();cancelAnimationFrame(frame);pacing.dispose();observer.disconnect();controls.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());scene.traverse(o=>{if(o instanceof T.Mesh&&!geometries.includes(o.geometry)){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});env.dispose();finish.dispose();partTexture.dispose();selectionTexture.dispose();markerGeometry.dispose();markerMaterial.dispose();hover.remove();renderer.dispose();renderer.domElement.remove();};
 },[atlas]);
 return <div className="scene" ref={host}/>;
}
