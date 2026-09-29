import React, { useId } from 'react'

/**
 * Palette matching the Metanoia brand identity:
 * - Green segments based on Metanoia Green (Pantone 3308C: #004538)
 * - Orange/Amber segments based on Metanoia Orange (Pantone 2019C: #D76B00)
 * Preserves a smooth tonal progression across the 6 segments from #004538 to #D76B00.
 *
 * - Segment 0 (0-1.67): Verde Escuro Metanoia (#004538 - Pantone 3308C)
 * - Segment 1 (1.67-3.33): Verde Médio Metanoia (#1b6656)
 * - Segment 2 (3.33-5.0): Verde Transição Metanoia (#488b77)
 * - Segment 3 (5.0-6.67): Âmbar / Ouro Transição (#d49033)
 * - Segment 4 (6.67-8.33): Laranja Médio Metanoia (#dc7816)
 * - Segment 5 (8.33-10): Laranja Metanoia (#D76B00 - Pantone 2019C)
 */
export const ALTA_POTENCIA_SEGMENTS = [
  { color: '#004538', label: 'Início / Verde Metanoia (Pantone 3308C)' },
  { color: '#1b6656', label: 'Verde Médio' },
  { color: '#488b77', label: 'Verde Transição' },
  { color: '#d49033', label: 'Âmbar Transição' },
  { color: '#dc7816', label: 'Laranja Médio' },
  { color: '#D76B00', label: 'Laranja Metanoia (Pantone 2019C)' },
]

export interface SpeedometerGaugeProps {
  value: number
  max?: number
  min?: number
  size?: 'sm' | 'md' | 'lg' | 'responsive'
  showNeedle?: boolean
  showValueText?: boolean
  showScaleLabels?: boolean
  className?: string
  needleColor?: string
  valueLabel?: string
  subLabel?: string
  onClickScore?: (score: number) => void
  interactive?: boolean
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function describeDonutSegment(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number,
) {
  const p1 = polarToCartesian(cx, cy, rOuter, startAngle)
  const p2 = polarToCartesian(cx, cy, rOuter, endAngle)
  const p3 = polarToCartesian(cx, cy, rInner, endAngle)
  const p4 = polarToCartesian(cx, cy, rInner, startAngle)

  const largeArc = endAngle - startAngle > 180 ? 1 : 0

  return [
    `M ${p1.x} ${p1.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ')
}

export function AltaPotenciaSpeedometer({
  value,
  max = 10,
  min = 0,
  size = 'md',
  showNeedle = true,
  showValueText = false,
  showScaleLabels = false,
  className = '',
  needleColor = '#111827',
  valueLabel,
  subLabel,
  onClickScore,
  interactive = false,
}: SpeedometerGaugeProps) {
  const filterId = useId()
  const hasValue = value != null && typeof value === 'number' && !isNaN(value)
  const numericValue = hasValue ? value : null
  const clampedValue = Math.max(min, Math.min(value ?? 0, max))
  const percentage = (clampedValue - min) / (max - min || 1)

  // Semicircle from 180 degrees (left) to 360 degrees (right)
  const startDeg = 180
  const endDeg = 360
  const totalSweep = endDeg - startDeg // 180°
  const needleAngle = startDeg + percentage * totalSweep

  // SVG dimensions & coordinate space
  // ViewBox: 0 0 200 120 (semicircle centered at 100, 105)
  const cx = 100
  const cy = 100
  const rOuter = 82
  const rInner = 52

  // Segments calculation (6 segments = 30° each)
  const segmentCount = ALTA_POTENCIA_SEGMENTS.length
  const segmentSweep = totalSweep / segmentCount

  // Needle dimensions: sleek black tapered needle matching the reference image
  const needleLength = 74
  const needleTip = polarToCartesian(cx, cy, needleLength, needleAngle)
  const needleBack = polarToCartesian(cx, cy, -8, needleAngle)
  const needleLeft = polarToCartesian(cx, cy, 3.5, needleAngle - 90)
  const needleRight = polarToCartesian(cx, cy, 3.5, needleAngle + 90)

  // Arrowhead barb points for that sharp pointer style in reference image
  const arrowTip = needleTip
  const arrowLeftBarb = polarToCartesian(cx, cy, needleLength - 10, needleAngle - 4)
  const arrowRightBarb = polarToCartesian(cx, cy, needleLength - 10, needleAngle + 4)

  const sizeClasses = {
    sm: 'w-28 max-w-[112px]',
    md: 'w-44 max-w-[176px]',
    lg: 'w-64 max-w-[256px]',
    responsive: 'w-full',
  }

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!interactive || !onClickScore) return
    const rect = e.currentTarget.getBoundingClientRect()
    const clickX = ((e.clientX - rect.left) / rect.width) * 200
    const clickY = ((e.clientY - rect.top) / rect.height) * 115
    const dx = clickX - cx
    const dy = clickY - cy

    // Angle in degrees from positive X axis (0 to 180 in lower half, -180 to 0 in upper half)
    let rad = Math.atan2(dy, dx)
    let deg = (rad * 180) / Math.PI
    // Upper half has negative deg (-180 to 0) -> map to 180..360
    if (deg < 0) {
      deg = 360 + deg
    }
    // Clamp to semicircle range 180..360
    if (deg >= 180 && deg <= 360) {
      const p = (deg - 180) / 180
      const calculatedScore = Math.round(p * (max - min) + min)
      onClickScore(calculatedScore)
    } else if (deg < 90) {
      // Clicked near bottom right -> max
      onClickScore(max)
    } else if (deg > 90 && deg < 180) {
      // Clicked near bottom left -> min
      onClickScore(min)
    }
  }

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      <svg
        viewBox="0 0 200 115"
        className={`${sizeClasses[size]} overflow-visible ${interactive ? 'cursor-pointer hover:opacity-95' : ''}`}
        onClick={handleSvgClick}
        aria-label={`Velocímetro Alta Potência: ${clampedValue.toFixed(1)} de 10`}
        role="img"
      >
        <defs>
          <filter id={`needle-shadow-${filterId}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0.5"
              dy="1"
              stdDeviation="1"
              floodColor="#000000"
              floodOpacity="0.25"
            />
          </filter>
        </defs>

        {/* The 6 Colored Arc Segments */}
        <g className="segments">
          {ALTA_POTENCIA_SEGMENTS.map((seg, i) => {
            const segStart = startDeg + i * segmentSweep
            const segEnd = segStart + segmentSweep
            const pathData = describeDonutSegment(cx, cy, rOuter, rInner, segStart, segEnd)
            return (
              <path
                key={i}
                d={pathData}
                fill={seg.color}
                stroke={seg.color}
                strokeWidth="0.5"
                className="transition-colors duration-300"
              />
            )
          })}
        </g>

        {/* Optional Scale ticks / indicators (0, 5, 10) */}
        {showScaleLabels && (
          <g className="scale-labels text-[9px] font-semibold" fill="#64748b">
            <text
              x={cx - rOuter - 2}
              y={cy + 11}
              textAnchor="start"
              className="font-mono text-[9px]"
            >
              0
            </text>
            <text x={cx} y={cy - rOuter - 3} textAnchor="middle" className="font-mono text-[9px]">
              5
            </text>
            <text x={cx + rOuter + 2} y={cy + 11} textAnchor="end" className="font-mono text-[9px]">
              10
            </text>
          </g>
        )}

        {/* Needle matching reference image (tapered shaft + arrowhead pointer + small center hub) */}
        {showNeedle && (
          <g
            className="needle transition-transform duration-500 ease-out"
            filter={`url(#needle-shadow-${filterId})`}
          >
            {hasValue ? (
              <>
                {/* Main needle shaft */}
                <path
                  d={`M ${needleLeft.x} ${needleLeft.y} L ${needleTip.x} ${needleTip.y} L ${needleRight.x} ${needleRight.y} L ${needleBack.x} ${needleBack.y} Z`}
                  fill={needleColor}
                />
                {/* Arrowhead barbed tip for crisp reference style */}
                <path
                  d={`M ${arrowTip.x} ${arrowTip.y} L ${arrowLeftBarb.x} ${arrowLeftBarb.y} L ${cx} ${cy} L ${arrowRightBarb.x} ${arrowRightBarb.y} Z`}
                  fill={needleColor}
                  opacity="0.1"
                />
                <line
                  x1={needleLeft.x}
                  y1={needleLeft.y}
                  x2={arrowTip.x}
                  y2={arrowTip.y}
                  stroke={needleColor}
                  strokeWidth="0.5"
                />
                {/* Center Pivot Hub */}
                <circle cx={cx} cy={cy} r="3.5" fill={needleColor} />
                <circle cx={cx} cy={cy} r="1.5" fill="#ffffff" />
              </>
            ) : (
              /* Pivot hub neutro para estado nulo */
              <>
                <circle cx={cx} cy={cy} r="3.5" fill="#a8a29e" />
                <circle cx={cx} cy={cy} r="1.5" fill="#ffffff" />
              </>
            )}
          </g>
        )}

        {/* Optional center value text */}
        {showValueText && (
          <g className="value-display">
            {hasValue && numericValue !== null ? (
              <text
                x={cx}
                y={cy + 12}
                textAnchor="middle"
                className="text-base font-bold font-mono fill-stone-900 dark:fill-stone-100"
                fontSize="16"
                fontWeight="700"
              >
                {numericValue.toFixed(1).replace(/\.0$/, '')}
              </text>
            ) : (
              <text
                x={cx}
                y={cy + 12}
                textAnchor="middle"
                className="text-[11px] font-semibold fill-stone-400 dark:fill-stone-500 italic"
                fontSize="11"
              >
                Sem registro
              </text>
            )}
          </g>
        )}
      </svg>

      {/* Label and subLabel underneath */}
      {(valueLabel || subLabel) && (
        <div className="text-center mt-1">
          {valueLabel && (
            <div className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
              {valueLabel}
            </div>
          )}
          {subLabel && <div className="text-[11px] text-muted-foreground truncate">{subLabel}</div>}
        </div>
      )}
    </div>
  )
}
