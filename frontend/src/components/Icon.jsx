// Pictogrammes SVG maison (aucune dépendance). Décoratifs par défaut (aria-hidden).
const P = {
  heart: 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2 0 3.4 1.1 4.3 2.4.9-1.3 2.3-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z',
  pulse: 'M2 12h4l2-5 4 10 3-7 2 2h5',
  chat: 'M4 5h16v11H9l-5 4V5z',
  file: 'M6 2h8l4 4v16H6V2zm8 0v4h4',
  upload: 'M12 16V4m0 0l-5 5m5-5l5 5M4 20h16',
  phone: 'M5 3h4l2 5-3 2a12 12 0 006 6l2-3 5 2v4a2 2 0 01-2 2A18 18 0 013 5a2 2 0 012-2z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 0116 0',
  clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zm0-15v5l3 3',
  shield: 'M12 2l8 3v6c0 5-3.5 9.5-8 11-4.5-1.5-8-6-8-11V5l8-3z',
  info: 'M12 22a10 10 0 100-20 10 10 0 000 20zm0-11v6m0-9.5v.5',
  alert: 'M12 3l10 18H2L12 3zm0 7v5m0 3v.5',
  check: 'M4 12l5 5L20 6',
  x: 'M6 6l12 12M18 6L6 18',
  arrow: 'M5 12h14m-6-6l6 6-6 6',
  mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3',
  speaker: 'M4 9h4l5-4v14l-5-4H4V9zm12 0a4 4 0 010 6m2-9a8 8 0 010 12',
  sun: 'M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2m0 18v2M4.2 4.2l1.4 1.4m12.8 12.8l1.4 1.4M1 12h2m18 0h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z',
  eye: 'M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zm11 3a3 3 0 100-6 3 3 0 000 6z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  download: 'M12 4v12m0 0l-5-5m5 5l5-5M4 20h16',
  trash: 'M4 7h16M9 7V4h6v3m-8 0l1 13h8l1-13',
  book: 'M4 4h7a3 3 0 013 3v13a2 2 0 00-2-2H4V4zm16 0h-7a3 3 0 00-3 3v13a2 2 0 012-2h8V4z',
  compare: 'M8 3v18M16 3v18M3 8h5m8 0h5M3 16h5m8 0h5',
  zoomIn: 'M11 19a8 8 0 100-16 8 8 0 000 16zm10 2l-4.3-4.3M11 8v6m-3-3h6',
  zoomOut: 'M11 19a8 8 0 100-16 8 8 0 000 16zm10 2l-4.3-4.3M8 11h6',
  cube: 'M12 2l9 5v10l-9 5-9-5V7l9-5zm0 0v20M3 7l9 5 9-5',
}

export default function Icon({ name, size = 22, title, ...rest }) {
  const d = P[name] ?? P.info
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={name === 'heart' ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} focusable="false" {...rest}>
      {title && <title>{title}</title>}
      <path d={d} />
    </svg>
  )
}
