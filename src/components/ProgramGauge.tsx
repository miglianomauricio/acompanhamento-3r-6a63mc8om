import type { ReactNode } from 'react'
import { Users } from 'lucide-react'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'

interface ProgramGaugeProps {
  value: number
  max?: number
  label: ReactNode
  participantCount: number
  isAltaPotencia?: boolean
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function arcPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  if (Math.abs(endAngle - startAngle) < 0.01) return ''
  const start = polarToCartesian(cx, cy, r, startAngle)
  const end = polarToCartesian(cx, cy, r, endAngle)
  const largeArc = endAngle - startAngle > 180 ? 1 : 0
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`
}

export function ProgramGauge({
  value,
  max = 10,
  label,
  participantCount,
  isAltaPotencia = false,
}: ProgramGaugeProps) {
  if (isAltaPotencia) {
    return (
      <div className="flex flex-col items-center">
        <AltaPotenciaSpeedometer
          value={value}
          max={max}
          size="md"
          showNeedle
          showScaleLabels
          showValueText
        />
        <div className="text-center mt-2">
          <p className="text-sm font-medium text-foreground truncate max-w-[180px]">{label}</p>
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground mt-1">
            <Users className="w-3.5 h-3.5" />
            <span>{participantCount} participantes</span>
          </div>
        </div>
      </div>
    )
  }

  const clampedValue = Math.max(0, Math.min(value, max))
  const percentage = clampedValue / max
  const valueAngle = 180 + percentage * 180

  const cx = 100
  const cy = 90
  const r = 72
  const needleLength = 58

  const needleEnd = polarToCartesian(cx, cy, needleLength, valueAngle)
  const color = clampedValue >= 7 ? '#004538' : clampedValue >= 4 ? '#D76B00' : '#ef4444'

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 130" className="w-full max-w-[200px]">
        <path
          d={arcPath(cx, cy, r, 180, 360)}
          fill="none"
          stroke="#e7e5e4"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {clampedValue > 0 && (
          <path
            d={arcPath(cx, cy, r, 180, valueAngle)}
            fill="none"
            stroke={color}
            strokeWidth="12"
            strokeLinecap="round"
          />
        )}
        {[0, 2.5, 5, 7.5, 10].map((tick) => {
          const tickAngle = 180 + (tick / max) * 180
          const tickStart = polarToCartesian(cx, cy, r - 15, tickAngle)
          const tickEnd = polarToCartesian(cx, cy, r - 21, tickAngle)
          return (
            <line
              key={tick}
              x1={tickStart.x}
              y1={tickStart.y}
              x2={tickEnd.x}
              y2={tickEnd.y}
              stroke="#a8a29e"
              strokeWidth="1.5"
            />
          )
        })}
        <line
          x1={cx}
          y1={cy}
          x2={needleEnd.x}
          y2={needleEnd.y}
          stroke="hsl(var(--primary))"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r="5" fill="hsl(var(--primary))" />
        <text
          x={cx}
          y={cy + 28}
          textAnchor="middle"
          fill="hsl(var(--foreground))"
          fontSize="22"
          fontWeight="700"
        >
          {clampedValue.toFixed(1)}
        </text>
        <text x={cx} y={cy + 42} textAnchor="middle" fill="#a8a29e" fontSize="9">
          índice médio
        </text>
      </svg>
      <div className="text-center -mt-1">
        <p className="text-sm font-medium text-foreground truncate max-w-[180px]">{label}</p>
        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground mt-1">
          <Users className="w-3.5 h-3.5" />
          <span>{participantCount} participantes</span>
        </div>
      </div>
    </div>
  )
}
