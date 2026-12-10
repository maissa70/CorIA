// Pictogrammes SVG maison, trait arrondi homogène (aucune dépendance). Décoratifs par défaut (aria-hidden).
const P = {
  heart: 'M12 20.5s-7.6-4.6-9.5-9.3C1 7.5 3.4 4 7 4c2 0 3.6 1.1 5 2.8C13.4 5.1 15 4 17 4c3.6 0 6 3.5 4.5 7.2-1.9 4.7-9.5 9.3-9.5 9.3z',
  pulse: 'M2 12h4l2.2-5 3.6 10 3-7 1.7 2H22',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.8A8 8 0 1 1 21 12z',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4',
  upload: 'M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  phone: 'M5 3h3.5l2 5-2.5 1.5a11 11 0 0 0 6.5 6.5L16 13.5l5 2V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7.5 8.5a7.5 7.5 0 0 1 15 0',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13v4.5l3 2',
  shield: 'M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6L12 3z',
  shieldCheck: 'M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6L12 3zm-3.2 9 2.2 2.2 4.2-4.4',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-10v5.5M12 7.6v.4',
  alert: 'M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0zM12 9.5v4M12 17v.4',
  check: 'M4.5 12.5l5 5L19.5 7',
  checkCircle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm-4-9.2 2.7 2.7L16 9.2',
  x: 'M6 6l12 12M18 6L6 18',
  arrow: 'M5 12h14m-5.5-5.5L19 12l-5.5 5.5',
  arrowLeft: 'M19 12H5m5.5-5.5L5 12l5.5 5.5',
  chevron: 'M9 5.5 15.5 12 9 18.5',
  chevronDown: 'M5.5 9 12 15.5 18.5 9',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  speaker: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5zm12 0a3.5 3.5 0 0 1 0 5m2.5-8a7.5 7.5 0 0 1 0 11',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.6 6.6 0 0 0 10.7 10.7z',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  menu: 'M4 6.5h16M4 12h16M4 17.5h16',
  download: 'M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1',
  trash: 'M4 7h16M9.5 7V4.5h5V7m-8 0 1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7M10 11v6m4-6v6',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15zM4 20.5A2.5 2.5 0 0 0 6.5 21H20',
  compare: 'M8 3v18M16 3v18M3 8h5m8 0h5M3 16h5m8 0h5',
  zoomIn: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zm10.5 3-5.2-5.2M10.5 7.5v6m-3-3h6',
  zoomOut: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zm10.5 3-5.2-5.2M7.5 10.5h6',
  cube: 'M12 2.5l8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3L12 2.5zm0 0v19M3.5 7.3 12 12l8.5-4.7',
  home: 'M3.5 10.5 12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5A1.5 1.5 0 0 1 3.5 19v-8.5z',
  chart: 'M4 20.5h16M7 16.5v-5m5 5V7m5 9.5v-8',
  trend: 'M3 17l6-6 4 4 8-8m0 0h-5.5M21 7v5.5',
  calendar: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12zM4 10h16M8 3v4m8-4v4',
  history: 'M3.5 12a8.5 8.5 0 1 0 2.5-6M3.5 4v4.5H8M12 7.5V12l3 2',
  report: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M8.5 15.5l2-2.5 2 1.5 3-3.5',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  bell: 'M6 10a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 16 6 10zm4.3 10.5a2 2 0 0 0 3.4 0',
  logout: 'M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15M10 16.5 14.5 12 10 7.5M14.5 12H4',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zm6.5 11 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z',
  send: 'M21 3 10.5 13.5M21 3l-6.5 18-4-7.5-7.5-4L21 3z',
  plus: 'M12 5v14M5 12h14',
  play: 'M7 4.5v15l12.5-7.5L7 4.5z',
  pause: 'M8 5v14m8-14v14',
  ruler: 'M3 16.5 16.5 3 21 7.5 7.5 21 3 16.5zM7 12.5l2 2M10 9.5l2 2M13 6.5l2 2',
  layers: 'M12 3 2.5 8l9.5 5 9.5-5L12 3zm-9.5 9 9.5 5 9.5-5m-19 4 9.5 5 9.5-5',
  sidebar: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-13zM9.5 4v16',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  share: 'M18 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  eyeOpen: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  text: 'M4 7V5h16v2M9 19h6M12 5v14',
  stethoscope: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v2.5a4.5 4.5 0 0 0 9 0V13m0 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  brain: 'M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3 3 0 0 0 7 18a3 3 0 0 0 5 1.5V5.5a3 3 0 0 0-3-1zm6 0a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2A3 3 0 0 1 17 18a3 3 0 0 1-5 1.5',
}

export default function Icon({ name, size = 22, title, strokeWidth = 1.9, ...rest }) {
  const d = P[name] ?? P.info
  const plein = name === 'heart' && rest.fill !== 'none'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={plein ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth={name === 'dots' ? 3 : strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} focusable="false" {...rest}>
      {title && <title>{title}</title>}
      <path d={d} />
    </svg>
  )
}

/** Logo CorIA : cœur lumineux traversé d'un tracé ECG. */
export function Logo({ size = 40, uid = 'l' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`lg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#67DDF5" />
          <stop offset="0.55" stopColor="#3B82F6" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <path d="M24 41s-15-9-18.6-18.2C2.7 15.6 7.2 8 14.3 8c4 0 7.2 2.2 9.7 5.6C26.5 10.2 29.7 8 33.7 8c7.1 0 11.6 7.6 8.9 14.8C39 32 24 41 24 41z"
        fill={`url(#lg-${uid})`} />
      <path d="M8 24h8l2.6-5.5 4.4 11 3.4-8 2 2.5H40" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
