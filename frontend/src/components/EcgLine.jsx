// Tracé ECG animé (SVG), synchronisé sur le même rythme que le cœur 3D (--beat).
const BATTEMENT = 'h22 l6 -6 l6 6 h8 l4 6 l6 -44 l6 52 l5 -14 h12 q8 -16 16 0 h20'

export default function EcgLine({ battements = 6, className = 'trace', anime = true }) {
  const d = `M0 60 ${Array.from({ length: battements }, () => BATTEMENT).join(' ')}`
  return (
    <svg className={`ecg-line ${className}`} style={{ "--sweep": `${battements}s` }} viewBox={`0 0 ${battements * 111} 100`} preserveAspectRatio="none" aria-hidden="true">
      <path d={d} className={anime ? 'sweep' : ''} pathLength="1200" />
    </svg>
  )
}
