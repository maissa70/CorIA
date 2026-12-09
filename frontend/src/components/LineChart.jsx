import { useEffect, useId, useMemo, useRef, useState } from 'react'

/** Largeur réelle d'un élément (ResizeObserver), pour un SVG net au pixel près. */
export function useLargeur(defaut = 320) {
  const ref = useRef(null)
  const [l, setL] = useState(defaut)
  useEffect(() => {
    const el = ref.current
    if (!el || !window.ResizeObserver) return undefined
    const ro = new ResizeObserver(([e]) => setL(Math.max(200, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, l]
}

/**
 * Courbe d'évolution interactive : infobulle au survol, parcours au clavier (flèches), zone de référence teintée.
 * Les valeurs absentes ne sont jamais inventées : seuls les points mesurés sont tracés.
 */
export function TrendChart({ titre, unite, points, reference = null, hauteur = 200, onPoint }) {
  const valides = points.filter((p) => p.valeur != null)
  const [ref, W] = useLargeur()
  const [actif, setActif] = useState(null)
  const uid = useId().replace(/:/g, '')
  const H = hauteur
  const pad = { g: 40, d: 16, h: 18, b: 30 }
  const geom = useMemo(() => {
    if (!valides.length) return null
    const vals = valides.map((p) => p.valeur)
    let min = Math.min(...vals, reference?.[0] ?? Infinity)
    let max = Math.max(...vals, reference?.[1] ?? -Infinity)
    const marge = (max - min || Math.abs(max) || 10) * 0.18
    min -= marge
    max += marge
    const x = (i) => (valides.length === 1 ? (pad.g + W - pad.d) / 2 : pad.g + (i * (W - pad.g - pad.d)) / (valides.length - 1))
    const y = (v) => pad.h + (1 - (v - min) / (max - min)) * (H - pad.h - pad.b)
    const ligne = valides.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.valeur).toFixed(1)}`).join(' ')
    const aire = `${ligne} L${x(valides.length - 1).toFixed(1)} ${H - pad.b} L${x(0).toFixed(1)} ${H - pad.b} Z`
    const pas = (max - min) / 3
    const graduations = [0, 1, 2, 3].map((k) => min + pas * k)
    return { x, y, ligne, aire, graduations }
  }, [valides, reference, W, H]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!geom) return <div className="chart-empty"><p style={{ margin: 0 }}>Pas encore de valeur mesurable.</p></div>
  const libelle = `${titre} : ${valides.map((p) => `${p.date} ${Math.round(p.valeur)} ${unite}`).join(', ')}`
  const pointActif = actif != null ? valides[actif] : null
  const etiquettes = valides.length <= 7 ? valides.map((_, i) => i) : [0, Math.floor((valides.length - 1) / 2), valides.length - 1]
  return (
    <div className="chart chart-anim" ref={ref} role="group" tabIndex={0}
      aria-label={`${titre}. Utilisez les flèches gauche et droite pour parcourir les valeurs.`}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') setActif((a) => Math.min(valides.length - 1, (a ?? -1) + 1))
        else if (e.key === 'ArrowLeft') setActif((a) => Math.max(0, (a ?? valides.length) - 1))
        else if (e.key === 'Enter' && actif != null && onPoint) onPoint(valides[actif])
        else if (e.key === 'Escape') setActif(null)
        else return
        e.preventDefault()
      }}
      onBlur={() => setActif(null)} onMouseLeave={() => setActif(null)}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={libelle}>
        <defs>
          <linearGradient id={`aire-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--primary)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="grid axis">
          {geom.graduations.map((v) => (
            <g key={v}>
              <line x1={pad.g} x2={W - pad.d} y1={geom.y(v)} y2={geom.y(v)} />
              <text x={pad.g - 8} y={geom.y(v) + 4} textAnchor="end">{Math.round(v)}</text>
            </g>
          ))}
        </g>
        {reference && (
          <g>
            <rect className="ref" x={pad.g} width={W - pad.g - pad.d} y={geom.y(reference[1])} height={Math.max(0, geom.y(reference[0]) - geom.y(reference[1]))} rx="6" />
            <text className="ref-label" x={W - pad.d - 6} y={geom.y(reference[1]) + 13} textAnchor="end">Repère {reference[0]}–{reference[1]} {unite}</text>
          </g>
        )}
        <path d={geom.aire} fill={`url(#aire-${uid})`} />
        <path className="line" d={geom.ligne} />
        {pointActif && <line x1={geom.x(actif)} x2={geom.x(actif)} y1={pad.h} y2={H - pad.b} stroke="var(--primary)" strokeDasharray="3 4" opacity="0.5" />}
        <g className="axis">
          {etiquettes.map((i) => <text key={i} x={geom.x(i)} y={H - 8} textAnchor="middle">{valides[i].date}</text>)}
        </g>
        {valides.map((p, i) => (
          <g key={i}>
            <circle className="hit" cx={geom.x(i)} cy={geom.y(p.valeur)} r="16" onMouseEnter={() => setActif(i)}
              onClick={() => onPoint?.(p)} style={{ cursor: onPoint ? 'pointer' : 'default' }} />
            <circle className="dot" cx={geom.x(i)} cy={geom.y(p.valeur)} r="5" data-on={actif === i} pointerEvents="none" />
          </g>
        ))}
      </svg>
      {pointActif && (
        <div className="chart-tip" style={{ left: geom.x(actif), top: geom.y(pointActif.valeur) }} aria-live="polite">
          {Math.round(pointActif.valeur)} {unite}<small>{pointActif.dateLongue ?? pointActif.date}</small>
        </div>
      )}
    </div>
  )
}

/** Carte « courbe d'évolution » (titre, unité, mention du repère). */
export default function LineChart({ titre, unite, points, reference, hauteur, onPoint }) {
  const valides = points.filter((p) => p.valeur != null)
  return (
    <figure className="card" style={{ margin: 0 }}>
      <figcaption className="card-head" style={{ marginBottom: 'var(--space-2)' }}>
        <strong>{titre}</strong> <span className="muted small">({unite})</span>
      </figcaption>
      {valides.length === 0
        ? <p className="muted small">Pas encore de valeur mesurable.</p>
        : <TrendChart titre={titre} unite={unite} points={points} reference={reference} hauteur={hauteur} onPoint={onPoint} />}
      {reference && valides.length > 0 && <p className="small muted" style={{ margin: 'var(--space-2) 0 0' }}>Bande teintée : repère adulte indicatif, pas un diagnostic.</p>}
    </figure>
  )
}
