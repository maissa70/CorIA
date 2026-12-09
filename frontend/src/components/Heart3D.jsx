// Cœur anatomique 3D procédural (aucun modèle externe : aucune question de licence, aucun CDN).
// Chargé à la demande (React.lazy) : three.js n'est téléchargé que si la 3D s'affiche.
import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { VUE_GLOBALE, ZONES } from '../lib/coeur.js'

const C = {
  bleuNuit: new THREE.Color('#1E3A8A'),
  bleuProfond: new THREE.Color('#2747B8'),
  electrique: new THREE.Color('#3B82F6'),
  rose: new THREE.Color('#D98AB8'),
  roseClair: new THREE.Color('#EBB3D3'),
  mauve: new THREE.Color('#9C86E0'),
  cyan: new THREE.Color('#67DDF5'),
  estompe: new THREE.Color('#A9BCE6'),
}
const ESTOMPE = 0.6

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Battement lub-dub sur la période réelle (s), amplitude ≤ 3 %. */
function battement(t, periode) {
  const p = (t % periode) / periode
  const g = (c, w) => Math.exp(-((p - c) ** 2) / (2 * w * w))
  return 1 + 0.03 * g(0.1, 0.035) + 0.018 * g(0.32, 0.045)
}

/** Déformation de la sphère unité en masse ventriculaire (effilée vers l'apex, sillon interventriculaire). */
function deformer(v) {
  if (v.y < 0) { const k = 1 - 0.58 * v.y * v.y; v.x *= k; v.z *= k; v.y *= 1 + 0.1 * v.y * v.y }
  const sillon = Math.exp(-((v.x - 0.35 * v.z + 0.1) ** 2) / 0.03) * lisse(-0.6, 0.4, v.z) * (1 - lisse(0.5, 0.9, v.y))
  const relief = 0.015 * Math.sin(3.1 * v.x + 1.3) * Math.sin(2.7 * v.y + 2.2) * Math.sin(3.3 * v.z)
  return v.multiplyScalar(1 + relief - 0.03 * sillon)
}
const partDroite = (x, z) => lisse(0.05, -0.25, x - 0.35 * z)

function corpsVentriculaire() {
  const g = new THREE.SphereGeometry(1, 128, 96)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); deformer(v); p.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals()
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3))
  return g
}

function organique(graine) {
  const g = new THREE.SphereGeometry(1, 72, 48)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    v.multiplyScalar(1 + 0.04 * Math.sin(3.1 * v.x + graine) * Math.sin(2.7 * v.y + graine * 1.7) * Math.sin(3.3 * v.z + graine * 0.6))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

function vaisseau(points, r) {
  const courbe = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)))
  return { tube: new THREE.TubeGeometry(courbe, 96, r, 28, false), fin: courbe.getPoint(1).toArray(), r }
}

/** Coronaire : courbe posée sur la surface déformée, légèrement en relief. */
function coronaire(directions, r = 0.022) {
  const pts = directions.map((d) => deformer(new THREE.Vector3(...d).normalize()).multiplyScalar(1.012))
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, r, 10, false)
}

function materiau(couleur, vertexColors = false) {
  return new THREE.MeshPhysicalMaterial({
    color: vertexColors ? '#FFFFFF' : couleur, vertexColors, roughness: 0.38, metalness: 0.05,
    sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color('#BFDBFE'), clearcoat: 0.45, clearcoatRoughness: 0.3,
    emissive: new THREE.Color('#1D4ED8'), emissiveIntensity: 0.08,
  })
}

/** Halo de Fresnel (bord lumineux), additif. */
function materiauHalo(couleur, force = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(couleur) }, f: { value: force } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 c; uniform float f; varying vec3 vN; varying vec3 vV;
      void main(){ float k = pow(1.0 - abs(dot(vN, vV)), 2.6) * f; gl_FragColor = vec4(c * k, k); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
}

function textureAnneaux() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const x = c.getContext('2d')
  const g = x.createRadialGradient(256, 256, 0, 256, 256, 256)
  g.addColorStop(0, 'rgba(103,221,245,0.55)')
  g.addColorStop(0.45, 'rgba(59,130,246,0.22)')
  g.addColorStop(1, 'rgba(59,130,246,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 512, 512)
  x.strokeStyle = 'rgba(160,235,255,0.9)'
  ;[70, 120, 170, 215].forEach((r, i) => { x.lineWidth = i === 3 ? 4 : 2; x.globalAlpha = 0.9 - i * 0.15; x.beginPath(); x.arc(256, 256, r, 0, Math.PI * 2); x.stroke() })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function texturePoint() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(160,230,255,0.8)')
  g.addColorStop(1, 'rgba(160,230,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

function curseur(on) { document.body.style.cursor = on ? 'pointer' : '' }

function Coeur({ selection, onChoisir, mouvement, periode }) {
  const groupe = useRef()
  const corps = useRef()
  const invalidate = useThree((s) => s.invalidate)
  const [survol, setSurvol] = useState(null)
  const apparition = useRef(0)

  const geo = useMemo(() => ({
    corps: corpsVentriculaire(),
    od: organique(3.4),
    og: organique(4.2),
    aorte: vaisseau([[0.02, 0.35, 0.02], [0.05, 0.95, 0.05], [0.22, 1.42, 0], [0.6, 1.5, -0.2], [0.86, 1.2, -0.42], [0.92, 0.55, -0.56]], 0.15),
    tronc: vaisseau([[0.2, 1.45, -0.05], [0.18, 1.85, -0.02]], 0.06),
    carotide: vaisseau([[0.42, 1.52, -0.12], [0.45, 1.95, -0.1]], 0.055),
    subclaviere: vaisseau([[0.64, 1.46, -0.24], [0.74, 1.86, -0.26]], 0.055),
    pulmonaire: vaisseau([[-0.2, 0.35, 0.4], [-0.16, 0.85, 0.42], [0.08, 1.14, 0.26], [0.48, 1.18, 0.06]], 0.13),
    veine: vaisseau([[-0.86, 0.6, -0.02], [-0.86, 1.1, 0], [-0.83, 1.55, 0.02]], 0.11),
    bille: new THREE.SphereGeometry(1, 32, 24),
    coro: [
      coronaire([[-0.05, 0.75, 0.65], [0.0, 0.4, 0.92], [0.08, 0.0, 0.98], [0.16, -0.45, 0.88], [0.15, -0.8, 0.55]]),
      coronaire([[0.0, 0.4, 0.92], [0.35, 0.3, 0.86], [0.7, 0.15, 0.68], [0.9, -0.2, 0.35]], 0.016),
      coronaire([[-0.55, 0.7, 0.45], [-0.85, 0.35, 0.38], [-0.95, -0.05, 0.25], [-0.8, -0.5, 0.2]], 0.018),
      coronaire([[0.6, 0.65, -0.4], [0.85, 0.3, -0.42], [0.92, -0.15, -0.3], [0.75, -0.55, -0.25]], 0.017),
    ],
  }), [])
  const mat = useMemo(() => ({
    corps: materiau(null, true),
    od: materiau(C.rose), og: materiau(C.mauve),
    aorte: materiau(C.bleuProfond), pulmonaire: materiau(C.electrique), veine: materiau(C.bleuNuit),
    coroCyan: new THREE.MeshStandardMaterial({ color: '#BFF4FF', emissive: C.cyan, emissiveIntensity: 1.3, roughness: 0.4 }),
    coroRose: new THREE.MeshStandardMaterial({ color: '#FBD5E8', emissive: new THREE.Color('#F08DBF'), emissiveIntensity: 0.9, roughness: 0.4 }),
    halo: materiauHalo('#67DDF5', 1.15),
  }), [])
  useEffect(() => () => {
    Object.values(geo).flat().forEach((g) => (g.tube ?? g).dispose?.())
    Object.values(mat).forEach((m) => m.dispose())
  }, [geo, mat])

  // Couleurs : zone choisie lumineuse, le reste estompé vers un bleu doux (jamais transparent).
  useEffect(() => {
    const actif = (z) => !selection || selection === z
    const teinte = (m, base, z) => {
      m.color.copy(base).lerp(C.estompe, actif(z) ? 0 : ESTOMPE)
      m.emissive.copy(selection === z || survol === z ? C.cyan : C.electrique)
      m.emissiveIntensity = selection === z ? 0.32 : survol === z ? 0.22 : 0.08
    }
    teinte(mat.od, C.rose, 'od'); teinte(mat.og, C.mauve, 'og'); teinte(mat.aorte, C.bleuProfond, 'aorte')
    teinte(mat.pulmonaire, C.electrique, selection ? '—' : 'pulmonaire'); teinte(mat.veine, C.bleuNuit, selection ? '—' : 'veine')
    const p = geo.corps.attributes.position, col = geo.corps.attributes.color
    const c = new THREE.Color(), lum = new THREE.Color('#E0F2FE')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z0 = p.getZ(i)
      const d = partDroite(x, z0)
      // ventricule gauche plus profond, ventricule droit plus électrique, base rosée près des oreillettes
      c.copy(C.bleuProfond).lerp(C.electrique, 0.35 + 0.4 * d)
      c.lerp(C.bleuNuit, lisse(0.1, -1.1, y) * 0.55)
      c.lerp(C.roseClair, lisse(0.25, 0.95, y) * 0.45 + 0.12 * Math.max(0, Math.sin(4 * x + 2 * z0)))
      const zone = d > 0.5 ? 'vd' : 'vg'
      if (selection && selection !== zone) c.lerp(C.estompe, ESTOMPE)
      if (selection === zone || (!selection && survol === zone)) c.lerp(lum, selection ? 0.22 : 0.14)
      col.setXYZ(i, c.r, c.g, c.b)
    }
    col.needsUpdate = true
    mat.corps.emissiveIntensity = survol === 'vg' || survol === 'vd' ? 0.16 : 0.08
    invalidate()
  }, [selection, survol, geo, mat, invalidate])

  useFrame(({ clock }, dt) => {
    const g = groupe.current
    if (!g) return
    apparition.current = Math.min(1, apparition.current + dt / 0.9)
    const entree = 0.86 + 0.14 * ease(apparition.current)
    const b = mouvement ? battement(clock.elapsedTime, periode) : 1
    g.scale.setScalar(entree * b)
    if (mouvement && !selection) g.rotation.y += dt * 0.14
    else if (selection) g.rotation.y += (Math.round(g.rotation.y / (2 * Math.PI)) * 2 * Math.PI - g.rotation.y) * Math.min(1, dt * 8)
    mat.halo.uniforms.f.value = 1.05 + 12 * (b - 1)
    if (apparition.current < 1) invalidate()
  })

  const zoneCorps = (e) => { const l = corps.current.worldToLocal(e.point.clone()); return partDroite(l.x, l.z) > 0.5 ? 'vd' : 'vg' }
  const interactif = (zone) => ({
    onClick: (e) => { e.stopPropagation(); onChoisir(zone ?? zoneCorps(e)) },
    onPointerMove: (e) => { e.stopPropagation(); const z = zone ?? zoneCorps(e); if (z !== survol) setSurvol(z); curseur(true) },
    onPointerOut: () => { setSurvol(null); curseur(false) },
  })
  const vaisseauMesh = (cle, v, m, props = {}) => (
    <group key={cle} {...props}>
      <mesh geometry={v.tube} material={m} />
      <mesh geometry={geo.bille} material={m} position={v.fin} scale={v.r} />
    </group>
  )

  return (
    <group ref={groupe} position={[0, -0.05, 0]}>
      <group position={[0.08, -0.28, 0.05]} rotation={[0.12, 0.1, 0.42]} scale={[0.98, 1.2, 0.86]}>
        <mesh ref={corps} geometry={geo.corps} material={mat.corps} {...interactif(null)} />
        <mesh geometry={geo.corps} material={mat.halo} scale={1.035} />
        {geo.coro.map((g, i) => <mesh key={i} geometry={g} material={i % 2 ? mat.coroRose : mat.coroCyan} />)}
      </group>
      <mesh geometry={geo.od} material={mat.od} position={[-0.74, 0.46, 0.06]} scale={[0.48, 0.5, 0.46]} {...interactif('od')} />
      <mesh geometry={geo.og} material={mat.og} position={[0.46, 0.62, -0.44]} scale={[0.44, 0.38, 0.4]} {...interactif('og')} />
      {vaisseauMesh('aorte', geo.aorte, mat.aorte, interactif('aorte'))}
      {vaisseauMesh('tronc', geo.tronc, mat.aorte, interactif('aorte'))}
      {vaisseauMesh('carotide', geo.carotide, mat.aorte, interactif('aorte'))}
      {vaisseauMesh('subclaviere', geo.subclaviere, mat.aorte, interactif('aorte'))}
      {vaisseauMesh('pulmonaire', geo.pulmonaire, mat.pulmonaire)}
      {vaisseauMesh('veine', geo.veine, mat.veine)}
    </group>
  )
}

/** Socle holographique, anneaux orbitaux et particules discrètes. */
function Hologramme({ mouvement, leger }) {
  const anneaux = useRef()
  const orbites = useRef()
  const particules = useRef()
  const res = useMemo(() => {
    const n = leger ? 60 : 140
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 1.3 + Math.random() * 1.6
      pos.set([Math.cos(a) * r, -1.8 + Math.random() * 3.8, Math.sin(a) * r], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return {
      tex: textureAnneaux(), point: texturePoint(), particules: g,
      anneau: new THREE.TorusGeometry(1.55, 0.012, 8, 160), orbite: new THREE.TorusGeometry(2.05, 0.008, 8, 200),
      socle: new THREE.CylinderGeometry(1.35, 1.6, 0.22, 96, 1, true), dessus: new THREE.CircleGeometry(1.35, 96),
      matAnneau: new THREE.MeshBasicMaterial({ color: '#67DDF5', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
      matOrbite: new THREE.MeshBasicMaterial({ color: '#93C5FD', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    }
  }, [leger])
  useEffect(() => () => { Object.values(res).forEach((r) => r.dispose?.()) }, [res])
  useFrame((_, dt) => {
    if (!mouvement) return
    if (anneaux.current) anneaux.current.rotation.z += dt * 0.25
    if (orbites.current) { orbites.current.children[0].rotation.z += dt * 0.18; orbites.current.children[1].rotation.z -= dt * 0.12 }
    const p = particules.current?.geometry.attributes.position
    if (p) {
      for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * 0.12; if (y > 2.1) y = -1.8; p.setY(i, y) }
      p.needsUpdate = true
    }
  })
  return (
    <group>
      <group position={[0, -1.98, 0]}>
        <mesh geometry={res.socle}>
          <meshStandardMaterial color="#0B1B3D" metalness={0.7} roughness={0.25} emissive="#1D4ED8" emissiveIntensity={0.35} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={res.dessus} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.112, 0]}>
          <meshStandardMaterial color="#10264F" metalness={0.6} roughness={0.3} emissive="#2563EB" emissiveIntensity={0.25} />
        </mesh>
        <mesh ref={anneaux} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.125, 0]}>
          <planeGeometry args={[3.4, 3.4]} />
          <meshBasicMaterial map={res.tex} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh geometry={res.anneau} material={res.matAnneau} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]} />
        <mesh geometry={res.anneau} material={res.matOrbite} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.11, 0]} scale={1.03} />
      </group>
      <group ref={orbites} position={[0, 0.05, 0]}>
        <mesh geometry={res.orbite} material={res.matOrbite} rotation={[Math.PI / 2.25, 0.2, 0]} />
        <mesh geometry={res.orbite} material={res.matOrbite} rotation={[Math.PI / 1.85, -0.35, 0]} scale={0.92} />
      </group>
      <points ref={particules} geometry={res.particules}>
        <pointsMaterial map={res.point} size={leger ? 0.06 : 0.05} sizeAttenuation transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} color="#BFEFFF" />
      </points>
    </group>
  )
}

/** Transition de caméra douce (520 ms) vers la zone choisie ou la vue d'ensemble, avec zoom léger. */
function Camera({ selection, zoom }) {
  const { camera, controls, invalidate } = useThree()
  const anim = useRef(null)
  useEffect(() => {
    const z = ZONES.find((x) => x.id === selection) ?? VUE_GLOBALE
    const cible = new THREE.Vector3(...z.cible)
    const pos = new THREE.Vector3(...z.camera).sub(cible).multiplyScalar((selection ? 1.4 : 1) / zoom).add(cible)
    anim.current = { t0: performance.now(), duree: 520, dePos: camera.position.clone(), versPos: pos, deCible: controls ? controls.target.clone() : cible.clone(), versCible: cible }
    invalidate()
  }, [selection, zoom, camera, controls, invalidate])
  useFrame(() => {
    const a = anim.current
    if (!a) return
    const k = ease(Math.min(1, (performance.now() - a.t0) / a.duree))
    camera.position.lerpVectors(a.dePos, a.versPos, k)
    if (controls) { controls.target.lerpVectors(a.deCible, a.versCible, k); controls.update() } else camera.lookAt(a.versCible)
    if (k < 1) invalidate(); else anim.current = null
  })
  return null
}

export default function Heart3D({ selection = null, onChoisir = () => {}, actif = true, mouvement = true, leger = false, zoom = 1, bpm = 60, onPret }) {
  const frameloop = !actif ? 'never' : mouvement ? 'always' : 'demand'
  const periode = 60 / Math.min(180, Math.max(35, bpm || 60))
  useEffect(() => () => curseur(false), [])
  return (
    <Canvas aria-hidden="true" frameloop={frameloop} dpr={leger ? 1 : [1, 2]}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: false }}
      camera={{ position: VUE_GLOBALE.camera, fov: 32 }}
      onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); requestAnimationFrame(() => onPret?.()) }}
      onPointerMissed={() => selection && onChoisir(null)}>
      <hemisphereLight args={['#DBEAFE', '#10264F', 0.75]} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} color="#FFFFFF" />
      <directionalLight position={[-4, 1.5, -3]} intensity={1.4} color="#67DDF5" />
      <directionalLight position={[4, -1, -3]} intensity={0.9} color="#F0A2C8" />
      <pointLight position={[0, -1.6, 0.6]} intensity={2.2} distance={4} color="#3B82F6" />
      {!leger && (
        <Environment resolution={64} frames={1}>
          <Lightformer intensity={1.2} position={[0, 4, 3]} scale={[6, 2, 1]} color="#FFFFFF" />
          <Lightformer intensity={0.8} position={[-4, 0, 2]} scale={[2, 4, 1]} color="#67DDF5" />
          <Lightformer intensity={0.6} position={[4, -1, -2]} scale={[2, 4, 1]} color="#F0A2C8" />
        </Environment>
      )}
      <Coeur selection={selection} onChoisir={onChoisir} mouvement={mouvement} periode={periode} />
      <Hologramme mouvement={mouvement} leger={leger} />
      <OrbitControls makeDefault enableZoom={false} enablePan={false} minPolarAngle={Math.PI * 0.28} maxPolarAngle={Math.PI * 0.62} rotateSpeed={0.6} />
      <Camera selection={selection} zoom={zoom} />
    </Canvas>
  )
}
