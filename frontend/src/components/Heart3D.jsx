// Cœur 3D procédural (aucun modèle externe, donc aucune question de licence).
// Chargé en différé : ce module et three.js ne sont téléchargés que si la 3D est affichée.
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

function geometrieCoeur() {
  const s = new THREE.Shape()
  s.moveTo(0, 0.5)
  s.bezierCurveTo(0, 0.8, -0.45, 1.05, -0.8, 0.8)
  s.bezierCurveTo(-1.2, 0.5, -1.05, -0.05, -0.6, -0.45)
  s.bezierCurveTo(-0.35, -0.7, -0.1, -0.85, 0, -1.1)
  s.bezierCurveTo(0.1, -0.85, 0.35, -0.7, 0.6, -0.45)
  s.bezierCurveTo(1.05, -0.05, 1.2, 0.5, 0.8, 0.8)
  s.bezierCurveTo(0.45, 1.05, 0, 0.8, 0, 0.5)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: true, bevelSegments: 10, bevelSize: 0.28, bevelThickness: 0.3, curveSegments: 48 })
  g.center()
  return g
}

/** Battement « lub-dub » synchronisé sur la période du tracé ECG (secondes). */
function echelle(t, periode) {
  const p = (t % periode) / periode
  const pulse = (c, w) => Math.exp(-((p - c) ** 2) / (2 * w * w))
  return 1 + 0.07 * pulse(0.12, 0.035) + 0.04 * pulse(0.3, 0.04)
}

function Coeur({ periode, couleurs }) {
  const ref = useRef()
  const geo = useMemo(geometrieCoeur, [])
  const materiau = useMemo(() => {
    if (!couleurs) return new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.35, metalness: 0.15 })
    // Carte d'attribution projetée : intensité par hauteur (facultatif, illustratif)
    const pos = geo.attributes.position
    const cols = new Float32Array(pos.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const y = (pos.getY(i) + 1.2) / 2.4
      const k = Math.min(couleurs.length - 1, Math.max(0, Math.floor(y * couleurs.length)))
      c.setHSL(0.6 - 0.6 * couleurs[k], 0.85, 0.45)
      cols.set([c.r, c.g, c.b], i * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3))
    return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })
  }, [geo, couleurs])
  useFrame(({ clock }) => {
    const k = echelle(clock.getElapsedTime(), periode)
    ref.current.scale.setScalar(k)
  })
  return <mesh ref={ref} geometry={geo} material={materiau} rotation={[Math.PI, 0, 0]} />
}

export default function Heart3D({ periode = 1, couleurs = null, label = 'Cœur en 3D qui bat au rythme du tracé ECG. Faites-le tourner à la souris ou au doigt.' }) {
  return (
    <div role="img" aria-label={label} style={{ width: '100%', height: '100%' }}>
      <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0, 4.2], fov: 40 }} gl={{ antialias: true, powerPreference: 'low-power' }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4, 5]} intensity={1.4} />
        <directionalLight position={[-4, -2, -3]} intensity={0.5} color="#7cc0ff" />
        <Coeur periode={periode} couleurs={couleurs} />
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={1.2} />
      </Canvas>
    </div>
  )
}
