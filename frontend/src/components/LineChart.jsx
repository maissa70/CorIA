/** Petite courbe d'évolution (SVG) avec points étiquetés et tableau équivalent pour les lecteurs d'écran. */
export default function LineChart({ titre, unite, points, reference }) {
  const valides = points.filter((p) => p.valeur != null)
  const W = 320
  const H = 140
  const pad = 28
  if (valides.length === 0) {
    return (
      <figure className="card" style={{ margin: 0 }}>
        <figcaption><strong>{titre}</strong></figcaption>
        <p className="muted small">Pas encore de valeur mesurable.</p>
      </figure>
    )
  }
  const vals = valides.map((p) => p.valeur)
  const min = Math.min(...vals, reference?.[0] ?? Infinity) * 0.95
  const max = Math.max(...vals, reference?.[1] ?? -Infinity) * 1.05
  const x = (i) => (valides.length === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (valides.length - 1))
  const y = (v) => H - pad - ((v - min) / (max - min || 1)) * (H - 2 * pad)
  return (
    <figure className="card" style={{ margin: 0 }}>
      <figcaption><strong>{titre}</strong> <span className="muted small">({unite})</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titre} : ${valides.map((p) => `${p.date} ${Math.round(p.valeur)} ${unite}`).join(', ')}`}>
        {reference && (
          <rect x={pad} width={W - 2 * pad} y={y(reference[1])} height={Math.max(0, y(reference[0]) - y(reference[1]))} fill="var(--success-bg)" />
        )}
        <polyline fill="none" stroke="var(--primary)" strokeWidth="3" points={valides.map((p, i) => `${x(i)},${y(p.valeur)}`).join(' ')} />
        {valides.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.valeur)} r="5" fill="var(--surface)" stroke="var(--primary)" strokeWidth="3" />
            <text x={x(i)} y={y(p.valeur) - 10} textAnchor="middle" fontSize="12" fill="var(--text)">{Math.round(p.valeur)}</text>
            <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--text-muted)">{p.date}</text>
          </g>
        ))}
      </svg>
      {reference && <p className="small muted" style={{ margin: 0 }}>Bande verte : plage de référence adulte indicative.</p>}
    </figure>
  )
}
