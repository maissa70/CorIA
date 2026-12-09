import { useEffect, useId, useMemo, useRef, useState } from 'react'
import Icon from './Icon.jsx'

const DUREE = 10 // s
const AMPL = 1.6 // ± mV par ligne
const COULEUR_ONDE = { P: '#0E9FB8', QRS: '#2563EB', ST: '#64748B', T: '#8B5CF6' }
const MENTION = 'Influence numérique, pas une localisation médicale.'

function quantile(valeurs, q) {
  const v = valeurs.filter((x) => x > 0).sort((a, b) => a - b)
  return v.length ? v[Math.min(v.length - 1, Math.floor(q * v.length))] : 0
}

/** Bandes de chaleur par dérivation (cases de 50 ms), intensité normalisée 0..1. */
export function binsChaleur(carte, pas = 5) {
  if (!carte) return null
  const max = quantile(carte.flat(), 0.99) || 1
  return carte.map((lead) => {
    const out = []
    for (let i = 0; i < lead.length; i += pas) {
      let s = 0
      for (let j = i; j < i + pas && j < lead.length; j++) s += lead[j]
      const v = Math.min(1, s / pas / max)
      if (v > 0.08) out.push({ t: i / 100, v })
    }
    return out
  })
}

export default function EcgViewer({ signal, leads, carte = null, ondes = [], segments = [], titre = 'Tracé ECG', hauteurLigne = 64, compact = false }) {
  const [mode, setMode] = useState('12') // '12' ou index de dérivation
  const [span, setSpan] = useState(DUREE)
  const [x0, setX0] = useState(0)
  const [voirChaleur, setVoirChaleur] = useState(!!carte)
  const [voirOndes, setVoirOndes] = useState(false)
  const [bulle, setBulle] = useState(null)
  const [curseur, setCurseur] = useState(null)
  const [lecture, setLecture] = useState(false)
  const [vitesse, setVitesse] = useState(1)
  const zone = useRef(null)
  const drag = useRef(null)
  const uid = useId().replace(/:/g, '')

  const indices = mode === '12' ? leads.map((_, i) => i) : [Number(mode)]
  const hLigne = mode === '12' ? hauteurLigne : 300
  const hTotal = hLigne * indices.length
  const chaleur = useMemo(() => binsChaleur(carte), [carte])
  const points = useMemo(() => signal.map((lead) =>
    lead.map((v, i) => `${(i / 100).toFixed(2)},${(-Math.max(-AMPL * 1.4, Math.min(AMPL * 1.4, v))).toFixed(3)}`).join(' ')), [signal])
  const ondesUniques = useMemo(() => ondes.filter((o) => o.onde !== 'ST' || voirOndes), [ondes, voirOndes])

  const borner = (debut, largeur) => Math.max(0, Math.min(DUREE - largeur, debut))
  const zoomer = (facteur, centre = x0 + span / 2) => {
    const n = Math.max(1, Math.min(DUREE, span * facteur))
    setSpan(n)
    setX0(borner(centre - n / 2, n))
  }
  const deplacer = (dt) => setX0((x) => borner(x + dt, span))

  // Lecture : la fenêtre défile dans le temps (1× = temps réel), puis s'arrête à la fin du tracé.
  useEffect(() => {
    if (!lecture) return undefined
    let dernier = performance.now(), id
    const pas = (t) => {
      const dt = (t - dernier) / 1000
      dernier = t
      let fin = false
      setX0((x) => { const n = x + dt * vitesse; if (n >= DUREE - span) { fin = true; return DUREE - span } return n })
      if (fin) setLecture(false)
      else id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(id)
  }, [lecture, vitesse, span])
  const basculerLecture = () => {
    if (lecture) { setLecture(false); return }
    if (span >= DUREE) { setSpan(2.5); setX0(0) } else if (x0 >= DUREE - span - 0.01) setX0(0)
    setLecture(true)
  }
  const mesurer = (e) => {
    const svg = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - svg.left
    const t = x0 + (px / svg.width) * span
    const i = Math.round(t * 100)
    const v = indices.length === 1 ? signal[indices[0]]?.[i] : null
    setCurseur({ px: 44 + px, t, v })
  }

  const surPointeur = {
    onPointerDown: (e) => { drag.current = { x: e.clientX, x0 }; e.currentTarget.setPointerCapture(e.pointerId) },
    onPointerMove: (e) => {
      if (!drag.current) return
      setLecture(false)
      const larg = zone.current?.clientWidth || 1
      setX0(borner(drag.current.x0 - ((e.clientX - drag.current.x) / larg) * span, span))
    },
    onPointerUp: () => { drag.current = null },
    onWheel: (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomer(e.deltaY > 0 ? 1.25 : 0.8) } },
  }

  const afficherBulle = (seg, e) => {
    const r = zone.current.getBoundingClientRect()
    const cible = e.currentTarget.getBoundingClientRect()
    setBulle({ seg, x: Math.min(r.width - 290, Math.max(0, cible.left - r.left)), y: Math.max(0, cible.top - r.top) + 8 })
  }

  return (
    <figure className="ecg-viewer" style={{ margin: 0 }} aria-label={titre}>
      {!compact && (
        <div className="ecg-toolbar" role="toolbar" aria-label="Commandes du tracé">
          <label className="sr-only" htmlFor="ecg-mode">Dérivations affichées</label>
          <select id="ecg-mode" className="input" style={{ width: 'auto' }} value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="12">Les 12 dérivations</option>
            {leads.map((l, i) => <option key={l} value={i}>Dérivation {l}</option>)}
          </select>
          <button type="button" className="btn btn-ghost icon-btn" onClick={() => zoomer(0.5)} aria-label="Zoomer"><Icon name="zoomIn" /></button>
          <button type="button" className="btn btn-ghost icon-btn" onClick={() => zoomer(2)} aria-label="Dézoomer"><Icon name="zoomOut" /></button>
          <button type="button" className="btn btn-ghost icon-btn" onClick={() => deplacer(-span / 4)} aria-label="Reculer dans le temps" disabled={x0 <= 0}>◀</button>
          <button type="button" className="btn btn-ghost icon-btn" onClick={() => deplacer(span / 4)} aria-label="Avancer dans le temps" disabled={x0 + span >= DUREE}>▶</button>
          <button type="button" className="btn btn-ghost" onClick={() => { setSpan(DUREE); setX0(0) }}>Tout voir</button>
          {carte && (
            <label className="check" style={{ minHeight: 0 }}><input type="checkbox" checked={voirChaleur} onChange={(e) => setVoirChaleur(e.target.checked)} /> Zones influentes</label>
          )}
          {ondes.length > 0 && (
            <label className="check" style={{ minHeight: 0 }}><input type="checkbox" checked={voirOndes} onChange={(e) => setVoirOndes(e.target.checked)} /> Ondes P / QRS / ST / T</label>
          )}
          <span className="sep" aria-hidden="true" />
          <button type="button" className="btn btn-ghost btn-sm" onClick={basculerLecture} aria-pressed={lecture}>
            <Icon name={lecture ? 'pause' : 'play'} size={18} /> {lecture ? 'Pause' : 'Lecture'}
          </button>
          <label className="sr-only" htmlFor={`vitesse-${uid}`}>Vitesse de lecture</label>
          <select id={`vitesse-${uid}`} className="input" style={{ width: 'auto', minHeight: 40, padding: '4px 10px' }} value={vitesse} onChange={(e) => setVitesse(Number(e.target.value))}>
            <option value={0.5}>0,5×</option><option value={1}>1×</option><option value={2}>2×</option>
          </select>
          <span className="small muted num" aria-live="polite">{x0.toFixed(1)} s – {(x0 + span).toFixed(1)} s</span>
        </div>
      )}
      <div ref={zone} className="ecg-canvas" style={{ display: 'grid', gridTemplateColumns: '44px 1fr' }} {...(compact ? {} : surPointeur)}
        tabIndex={compact ? undefined : 0} aria-label="Zone du tracé : flèches gauche et droite pour se déplacer, + et - pour zoomer"
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') deplacer(-span / 10)
          else if (e.key === 'ArrowRight') deplacer(span / 10)
          else if (e.key === '+' || e.key === '=') zoomer(0.8)
          else if (e.key === '-') zoomer(1.25)
          else return
          e.preventDefault()
        }}>
        <div aria-hidden="true">
          {indices.map((i) => (
            <div key={i} style={{ height: hLigne, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 'var(--fs-sm)', borderBottom: '1px solid var(--border)' }}>{leads[i]}</div>
          ))}
        </div>
        <svg viewBox={`${x0} ${-AMPL} ${span} ${2 * AMPL * indices.length}`} preserveAspectRatio="none" width="100%" height={hTotal}
          onPointerMove={compact ? undefined : mesurer} onPointerLeave={() => setCurseur(null)}
          className="ecg-paper" role="img" aria-label={`${titre} : ${indices.length === 12 ? '12 dérivations' : `dérivation ${leads[indices[0]]}`}, de ${x0.toFixed(1)} à ${(x0 + span).toFixed(1)} secondes`}>
          <defs>
             <pattern id={`petit-${uid}`} width="0.04" height="0.1" patternUnits="userSpaceOnUse">
              <path d="M0.04 0H0V0.1" fill="none" stroke="var(--ecg-grid-minor)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </pattern>
             <pattern id={`grand-${uid}`} width="0.2" height="0.5" patternUnits="userSpaceOnUse" y={-AMPL}>
              <rect width="0.2" height="0.5" fill={`url(#petit-${uid})`} />
              <path d="M0.2 0H0V0.5" fill="none" stroke="var(--ecg-grid-major)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </pattern>
          </defs>
          <rect x="0" y={-AMPL} width={DUREE} height={2 * AMPL * indices.length} fill={`url(#grand-${uid})`} />
          {voirOndes && ondesUniques.map((o, k) => (
            <rect key={`o${k}`} x={o.debut_s} width={o.fin_s - o.debut_s} y={-AMPL} height={2 * AMPL * indices.length}
              fill={COULEUR_ONDE[o.onde]} opacity={o.estime ? 0.06 : 0.12} />
          ))}
          {indices.map((i, r) => (
            <g key={i} transform={`translate(0 ${r * 2 * AMPL})`}>
              {voirChaleur && chaleur?.[i].map((b) => (
                <rect key={b.t} x={b.t} width="0.05" y={-AMPL} height={2 * AMPL} fill="#F59E0B" opacity={0.08 + 0.6 * b.v} />
              ))}
              <line x1="0" x2={DUREE} y1={AMPL} y2={AMPL} stroke="var(--border)" vectorEffect="non-scaling-stroke" />
              <polyline points={points[i]} fill="none" stroke="var(--ecg-trace)" strokeWidth="1.3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </g>
          ))}
          {voirChaleur && segments.map((s, k) => (
            <rect key={`s${k}`} x={s.debut_s} width={s.fin_s - s.debut_s} y={-AMPL} height={2 * AMPL * indices.length}
              fill="transparent" stroke="#D97706" strokeWidth="2" strokeDasharray="6 4" vectorEffect="non-scaling-stroke"
              tabIndex={0} role="button" aria-label={`Zone influente ${k + 1}, de ${s.debut_s.toFixed(1)} à ${s.fin_s.toFixed(1)} s. ${MENTION}`}
              style={{ cursor: 'help' }}
              onPointerEnter={(e) => afficherBulle(s, e)} onPointerLeave={() => setBulle(null)}
              onFocus={(e) => afficherBulle(s, e)} onBlur={() => setBulle(null)} />
          ))}
        </svg>
        {curseur && !drag.current && (
          <div className="ecg-cursor" style={{ left: curseur.px }} aria-hidden="true">
            <span>{curseur.t.toFixed(2)} s{curseur.v != null ? ` · ${curseur.v.toFixed(2)} mV` : ''}</span>
          </div>
        )}
        {bulle && (
          <div className="ecg-tooltip" style={{ left: 44 + bulle.x, top: bulle.y }} role="tooltip">
            <strong>Le modèle a surtout regardé cette zone</strong>
            <div>De {bulle.seg.debut_s.toFixed(1)} à {bulle.seg.fin_s.toFixed(1)} s
              {bulle.seg.onde && bulle.seg.onde !== 'indéterminée' ? `, autour de l’onde ${bulle.seg.onde}${bulle.seg.battement ? ` (battement ${bulle.seg.battement})` : ''}` : ''}.
              Part de l’influence : {Math.round((bulle.seg.score ?? 0) * 100)} %.</div>
            <em>{MENTION}</em>
          </div>
        )}
      </div>
      {!compact && (
        <figcaption className="legend">
          <span><span className="swatch" style={{ background: 'repeating-linear-gradient(90deg, var(--ecg-grid-major) 0 1px, transparent 1px 5px)' }} /> Papier : 0,2 s × 0,5 mV par grand carreau</span>
          {carte && <span><span className="swatch" style={{ background: 'linear-gradient(90deg, rgba(245,158,11,.12), rgba(245,158,11,.75))' }} /> Plus la zone est foncée, plus elle a influencé le modèle</span>}
          {carte && <span><span className="swatch" style={{ border: '2px dashed #D97706' }} /> Encadré pointillé : zone la plus influente (survolez ou tabulez)</span>}
          {voirOndes && Object.entries(COULEUR_ONDE).map(([k, c]) => <span key={k}><span className="swatch" style={{ background: c, opacity: 0.4 }} /> {k}</span>)}
          {carte && <span><Icon name="info" size={16} /> {MENTION}</span>}
        </figcaption>
      )}
    </figure>
  )
}
