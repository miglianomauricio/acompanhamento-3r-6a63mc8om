/**
 * Faixa ilustrada da base do dashboard: montanhas em degradê verde, trilha dourada
 * tracejada e 5 marcadores (interesse, conexão, desenvolvimento, evolução, expansão).
 * Tudo em SVG inline, sem asset externo.
 */
const MARKERS = [
  { label: 'interesse', x: 120, y: 150, color: '#15803d' },
  { label: 'conexão', x: 360, y: 132, color: '#ea580c' },
  { label: 'desenvolvimento', x: 600, y: 150, color: '#065f46' },
  { label: 'evolução', x: 840, y: 124, color: '#1d4ed8' },
  { label: 'expansão', x: 1080, y: 138, color: '#6d28d9' },
]

export function JourneyLandscape() {
  return (
    <div className="relative w-full overflow-hidden rounded-3xl">
      <svg
        viewBox="0 0 1200 240"
        role="img"
        aria-label="Trilha da jornada: interesse, conexão, desenvolvimento, evolução e expansão"
        className="block h-auto w-full"
      >
        <defs>
          <linearGradient id="home-mountain-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#065f46" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="home-mountain-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#047857" />
            <stop offset="100%" stopColor="#022c22" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="1200" height="240" fill="#fdfbf4" />

        {/* Montanhas de fundo */}
        <path
          d="M0,120 C120,70 220,110 330,80 S540,60 640,100 S860,70 960,95 S1120,60 1200,90 L1200,240 L0,240 Z"
          fill="url(#home-mountain-far)"
        />
        {/* Montanhas da frente */}
        <path
          d="M0,160 C100,120 200,150 300,130 S480,100 600,140 S820,110 920,135 S1120,120 1200,150 L1200,240 L0,240 Z"
          fill="url(#home-mountain-near)"
          opacity="0.9"
        />

        {/* Trilha dourada serpenteante */}
        <path
          d="M40,170 C200,120 280,160 420,140 S700,110 820,140 S1050,110 1180,150"
          fill="none"
          stroke="#facc15"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.9"
        />
        {/* Linha pontilhada sobre a trilha */}
        <path
          d="M40,170 C200,120 280,160 420,140 S700,110 820,140 S1050,110 1180,150"
          fill="none"
          stroke="#fef9c3"
          strokeWidth="2"
          strokeDasharray="2 10"
          strokeLinecap="round"
        />

        {/* Marcadores */}
        {MARKERS.map((m) => (
          <g key={m.label}>
            <circle cx={m.x} cy={m.y} r="22" fill={m.color} stroke="#ffffff" strokeWidth="4" />
            <circle cx={m.x} cy={m.y} r="6" fill="#fef3c7" />
            <text
              x={m.x}
              y={m.y + 52}
              textAnchor="middle"
              fontSize="22"
              fontWeight="600"
              fill="#ffffff"
              style={{ paintOrder: 'stroke', stroke: '#022c22', strokeWidth: 4 }}
            >
              {m.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
