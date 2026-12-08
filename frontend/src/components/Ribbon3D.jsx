// Vue 3D facultative : « ruban » des 12 dérivations, coloré par la carte d'attribution.
// Elle ne remplace jamais la vue 2D, qui reste la référence.
import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'

function Lignes({ signal, carte }) {
  const objets = useMemo(() => {
    const max = Math.max(1e-9, ...carte ? carte.flat() : [1])
    const c = new THREE.Color()
    return signal.map((lead, l) => {
      const pos = []
      const cols = []
      for (let i = 0; i < lead.length; i += 2) {
        pos.push(i / 100 - 5, Math.max(-2, Math.min(2, lead[i])) * 0.6, (l - 5.5) * 0.55)
        const v = carte ? Math.min(1, carte[l][i] / max * 3) : 0
        c.setHSL(0.6 - 0.6 * v, 0.8, 0.5)
        cols.push(c.r, c.g, c.b)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
      return new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true }))
    })
  }, [signal, carte])
  return objets.map((o, i) => <primitive key={i} object={o} />)
}

export default function Ribbon3D({ signal, carte }) {
  return (
    <div role="img" aria-label="Vue 3D facultative des 12 dérivations ; la couleur chaude indique les zones qui ont influencé le modèle. La vue 2D reste la référence." style={{ height: 420 }}>
      <Canvas camera={{ position: [0, 4, 9], fov: 45 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#0b1520']} />
        <Lignes signal={signal} carte={carte} />
        <OrbitControls enablePan={false} />
      </Canvas>
    </div>
  )
}
