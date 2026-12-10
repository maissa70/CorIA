/* Scène du cœur anatomique (maquette Main, classes .hs-*) : battement « lub-dub » à la fréquence
   du dernier ECG, lueur rouge synchronisée, reflets et impulsions découpés à la forme du cœur,
   anneaux devant et derrière, particules, socle à ondes, faisceau et ombre. */

export const IMAGE_COEUR_ANATOMIQUE = '/images/coeur-anatomique.webp'

const TRACE = 'M0 52 L120 52 L132 44 L142 52 L170 52 L178 60 L190 10 L202 80 L212 52 L250 52 L262 42 L276 52 L380 52 L392 44 L402 52 L430 52 L438 60 L450 10 L462 80 L472 52 L510 52 L522 42 L536 52 L600 52'

const PARTICULES = Array.from({ length: 14 }, (_, i) => {
  const z = i % 2 ? 1 : 1.6
  return {
    left: `${(50 + Math.sin(i * 2.4) * 30).toFixed(1)}%`,
    animationDuration: `${(6 + (i % 5) * 1.3).toFixed(1)}s`,
    animationDelay: `-${((i * 0.61) % 7).toFixed(2)}s`,
    '--dx': `${Math.round(Math.cos(i * 1.7) * 30)}px`,
    width: `${(4 * z).toFixed(1)}px`,
    height: `${(4 * z).toFixed(1)}px`,
  }
})

/**
 * bpm : fréquence du dernier ECG analysé (sinon 72 bpm, annoncé comme rythme illustratif).
 * compacte : version réduite (petite carte) ; mini : vignette (en-tête mobile).
 */
export default function CoeurAnatomique({ bpm = null, compacte = false, mini = false, etiquette = true }) {
  const frequence = Math.min(180, Math.max(40, bpm ?? 72))
  const texte = bpm != null ? `Bat à ${Math.round(bpm)} bpm · votre dernier ECG` : 'Bat à 72 bpm · rythme illustratif'
  return (
    <div className={`hs${compacte ? ' compacte' : ''}${mini ? ' mini' : ''}`} style={{ '--beat': `${(60 / frequence).toFixed(3)}s` }} aria-hidden={mini || undefined}>
      <div className="hs-ecg" aria-hidden="true">
        <svg viewBox="0 0 600 90" preserveAspectRatio="none"><path d={TRACE} /><path d={TRACE} /></svg>
      </div>
      <div className="hs-aura" aria-hidden="true" />
      <div className="hs-orbit s b" aria-hidden="true"><div className="hs-ring" /></div>
      <div className="hs-orbit b" aria-hidden="true"><div className="hs-ring" /></div>
      <div className="hs-beam" aria-hidden="true" />
      <div className="hs-base" aria-hidden="true"><div className="hs-disc" /><span className="hs-ripple" /><span className="hs-ripple r2" /><span className="hs-ripple r3" /></div>
      <div className="hs-shadow" aria-hidden="true" />
      <div className="hs-breath" aria-hidden="true" />
      {PARTICULES.map((style, i) => <span key={i} className="hs-pt" aria-hidden="true" style={style} />)}
      <div className="hs-float">
        <div className="hs-sway">
          <div className="hs-beat">
            <img src={IMAGE_COEUR_ANATOMIQUE} alt={`Cœur anatomique en 3D qui bat à ${Math.round(frequence)} battements par minute`} width="1268" height="1241" decoding="async" />
            <div className="hs-m hs-shade" aria-hidden="true" />
            <div className="hs-m hs-rim" aria-hidden="true" />
            <div className="hs-m hs-spec" aria-hidden="true" />
            <svg className="hs-vess" viewBox="0 0 1268 1241" aria-hidden="true">
              <path className="a" d="M548 548 C500 590 470 640 420 700 C380 750 340 800 320 870 C310 920 330 990 360 1010" />
              <path className="v" d="M830 570 C800 650 780 720 750 800 C720 880 690 960 660 1060" />
              <path className="a" d="M845 610 C880 680 890 760 900 840 C910 900 920 960 930 1010" />
              <path className="v" d="M470 640 C430 700 360 760 320 790" />
              <path className="a" d="M700 660 C720 740 740 820 760 930" />
            </svg>
          </div>
        </div>
      </div>
      <div className="hs-orbit f" aria-hidden="true"><div className="hs-ring" /></div>
      <div className="hs-orbit s f" aria-hidden="true"><div className="hs-ring" /></div>
      {etiquette && <span className="hs-chip"><span className="point" aria-hidden="true" />{texte}</span>}
    </div>
  )
}
