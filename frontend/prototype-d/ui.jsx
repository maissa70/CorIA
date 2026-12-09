// CorIA · Direction D : composants réutilisables de la maquette.
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'

const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  ecg: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  suivi: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
  moi: '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  wind: '<path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
  send: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  alerte: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8M10 9H8"/>',
  pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>',
  reglages: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  scale: '<path d="M16 16a4 4 0 1 0-8 0"/><path d="M3 3h18v18H3z"/><path d="m12 12 2-3"/>',
  drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7Z"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.1 2.1M15.6 15.6l2.1 2.1M6.3 17.7l2.1-2.1M15.6 8.4l2.1-2.1"/>',
}

export function Icon({ name, className = '', label }) {
  return (
    <svg className={`ic ${className}`} viewBox="0 0 24 24" aria-hidden={label ? undefined : 'true'} role={label ? 'img' : undefined}
      aria-label={label} dangerouslySetInnerHTML={{ __html: P[name] }} />
  )
}

/** Logotype CorIA : cœur pêche + trait de vie. */
export function Logo({ inverse = false }) {
  return (
    <span className={`logo${inverse ? ' logo-inverse' : ''}`}>
      <svg viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
        <path d="M16 27C8.5 21.6 3 17 3 11.2 3 7.2 6.1 4 10 4c2.5 0 4.6 1.3 6 3.4C17.4 5.3 19.5 4 22 4c3.9 0 7 3.2 7 7.2 0 5.8-5.5 10.4-13 15.8Z" fill="var(--accent)" />
        <path d="M5 15h6l2-4 3 8 2.2-4H27" fill="none" stroke="var(--logo-line, #fff)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="logo-mot">CorIA</span>
    </span>
  )
}

/** Trait de vie : filet fin qui porte une seule pulsation, la signature graphique de D. */
export function TraitDeVie({ className = '' }) {
  return (
    <svg className={`trait ${className}`} viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 8h40l6-6 6 12 5-6h343" fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Bouton({ variante = 'secondary', icone, etat, children, className = '', ...props }) {
  const occupe = etat === 'chargement'
  return (
    <button className={`btn btn-${variante} ${className}`} aria-busy={occupe || undefined} data-etat={etat} disabled={occupe || props.disabled} {...props}>
      {occupe ? <span className="spinner" aria-hidden="true" /> : etat === 'succes' ? <Icon name="check" /> : icone && <Icon name={icone} />}
      {children}
    </button>
  )
}

export function Badge({ ton = 'neutre', icone, children }) {
  return <span className={`badge badge-${ton}`}>{icone ? <Icon name={icone} className="ic-sm" /> : <span className="point" aria-hidden="true" />}{children}</span>
}

export function BadgeDemo() {
  return <span className="badge badge-demo"><Icon name="info" className="ic-sm" />Données de démonstration fictives</span>
}

export function Depliant({ titre, resume, children, ouvertParDefaut = false }) {
  const [ouvert, setOuvert] = useState(ouvertParDefaut)
  const [vu, setVu] = useState(ouvertParDefaut) // contenu créé à la première ouverture seulement
  const id = useId()
  return (
    <div className="depliant">
      <button type="button" aria-expanded={ouvert} aria-controls={id} onClick={() => { setVu(true); setOuvert((o) => !o) }}>
        <span className="depliant-titre"><strong>{titre}</strong>{resume && <span>{resume}</span>}</span>
        <Icon name="down" className="ic-chev" />
      </button>
      <div className="depliant-corps" id={id} data-ouvert={ouvert} inert={!ouvert || undefined}>
        <div><div>{vu && children}</div></div>
      </div>
    </div>
  )
}

export function Segmente({ options, valeur, onChange, label }) {
  return (
    <div className="segmente" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={valeur === v} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  )
}

export function Modale({ titre, onFermer, children, pied }) {
  const ref = useRef(null)
  const idTitre = useId()
  useEffect(() => {
    const precedent = document.activeElement
    ref.current?.querySelector('input, button, textarea, select')?.focus()
    const touche = (e) => {
      if (e.key === 'Escape') onFermer()
      if (e.key === 'Tab') {
        const f = [...ref.current.querySelectorAll('button, input, select, textarea, a[href]')].filter((x) => !x.disabled)
        if (!f.length) return
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus() }
        else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus() }
      }
    }
    document.addEventListener('keydown', touche)
    return () => { document.removeEventListener('keydown', touche); precedent?.focus?.() }
  }, [onFermer])
  return (
    <div className="voile" onMouseDown={(e) => e.target === e.currentTarget && onFermer()}>
      <div className="modale" role="dialog" aria-modal="true" aria-labelledby={idTitre} ref={ref}>
        <div className="modale-tete"><h2 id={idTitre} className="t-h2">{titre}</h2>
          <button type="button" className="btn btn-quiet icon-btn" onClick={onFermer} aria-label="Fermer"><Icon name="x" /></button></div>
        {children}
        {pied && <div className="modale-pied">{pied}</div>}
      </div>
    </div>
  )
}

const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [liste, setListe] = useState([])
  const afficher = useCallback((texte) => {
    const id = Math.random()
    setListe((l) => [...l, { id, texte }])
    setTimeout(() => setListe((l) => l.filter((t) => t.id !== id)), 4000)
  }, [])
  return (
    <ToastCtx.Provider value={afficher}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {liste.map((t) => <div key={t.id} className="toast"><Icon name="check" />{t.texte}</div>)}
      </div>
    </ToastCtx.Provider>
  )
}

export function Squelette({ h = 16, w = '100%', style }) {
  return <div className="squelette" style={{ height: h, width: w, ...style }} aria-hidden="true" />
}

export function Vide({ icone, titre, texte, action }) {
  return (
    <div className="vide">
      <span className="vide-illu"><Icon name={icone} className="ic-lg" /></span>
      <h3 className="t-h3">{titre}</h3>
      <p className="t-small">{texte}</p>
      {action}
    </div>
  )
}

export function EnTetePage({ surtitre, titre, sousTitre, action, badge }) {
  return (
    <header className="entete-page">
      <div className="entete-texte">
        {surtitre && <p className="t-eyebrow">{surtitre}</p>}
        <h1 className="t-h1" tabIndex={-1}>{titre}</h1>
        {sousTitre && <p className="t-lead">{sousTitre}</p>}
        {badge}
      </div>
      {action && <div className="entete-action">{action}</div>}
    </header>
  )
}

/* ---------- Graphiques (SVG à la taille réelle du conteneur, inspirés d'Apple Santé) ---------- */

/** Largeur réelle du conteneur, pour dessiner sans déformation. */
function useLargeur() {
  const ref = useRef(null)
  const [l, setL] = useState(600)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setL(Math.max(240, Math.round(e.contentRect.width))))
    if (ref.current) ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, l]
}

const AXE = 44 // marge droite pour les valeurs de repère

function Repere({ y, W, valeur }) {
  return (
    <g className="repere">
      <line x1="0" x2={W - AXE + 6} y1={y} y2={y} />
      <text x={W - AXE + 12} y={y + 5}>{valeur}</text>
    </g>
  )
}

/** Barres quotidiennes, bande de référence teintée, aujourd'hui en pêche. */
export function GraphBarres({ donnees, min, max, reference: [rmin, rmax], label }) {
  const [ref, W] = useLargeur()
  const H = 168, zone = W - AXE, pas = zone / donnees.length, lb = Math.max(4, Math.min(14, pas * 0.5))
  const y = (v) => 8 + (H - 8) * (1 - (v - min) / (max - min))
  return (
    <div ref={ref} className="graph-cadre">
      <svg className="graph" width={W} height={H + 8} role="img" aria-label={label}>
        <rect x="0" y={y(rmax)} width={zone} height={y(rmin) - y(rmax)} rx="6" className="bande" />
        <Repere y={y(rmax)} W={W} valeur={rmax} /><Repere y={y(rmin)} W={W} valeur={rmin} />
        {donnees.map((d, i) => {
          const x = i * pas + (pas - lb) / 2, dernier = i === donnees.length - 1
          return <rect key={i} x={x} width={lb} y={y(d.v)} height={H - y(d.v)} rx={Math.min(lb / 2, 6)} className={dernier ? 'g-barre g-barre-jour' : 'g-barre'} />
        })}
        <line x1="0" x2={zone} y1={H} y2={H} className="axe" />
      </svg>
    </div>
  )
}

/** Plages de tension (du plus petit au plus grand chiffre), une par relevé. */
export function GraphPlages({ donnees, min, max, seuils, label }) {
  const [ref, W] = useLargeur()
  const H = 168, zone = W - AXE, pas = zone / donnees.length, lb = Math.max(8, Math.min(14, pas * 0.45))
  const y = (v) => 8 + (H - 8) * (1 - (v - min) / (max - min))
  return (
    <div ref={ref} className="graph-cadre">
      <svg className="graph" width={W} height={H + 8} role="img" aria-label={label}>
        {seuils.map((v) => <Repere key={v} y={y(v)} W={W} valeur={v} />)}
        {donnees.map((d, i) => (
          <rect key={i} x={i * pas + (pas - lb) / 2} width={lb} y={y(d.sys)} height={y(d.dia) - y(d.sys)} rx={lb / 2}
            className={i === donnees.length - 1 ? 'g-barre g-barre-jour' : 'g-barre'} />
        ))}
        <line x1="0" x2={zone} y1={H} y2={H} className="axe" />
      </svg>
    </div>
  )
}

/** Courbe fine, dernier point en pêche. */
export function GraphLigne({ donnees, min, max, label, format = (v) => v }) {
  const [ref, W] = useLargeur()
  const H = 132, zone = W - AXE
  const x = (i) => 8 + (i / (donnees.length - 1)) * (zone - 16)
  const y = (v) => 10 + (H - 20) * (1 - (v - min) / (max - min))
  const d = donnees.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.v)}`).join(' ')
  const vals = donnees.map((p) => p.v)
  return (
    <div ref={ref} className="graph-cadre">
      <svg className="graph" width={W} height={H + 8} role="img" aria-label={label}>
        <Repere y={y(Math.max(...vals))} W={W} valeur={format(Math.max(...vals))} />
        <Repere y={y(Math.min(...vals))} W={W} valeur={format(Math.min(...vals))} />
        <path d={d} className="courbe" />
        {donnees.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.v)} r={i === donnees.length - 1 ? 6 : 3} className={i === donnees.length - 1 ? 'point-jour' : 'point'} />)}
        <line x1="0" x2={zone} y1={H} y2={H} className="axe" />
      </svg>
    </div>
  )
}

/** Mini-courbe de tendance pour les tuiles de mesure. */
export function Tendance({ valeurs, label }) {
  const W = 120, H = 36, min = Math.min(...valeurs), max = Math.max(...valeurs)
  const d = valeurs.map((v, i) => `${i ? 'L' : 'M'}${(i / (valeurs.length - 1)) * (W - 8) + 4} ${H - 4 - ((v - min) / (max - min || 1)) * (H - 8)}`).join(' ')
  return (
    <svg className="tendance" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <path d={d} fill="none" stroke="var(--chart-1)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/* ---------- Papier ECG ---------- */
function battements(w, h, n, base, amp = 1) {
  const pas = w / n
  let d = `M0 ${base}`
  for (let i = 0; i < n; i++) {
    const x = i * pas, a = pas, k = h * amp
    d += ` L${x + a * .12} ${base} Q${x + a * .18} ${base - k * .06} ${x + a * .24} ${base} L${x + a * .32} ${base} L${x + a * .345} ${base + k * .05}`
    d += ` L${x + a * .375} ${base - k * .42} L${x + a * .405} ${base + k * .12} L${x + a * .43} ${base} L${x + a * .55} ${base - k * .012}`
    d += ` Q${x + a * .66} ${base - k * .15} ${x + a * .77} ${base} L${x + a} ${base}`
  }
  return d
}

/** Bande de rythme sur papier millimétré pâle. 1 petit carreau = 0,04 s ; 1 grand = 0,2 s. */
export function PapierEcg({ secondes = 10, derivation = 'II', label, hauteur = 200, battementsParSec = 1.2 }) {
  const W = secondes * 125, H = hauteur, id = useId().replace(/:/g, '')
  const base = H * 0.6
  return (
    <svg className="ecg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMinYMid slice" role="img" aria-label={label}>
      <defs>
        {/* Motif millimétré : 1 petit carreau = 1 mm (0,04 s), 1 grand = 5 mm (0,2 s) */}
        <pattern id={`mm${id}`} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="var(--ecg-grid-1)" strokeWidth=".6" /></pattern>
        <pattern id={`cm${id}`} width="25" height="25" patternUnits="userSpaceOnUse"><rect width="25" height="25" fill={`url(#mm${id})`} /><path d="M25 0H0V25" fill="none" stroke="var(--ecg-grid-2)" strokeWidth="1" /></pattern>
      </defs>
      <rect width={W} height={H} fill="var(--ecg-paper)" />
      <rect width={W} height={H} fill={`url(#cm${id})`} />
      <path d={`M6 ${base} h6 v-50 h15 v50 h6`} fill="none" stroke="var(--ecg-trace)" strokeWidth="1.6" />
      <path d={battements(W - 40, H, Math.round(secondes * battementsParSec), base)} transform="translate(40 0)" fill="none" stroke="var(--ecg-trace)" strokeWidth="1.6" strokeLinejoin="round" />
      <text x="44" y="22" className="ecg-label">{derivation}</text>
    </svg>
  )
}
