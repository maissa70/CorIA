/** Illustration originale de la cardiologue virtuelle CorIA (SVG, animations discrètes).
 *  « parle » anime la bouche pendant la génération d'une réponse. Décorative : le texte voisin porte l'information. */
export default function DoctorAvatar({ parle = false, className = '', uid = 'doc', buste = true }) {
  return (
    <svg className={`doctor ${className}`} data-parle={parle} viewBox={buste ? '0 0 200 240' : '46 16 108 136'} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`peau-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F8DCC8" />
          <stop offset="1" stopColor="#EFC3A6" />
        </linearGradient>
        <linearGradient id={`blouse-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E3ECFB" />
        </linearGradient>
        <linearGradient id={`cheveux-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4A3431" />
          <stop offset="1" stopColor="#2A1D1C" />
        </linearGradient>
        <radialGradient id={`aura-${uid}`} cx="0.5" cy="0.55" r="0.5">
          <stop offset="0" stopColor="#67DDF5" stopOpacity="0.45" />
          <stop offset="1" stopColor="#67DDF5" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="130" rx="96" ry="104" fill={`url(#aura-${uid})`} />
      <g className="doc-breathe">
        {buste && (
          <g>
            <path d="M22 240c2-44 30-70 78-72 48 2 76 28 78 72z" fill={`url(#blouse-${uid})`} stroke="#C9D6EF" strokeWidth="1.5" />
            <path d="M80 170 100 214 120 170z" fill="#1E3A8A" />
            <path d="M80 170 66 240h22l12-26zM120 170l14 70h-22l-12-26z" fill="#F4F7FE" stroke="#C9D6EF" strokeWidth="1.2" />
            <path d="M80 172c-4 26 6 44 20 46 14-2 24-20 20-46" fill="none" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="100" cy="219" r="6.5" fill="#A5B4CB" stroke="#334155" strokeWidth="2.4" />
            <path d="M139 198c-3-4-9-2-8 3 1 4 8 8 8 8s7-4 8-8c1-5-5-7-8-3z" fill="#3B82F6" />
            <rect x="128" y="211" width="22" height="5" rx="2" fill="#BFDBFE" />
          </g>
        )}
        <rect x="88" y="138" width="24" height="38" rx="11" fill="#E9B998" />
        <path d="M60 110c-6-48 18-62 40-62 24 0 50 12 42 64-4 22-10 36-16 44 4-22 2-40-8-52-14 8-38 10-52 6-4 10-4 22-2 34-4-8-4-22-4-34z" fill={`url(#cheveux-${uid})`} />
        <circle cx="100" cy="44" r="19" fill={`url(#cheveux-${uid})`} />
        <ellipse cx="64" cy="114" rx="6" ry="9" fill="#EFC3A6" />
        <ellipse cx="136" cy="114" rx="6" ry="9" fill="#EFC3A6" />
        <ellipse cx="100" cy="110" rx="36" ry="42" fill={`url(#peau-${uid})`} />
        <path d="M64 102c4-26 22-40 40-38 20 2 34 16 32 40-10-14-24-22-40-22-12 6-24 12-32 20z" fill={`url(#cheveux-${uid})`} />
        <path d="M78 98q8-5 16 0M106 98q8-5 16 0" fill="none" stroke="#3A2826" strokeWidth="2.6" strokeLinecap="round" />
        <g className="doc-eyes">
          <ellipse cx="86" cy="111" rx="4.6" ry="5.6" fill="#1F2937" />
          <ellipse cx="114" cy="111" rx="4.6" ry="5.6" fill="#1F2937" />
          <circle cx="87.6" cy="109" r="1.5" fill="#fff" />
          <circle cx="115.6" cy="109" r="1.5" fill="#fff" />
        </g>
        <path d="M100 116c-1 6-3 9-5 10" fill="none" stroke="#D49A7C" strokeWidth="2" strokeLinecap="round" />
        <circle cx="76" cy="126" r="7" fill="#F472B6" opacity="0.18" />
        <circle cx="124" cy="126" r="7" fill="#F472B6" opacity="0.18" />
        <g className="doc-mouth">
          <path d="M90 133q10 9 20 0" fill="#C2566E" stroke="#B04A62" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  )
}
