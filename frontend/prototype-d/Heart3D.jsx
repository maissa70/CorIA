// Cœur 3D procédural stylisé de la direction D (aucun modèle externe, aucun CDN).
// Chargé à la demande (React.lazy) : three.js n'est téléchargé que si la 3D s'affiche.
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { VUE_GLOBALE, ZONES } from './data.js'

// Couleurs issues exclusivement des tokens de la palette B.
const T = {
  peach500: new THREE.Color('#F2A283'),
  peach300: new THREE.Color('#F7C3AC'),
  peach700: new THREE.Color('#9E4F33'),
  slate300: new THREE.Color('#9DB2CF'),
  slate500: new THREE.Color('#5B7AA6'),
  slate600: new THREE.Color('#3A5A86'),
  mist200: new THREE.Color('#DFE6EF'),
}
const ESTOMPE = 0.72 // part de bleu brume quand une autre zone est choisie

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Battement lub-dub : période 1 s (60 bpm), amplitude ≤ 3 %. */
function battement(t) {
  const p = t % 1
  const g = (c, w) => Math.exp(-((p - c) ** 2) / (2 * w * w))
  return 1 + 0.03 * g(0.1, 0.035) + 0.018 * g(0.32, 0.045)
}

/** Part « ventricule droit » d'un point du corps ventriculaire (espace de la géométrie). */
const partDroite = (x, z) => lisse(0.05, -0.25, x - 0.35 * z)

/** Masse ventriculaire unique : effilée vers l'apex, sillon interventriculaire sculpté. */
function corpsVentriculaire() {
  const g = new THREE.SphereGeometry(1, 128, 96)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    // effilement continu (dérivée nulle à l'équateur : aucune arête), apex légèrement allongé
    if (v.y < 0) { const k = 1 - 0.58 * v.y * v.y; v.x *= k; v.z *= k; v.y *= 1 + 0.1 * v.y * v.y }
    const sillon = Math.exp(-((v.x - 0.35 * v.z + 0.1) ** 2) / 0.03) * lisse(-0.6, 0.4, v.z) * (1 - lisse(0.5, 0.9, v.y))
    const relief = 0.015 * Math.sin(3.1 * v.x + 1.3) * Math.sin(2.7 * v.y + 2.2) * Math.sin(3.3 * v.z)
    v.multiplyScalar(1 + relief - 0.03 * sillon)
    p.setXYZ(i, v.x, v.y, v.z)
  }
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
    v.multiplyScalar(1 + 0.035 * Math.sin(3.1 * v.x + graine) * Math.sin(2.7 * v.y + graine * 1.7) * Math.sin(3.3 * v.z + graine * 0.6))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

/** Vaisseau : tube aux extrémités arrondies. */
function vaisseau(points, r) {
  const courbe = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)))
  return { tube: new THREE.TubeGeometry(courbe, 96, r, 32, false), fin: courbe.getPoint(1).toArray(), r }
}

function materiau(couleur, vertexColors = false) {
  return new THREE.MeshPhysicalMaterial({
    color: vertexColors ? '#FFFFFF' : couleur, vertexColors, roughness: 0.46, metalness: 0,
    sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color('#FFFFFF'), clearcoat: 0.2, clearcoatRoughness: 0.45,
  })
}

function curseur(on) { document.body.style.cursor = on ? 'pointer' : '' }

function Coeur({ selection, onChoisir, mouvement }) {
  const groupe = useRef()
  const corps = useRef()
  const invalidate = useThree((s) => s.invalidate)
  const [survol, setSurvol] = useState(null)

  const geo = useMemo(() => ({
    corps: corpsVentriculaire(),
    od: organique(3.4),
    og: organique(4.2),
    aorte: vaisseau([[0.02, 0.35, 0.02], [0.05, 0.95, 0.05], [0.22, 1.42, 0], [0.6, 1.5, -0.2], [0.86, 1.2, -0.42], [0.92, 0.55, -0.56]], 0.14),
    pulmonaire: vaisseau([[-0.2, 0.35, 0.4], [-0.16, 0.85, 0.42], [0.08, 1.14, 0.26], [0.48, 1.18, 0.06]], 0.12),
    veine: vaisseau([[-0.86, 0.6, -0.02], [-0.86, 1.1, 0], [-0.83, 1.5, 0.02]], 0.105),
    bille: new THREE.SphereGeometry(1, 32, 24),
  }), [])
  const mat = useMemo(() => ({
    corps: materiau(null, true), od: materiau(T.peach300), og: materiau(T.peach300),
    aorte: materiau(T.slate500), pulmonaire: materiau(T.slate300), veine: materiau(T.slate600), sinus: materiau(T.peach700),
  }), [])
  useEffect(() => () => {
    Object.values(geo).forEach((g) => (g.tube ?? g).dispose?.())
    Object.values(mat).forEach((m) => m.dispose())
  }, [geo, mat])

  // Couleurs : zone choisie chaude, le reste estompé vers le bleu brume (pas de transparence).
  useEffect(() => {
    const actif = (z) => !selection || selection === z || (selection === 'sinus' && z === 'od')
    const teinte = (m, base, z) => {
      m.color.copy(base).lerp(T.mist200, actif(z) ? 0 : ESTOMPE)
      m.emissive.copy(T.peach500)
      m.emissiveIntensity = selection && (selection === z) ? 0.16 : survol === z ? 0.1 : 0
    }
    teinte(mat.od, T.peach300, 'od'); teinte(mat.og, T.peach300, 'og')
    teinte(mat.sinus, T.peach700, 'sinus'); mat.sinus.emissiveIntensity = selection === 'sinus' ? 0.6 : survol === 'sinus' ? 0.3 : 0
    ;[['aorte', T.slate500], ['pulmonaire', T.slate300], ['veine', T.slate600]].forEach(([k, c]) => teinte(mat[k], c, selection ? '—' : k))
    // corps ventriculaire : couleurs par sommet
    const p = geo.corps.attributes.position, col = geo.corps.attributes.color
    const c = new THREE.Color(), lum = new THREE.Color('#FFFFFF')
    for (let i = 0; i < p.count; i++) {
      const d = partDroite(p.getX(i), p.getZ(i))
      c.copy(T.peach500).lerp(T.peach300, d)
      const z = d > 0.5 ? 'vd' : 'vg'
      if (selection && !(selection === z)) c.lerp(T.mist200, ESTOMPE)
      if (selection === z || (!selection && survol === z)) c.lerp(lum, selection ? 0.12 : 0.08)
      col.setXYZ(i, c.r, c.g, c.b)
    }
    col.needsUpdate = true
    invalidate()
  }, [selection, survol, geo, mat, invalidate])

  useFrame(({ clock }, dt) => {
    const g = groupe.current
    if (!g) return
    g.scale.setScalar(mouvement ? battement(clock.elapsedTime) : 1)
    if (mouvement && !selection) g.rotation.y += dt * 0.12
    else if (selection) g.rotation.y += (Math.round(g.rotation.y / (2 * Math.PI)) * 2 * Math.PI - g.rotation.y) * Math.min(1, dt * 8)
  })

  const zoneCorps = (e) => { const l = corps.current.worldToLocal(e.point.clone()); return partDroite(l.x, l.z) > 0.5 ? 'vd' : 'vg' }
  const interactif = (zone) => ({
    onClick: (e) => { e.stopPropagation(); onChoisir(zone ?? zoneCorps(e)) },
    onPointerMove: (e) => { e.stopPropagation(); const z = zone ?? zoneCorps(e); if (z !== survol) setSurvol(z); curseur(true) },
    onPointerOut: () => { setSurvol(null); curseur(false) },
  })
  const vaisseauMesh = (cle, v, m) => (
    <group key={cle}>
      <mesh geometry={v.tube} material={m} />
      <mesh geometry={geo.bille} material={m} position={v.fin} scale={v.r} />
    </group>
  )

  return (
    <group ref={groupe} position={[0, -0.1, 0]}>
      <mesh ref={corps} geometry={geo.corps} material={mat.corps} position={[0.08, -0.28, 0.05]} rotation={[0.12, 0.1, 0.42]} scale={[0.98, 1.2, 0.86]} {...interactif(null)} />
      <mesh geometry={geo.od} material={mat.od} position={[-0.74, 0.46, 0.06]} scale={[0.48, 0.5, 0.46]} {...interactif('od')} />
      <mesh geometry={geo.og} material={mat.og} position={[0.46, 0.62, -0.44]} scale={[0.44, 0.38, 0.4]} {...interactif('og')} />
      {vaisseauMesh('aorte', geo.aorte, mat.aorte)}
      {vaisseauMesh('pulmonaire', geo.pulmonaire, mat.pulmonaire)}
      {vaisseauMesh('veine', geo.veine, mat.veine)}
      <mesh geometry={geo.bille} material={mat.sinus} position={[-0.64, 0.88, 0.3]} scale={0.075} {...interactif('sinus')} />
    </group>
  )
}

/** Transition de caméra douce (520 ms) vers la zone choisie ou la vue d'ensemble. */
function Camera({ selection }) {
  const { camera, controls, invalidate } = useThree()
  const anim = useRef(null)
  useEffect(() => {
    const z = ZONES.find((x) => x.id === selection) ?? VUE_GLOBALE
    anim.current = {
      t0: performance.now(), duree: 520,
      dePos: camera.position.clone(),
      // recul de 45 % pour que la zone choisie reste entière dans le cadre
      versPos: selection ? new THREE.Vector3(...z.camera).sub(new THREE.Vector3(...z.cible)).multiplyScalar(1.45).add(new THREE.Vector3(...z.cible)) : new THREE.Vector3(...z.camera),
      deCible: controls ? controls.target.clone() : new THREE.Vector3(...VUE_GLOBALE.cible), versCible: new THREE.Vector3(...z.cible),
    }
    invalidate()
  }, [selection, camera, controls, invalidate])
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

export default function Heart3D({ selection, onChoisir, actif, mouvement, leger, onPret }) {
  const frameloop = !actif ? 'never' : mouvement ? 'always' : 'demand'
  useEffect(() => () => curseur(false), [])
  return (
    <Canvas className="coeur-canvas" aria-hidden="true" frameloop={frameloop} dpr={leger ? 1 : [1, 2]}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      camera={{ position: VUE_GLOBALE.camera, fov: 30 }}
      onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); requestAnimationFrame(() => onPret?.()) }}
      onPointerMissed={() => selection && onChoisir(null)}>
      <hemisphereLight args={['#EDF2F7', '#F7C3AC', 0.85]} />
      <directionalLight position={[3, 4, 5]} intensity={1.35} />
      <directionalLight position={[-4, 2, -4]} intensity={0.6} color="#C9D4E1" />
      <directionalLight position={[0, -2, 4]} intensity={0.35} color="#FCEBE2" />
      {!leger && (
        <Environment resolution={64} frames={1}>
          <Lightformer intensity={1.1} position={[0, 4, 3]} scale={[6, 2, 1]} color="#FFFFFF" />
          <Lightformer intensity={0.5} position={[-4, 0, 2]} scale={[2, 4, 1]} color="#EDF2F7" />
          <Lightformer intensity={0.45} position={[4, -1, -2]} scale={[2, 4, 1]} color="#FCEBE2" />
        </Environment>
      )}
      <Coeur selection={selection} onChoisir={onChoisir} mouvement={mouvement} />
      {!leger && <ContactShadows position={[0, -1.75, 0]} opacity={0.2} scale={5} blur={2.8} far={2.5} frames={1} color="#15243A" />}
      <OrbitControls makeDefault enableZoom={false} enablePan={false} minPolarAngle={Math.PI * 0.25} maxPolarAngle={Math.PI * 0.72} rotateSpeed={0.6} />
      <Camera selection={selection} />
    </Canvas>
  )
}
