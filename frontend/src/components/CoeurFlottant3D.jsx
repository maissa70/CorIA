import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/*
 * Cœur de l'accueil en Three.js, sans cadre : fond transparent, il flotte sur le fond de la page.
 * L'illustration détourée est posée sur un maillage en relief (profondeur tirée de sa silhouette) :
 * ses couleurs restent exactement celles de l'image, la rotation lente lui donne du volume.
 * Autour : anneaux holographiques, halo pulsé, particules, socle circulaire avec faisceau.
 * Chargé à la demande : jamais en Lecture facile, avec « réduire les animations » ou sans WebGL.
 */

const CYAN = 0x4fd8f5
const BLEU = 0x2563eb

function texteDegradeRadial(stops, taille = 256) {
  const c = document.createElement('canvas')
  c.width = c.height = taille
  const g = c.getContext('2d')
  const d = g.createRadialGradient(taille / 2, taille / 2, 0, taille / 2, taille / 2, taille / 2)
  stops.forEach(([o, col]) => d.addColorStop(o, col))
  g.fillStyle = d
  g.fillRect(0, 0, taille, taille)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Dégradé le long d'un anneau : une traînée lumineuse qui s'estompe (effet comète). */
function texteTrainee() {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 4
  const g = c.getContext('2d')
  const d = g.createLinearGradient(0, 0, 512, 0)
  d.addColorStop(0, 'rgba(255,255,255,0.10)')
  d.addColorStop(0.55, 'rgba(255,255,255,0.35)')
  d.addColorStop(0.92, 'rgba(255,255,255,1)')
  d.addColorStop(1, 'rgba(255,255,255,0.12)')
  g.fillStyle = d
  g.fillRect(0, 0, 512, 4)
  return new THREE.CanvasTexture(c)
}

/** Faisceau vertical du socle : opaque en bas, transparent en haut. */
function texteFaisceau() {
  const c = document.createElement('canvas')
  c.width = 4; c.height = 256
  const g = c.getContext('2d')
  const d = g.createLinearGradient(0, 0, 0, 256)
  d.addColorStop(0, 'rgba(255,255,255,0)')
  d.addColorStop(0.7, 'rgba(255,255,255,0.35)')
  d.addColorStop(1, 'rgba(255,255,255,0.9)')
  g.fillStyle = d
  g.fillRect(0, 0, 4, 256)
  return new THREE.CanvasTexture(c)
}

/** Carte de profondeur douce tirée de l'alpha de l'image (flou séparable répété). */
function profondeurDepuisAlpha(img, l, h) {
  const c = document.createElement('canvas')
  c.width = l; c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(img, 0, 0, l, h)
  const px = g.getImageData(0, 0, l, h).data
  let a = new Float32Array(l * h)
  for (let i = 0; i < l * h; i++) a[i] = px[i * 4 + 3] / 255
  const flou = (src, r) => {
    const tmp = new Float32Array(l * h), out = new Float32Array(l * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      let s = 0, n = 0
      for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < l) { s += src[y * l + xx]; n++ } }
      tmp[y * l + x] = s / n
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      let s = 0, n = 0
      for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += tmp[yy * l + x]; n++ } }
      out[y * l + x] = s / n
    }
    return out
  }
  for (let i = 0; i < 3; i++) a = flou(a, 5)
  // Profondeur nulle sur le contour (le flou y vaut ~0,5), bombée au centre des masses :
  // pas de « mur » au bord de la silhouette, donc pas de texture étirée quand le cœur tourne.
  for (let i = 0; i < l * h; i++) {
    const d = Math.max(0, (a[i] - 0.5) * 2)
    a[i] = d * d * (3 - 2 * d)
  }
  return { carte: a, l, h }
}

/** Battement « lub-dub » sur une période donnée (0 → 1). */
function battement(t, periode) {
  const p = (t % periode) / periode
  return Math.exp(-(((p - 0.06) / 0.05) ** 2)) + 0.55 * Math.exp(-(((p - 0.3) / 0.06) ** 2))
}

export default function CoeurFlottant3D({ src, ratio, bpm = 60, onPret, onErreur }) {
  const ref = useRef(null)
  const rappels = useRef({ onPret, onErreur })
  rappels.current = { onPret, onErreur }

  useEffect(() => {
    const hote = ref.current
    if (!hote) return undefined
    // Un canvas neuf à chaque montage : un contexte WebGL libéré ne peut pas être réutilisé.
    const canvas = document.createElement('canvas')
    canvas.className = 'coeur-libre-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    hote.appendChild(canvas)
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
    } catch {
      canvas.remove()
      rappels.current.onErreur?.()
      return undefined
    }
    renderer.setClearColor(0x000000, 0)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
    camera.position.set(0, 0.25, 10.4)

    const jetables = []
    const garder = (...o) => { jetables.push(...o); return o[0] }

    const monde = new THREE.Group()
    scene.add(monde)

    // ---- Halo derrière le cœur ----
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: garder(texteDegradeRadial([[0, 'rgba(96,165,250,0.55)'], [0.35, 'rgba(79,216,245,0.22)'], [1, 'rgba(79,216,245,0)']])),
      transparent: true, depthWrite: false,
    }))
    garder(halo.material)
    halo.scale.set(5.2, 5.2, 1)
    halo.position.set(0, 0.45, -1.2)
    halo.renderOrder = 0
    monde.add(halo)

    // ---- Cœur (maillage en relief) ----
    const hauteur = 3.35
    const largeur = hauteur * ratio
    const coeur = new THREE.Group()
    coeur.position.y = 0.45
    monde.add(coeur)
    const matCoeur = garder(new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.06, toneMapped: false }))
    let geoCoeur = null

    // ---- Anneaux holographiques ----
    const trainee = garder(texteTrainee())
    trainee.wrapS = THREE.RepeatWrapping
    const point = garder(texteDegradeRadial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(160,240,255,0.9)'], [1, 'rgba(79,216,245,0)']], 64))
    const anneaux = [
      { r: 1.95, y: -0.55, incl: 0.2, v: 0.42, op: 0.95 },
      { r: 2.25, y: 0.35, incl: -0.14, v: -0.3, op: 0.75 },
      { r: 1.7, y: 1.2, incl: 0.1, v: 0.55, op: 0.6 },
    ].map((a) => {
      const geo = garder(new THREE.TorusGeometry(a.r, 0.014, 8, 240))
      const mat = garder(new THREE.MeshBasicMaterial({ color: CYAN, map: trainee, alphaMap: trainee, transparent: true, opacity: a.op, depthWrite: false, toneMapped: false }))
      const m = new THREE.Mesh(geo, mat)
      const pivot = new THREE.Group()
      pivot.position.y = a.y
      pivot.rotation.x = Math.PI / 2 - 0.22
      pivot.rotation.y = a.incl
      m.renderOrder = 2
      pivot.add(m)
      // Petite lueur qui court sur l'anneau, en tête de la traînée.
      const etincelle = new THREE.Sprite(garder(new THREE.SpriteMaterial({ map: point, color: 0xbff4ff, transparent: true, depthWrite: false })))
      etincelle.scale.set(0.22, 0.22, 1)
      etincelle.position.set(a.r, 0, 0)
      etincelle.renderOrder = 3
      m.add(etincelle)
      monde.add(pivot)
      return { ...a, m }
    })

    // ---- Particules ----
    const N = 170
    const pos = new Float32Array(N * 3)
    const vit = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const ang = Math.random() * Math.PI * 2, rr = 0.9 + Math.random() * 2.2
      pos[i * 3] = Math.cos(ang) * rr
      pos[i * 3 + 1] = -2.2 + Math.random() * 4.8
      pos[i * 3 + 2] = Math.sin(ang) * rr
      vit[i] = 0.08 + Math.random() * 0.22
    }
    const geoPart = garder(new THREE.BufferGeometry())
    geoPart.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const particules = new THREE.Points(geoPart, garder(new THREE.PointsMaterial({
      map: point, color: 0x67ddf5, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true,
    })))
    particules.renderOrder = 4
    monde.add(particules)

    // ---- Socle holographique ----
    const socle = new THREE.Group()
    socle.position.y = -1.95
    monde.add(socle)
    const plat = (geo, mat) => { const m = new THREE.Mesh(garder(geo), garder(mat)); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; socle.add(m); return m }
    plat(new THREE.CircleGeometry(1.75, 96), new THREE.MeshBasicMaterial({
      map: garder(texteDegradeRadial([[0, 'rgba(160,240,255,0.95)'], [0.3, 'rgba(79,216,245,0.55)'], [0.75, 'rgba(37,99,235,0.25)'], [1, 'rgba(37,99,235,0)']])),
      transparent: true, depthWrite: false, toneMapped: false,
    }))
    const cercles = [0.55, 0.9, 1.25, 1.55].map((r, i) => plat(
      new THREE.RingGeometry(r, r + (i === 3 ? 0.05 : 0.025), 160),
      new THREE.MeshBasicMaterial({ color: i % 2 ? BLEU : CYAN, transparent: true, opacity: 0.85 - i * 0.12, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    ))
    // Tranche du socle
    const tranche = new THREE.Mesh(
      garder(new THREE.CylinderGeometry(1.6, 1.72, 0.16, 96, 1, true)),
      garder(new THREE.MeshBasicMaterial({ color: 0x1d4ed8, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })),
    )
    tranche.position.y = -0.09
    socle.add(tranche)
    // Onde qui part du socle à chaque battement
    const onde = plat(new THREE.RingGeometry(0.98, 1.02, 160), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }))
    // Faisceau de lumière
    const faisceau = new THREE.Mesh(
      garder(new THREE.CylinderGeometry(1.05, 1.45, 2.9, 96, 1, true)),
      garder(new THREE.MeshBasicMaterial({ color: CYAN, alphaMap: garder(texteFaisceau()), transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })),
    )
    faisceau.position.y = 1.45
    faisceau.renderOrder = 0
    socle.add(faisceau)

    // ---- Chargement de l'illustration ----
    let annule = false
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (annule) return
      const tex = garder(new THREE.Texture(img))
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      tex.needsUpdate = true
      matCoeur.map = tex
      matCoeur.needsUpdate = true
      const sx = 90, sy = Math.round(90 / ratio)
      geoCoeur = garder(new THREE.PlaneGeometry(largeur, hauteur, sx, sy))
      const { carte, l, h } = profondeurDepuisAlpha(img, 120, Math.round(120 / ratio))
      const p = geoCoeur.attributes.position, uv = geoCoeur.attributes.uv
      for (let i = 0; i < p.count; i++) {
        const u = uv.getX(i), v = 1 - uv.getY(i)
        const x = Math.min(l - 1, Math.round(u * (l - 1))), y = Math.min(h - 1, Math.round(v * (h - 1)))
        p.setZ(i, carte[y * l + x] * 0.55)
      }
      p.needsUpdate = true
      const mesh = new THREE.Mesh(geoCoeur, matCoeur)
      mesh.renderOrder = 1
      coeur.add(mesh)
      rendre(performance.now())
      rappels.current.onPret?.()
    }
    img.onerror = () => rappels.current.onErreur?.()
    img.src = src

    // ---- Taille ----
    const taille = () => {
      const l = canvas.clientWidth, h = canvas.clientHeight
      if (!l || !h) return
      renderer.setSize(l, h, false)
      camera.aspect = l / h
      camera.updateProjectionMatrix()
    }
    taille()
    const ro = window.ResizeObserver ? new ResizeObserver(taille) : null
    ro?.observe(canvas)

    // ---- Parallaxe souris ----
    const cible = { x: 0, y: 0 }, courant = { x: 0, y: 0 }
    const bouger = (e) => {
      if (e.pointerType === 'touch') return
      const r = canvas.getBoundingClientRect()
      cible.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2))
      cible.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2))
    }
    const quitter = () => { cible.x = 0; cible.y = 0 }
    window.addEventListener('pointermove', bouger, { passive: true })
    document.addEventListener('pointerleave', quitter)

    // ---- Boucle ----
    const periode = 60 / Math.min(180, Math.max(40, bpm || 60))
    let id = 0, visible = true, ecoule = 0, dernier = performance.now()
    function rendre(maintenant) {
      const dt = Math.min(0.05, (maintenant - dernier) / 1000)
      dernier = maintenant
      ecoule += dt
      const t = ecoule
      courant.x += (cible.x - courant.x) * 0.06
      courant.y += (cible.y - courant.y) * 0.06
      const b = battement(t, periode)

      coeur.rotation.y = Math.sin(t * 0.33) * 0.32 + courant.x * 0.26
      coeur.rotation.x = Math.sin(t * 0.21) * 0.04 + courant.y * 0.12
      coeur.position.y = 0.45 + Math.sin(t * 0.85) * 0.07
      const s = 1 + b * 0.024
      coeur.scale.set(s, s, s)
      matCoeur.color.setScalar(1 + b * 0.09)

      halo.material.opacity = 0.75 + b * 0.25
      const hs = 5.2 + b * 0.25
      halo.scale.set(hs, hs, 1)
      halo.position.y = coeur.position.y

      anneaux.forEach((a, i) => {
        a.m.rotation.z = t * a.v + i * 2.1
        a.m.material.opacity = a.op * (0.85 + b * 0.15)
      })

      const pa = geoPart.attributes.position
      for (let i = 0; i < N; i++) {
        let y = pa.getY(i) + vit[i] * dt
        if (y > 2.6) y = -2.2
        pa.setY(i, y)
      }
      pa.needsUpdate = true
      particules.rotation.y = t * 0.05

      cercles.forEach((c, i) => { c.rotation.z = t * (i % 2 ? -0.25 : 0.18) })
      const po = (t % periode) / periode
      onde.scale.setScalar(1 + po * 0.75)
      onde.material.opacity = 0.7 * (1 - po)
      faisceau.material.opacity = 0.12 + b * 0.06

      camera.position.x = courant.x * 0.45
      camera.position.y = 0.25 - courant.y * 0.25
      camera.lookAt(0, -0.05, 0)
      renderer.render(scene, camera)
    }
    const boucle = (m) => { rendre(m); id = requestAnimationFrame(boucle) }
    const demarrer = () => { if (!id && visible && document.visibilityState !== 'hidden') { dernier = performance.now(); id = requestAnimationFrame(boucle) } }
    const arreter = () => { cancelAnimationFrame(id); id = 0 }
    const io = window.IntersectionObserver ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? demarrer() : arreter() }) : null
    io?.observe(canvas)
    const surVisibilite = () => (document.visibilityState === 'hidden' ? arreter() : demarrer())
    document.addEventListener('visibilitychange', surVisibilite)
    demarrer()

    return () => {
      annule = true
      arreter()
      io?.disconnect()
      ro?.disconnect()
      window.removeEventListener('pointermove', bouger)
      document.removeEventListener('pointerleave', quitter)
      document.removeEventListener('visibilitychange', surVisibilite)
      jetables.forEach((o) => o.dispose?.())
      renderer.dispose()
      renderer.forceContextLoss?.()
      canvas.remove()
    }
  }, [src, ratio, bpm])

  return <div ref={ref} className="coeur-libre-scene" aria-hidden="true" />
}
