import { useState } from 'react'
import { IMAGE_COEUR_ANATOMIQUE } from './CoeurAnatomique.jsx'

/* Panneau « Ce que montre chaque onde » (maquette EcgResult, classes .ow-*).
   Clic : état React (QRS par défaut). Survol : aperçu en CSS (:has), la zone survolée s'allume,
   la zone sélectionnée s'estompe. Les zones sont découpées à la forme du cœur (mask-image). */

const ONDES = [
  { id: 'p', bouton: 'Onde P', sous: 'oreillettes', classe: 'ow-bp',
    texte: 'L’onde P reflète l’activation électrique des oreillettes, les deux cavités du haut.',
    alt: 'Cœur anatomique en 3D, oreillettes éclairées (onde P)' },
  { id: 'qrs', bouton: 'QRS', sous: 'ventricules', classe: 'ow-bq',
    texte: 'Le complexe QRS reflète l’activation des ventricules, qui se contractent pour envoyer le sang.',
    alt: 'Cœur anatomique en 3D, ventricules éclairés (QRS)' },
  { id: 't', bouton: 'Onde T', sous: 'relâchement', classe: 'ow-bt',
    texte: 'L’onde T reflète le relâchement des ventricules, qui se préparent au battement suivant.',
    alt: 'Cœur anatomique en 3D, ventricules en relâchement (onde T)' },
]

const PARTICULES = Array.from({ length: 10 }, (_, i) => ({
  left: `${(50 + Math.sin(i * 2.4) * 32).toFixed(1)}%`,
  animationDuration: `${(5.5 + (i % 4) * 1.2).toFixed(1)}s`,
  animationDelay: `-${((i * 0.73) % 6).toFixed(2)}s`,
  '--dx': `${Math.round(Math.cos(i * 1.7) * 24)}px`,
}))

export default function OndesCoeur({ bpm = null }) {
  const [onde, setOnde] = useState('qrs')
  const frequence = Math.min(180, Math.max(40, bpm ?? 72))
  const choisie = ONDES.find((o) => o.id === onde)
  const z = (id) => (onde === id ? ' on' : '')
  return (
    <section className="ow" aria-labelledby="t-ondes" style={{ '--beat': `${(60 / frequence).toFixed(3)}s` }}>
      <h2 id="t-ondes">Ce que montre chaque onde</h2>
      <p className="ow-intro">Survolez ou choisissez une onde : la zone du cœur qu’elle reflète s’allume.</p>
      <div className="ow-stage">
        <div className="ow-light" aria-hidden="true" />
        <div className="ow-concentric" aria-hidden="true" />
        <div className="ow-grid" aria-hidden="true" />
        <div className="ow-orbit s b" aria-hidden="true"><div className="ow-ring" /></div>
        <div className="ow-orbit b" aria-hidden="true"><div className="ow-ring" /></div>
        <div className="ow-pad" aria-hidden="true" />
        <div className="ow-shadow" aria-hidden="true" />
        <div className="ow-breath" aria-hidden="true" />
        {PARTICULES.map((style, i) => <span key={i} className="ow-pt" aria-hidden="true" style={style} />)}
        <div className="ow-float">
          <div className="ow-beat">
            <span className={`ow-halo ow-hp${z('p')}`} aria-hidden="true" />
            <span className={`ow-halo ow-hq${z('qrs')}`} aria-hidden="true" />
            <span className={`ow-halo ow-ht${z('t')}`} aria-hidden="true" />
            <img src={IMAGE_COEUR_ANATOMIQUE} alt={choisie.alt} width="1268" height="1241" loading="lazy" decoding="async" />
            <div className="ow-m ow-rim" aria-hidden="true" />
            <svg className="ow-m ow-vess" viewBox="0 0 1268 1241" aria-hidden="true">
              <path className="a" d="M548 548 C500 590 470 640 420 700 C380 750 340 800 320 870 C310 920 330 990 360 1010" />
              <path className="v" d="M830 570 C800 650 780 720 750 800 C720 880 690 960 660 1060" />
              <path className="a" d="M845 610 C880 680 890 760 900 840 C910 900 920 960 930 1010" />
              <path className="v" d="M470 640 C430 700 360 760 320 790" />
              <path className="a" d="M700 660 C720 740 740 820 760 930" />
            </svg>
            <div className={`ow-m ow-z ow-zp${z('p')}`} aria-hidden="true"><i style={{ left: '4%', top: '30%' }} /><i style={{ left: '52%', top: '32%' }} /></div>
            <div className={`ow-m ow-z ow-zq${z('qrs')}`} aria-hidden="true"><i /></div>
            <div className={`ow-m ow-z ow-zt${z('t')}`} aria-hidden="true"><i /></div>
          </div>
        </div>
        <div className="ow-orbit f" aria-hidden="true"><div className="ow-ring" /></div>
        <div className="ow-orbit s f" aria-hidden="true"><div className="ow-ring" /></div>
      </div>
      <div className="ow-boutons" role="group" aria-label="Ondes de l’ECG">
        {ONDES.map((o) => (
          <button key={o.id} type="button" className={`ow-btn ${o.classe}`} aria-pressed={onde === o.id} onClick={() => setOnde(o.id)}>
            {o.bouton}<br /><span>{o.sous}</span>
          </button>
        ))}
      </div>
      <p className="ow-texte" aria-live="polite">{choisie.texte}</p>
    </section>
  )
}
