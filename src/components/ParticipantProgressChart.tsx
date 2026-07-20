import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, CartesianGrid } from 'recharts'
import { format } from 'date-fns'
import { TrendingUp } from 'lucide-react'

interface ConversationPoint {
  date: string
  self_perception_index: number
}

const chartConfig: ChartConfig = {
  index: { label: 'Índice', color: 'hsl(var(--primary))' },
}

function fmtDate(dateStr: string, fmt: string): string {
  if (!dateStr) return '—'
  try {
    return format(new Date(dateStr), fmt)
  } catch {
    return '—'
  }
}

export function ParticipantProgressChart({
  conversations,
}: {
  conversations: ConversationPoint[]
}) {
  if (conversations.length === 0) {
    return (
      <div className="flex items-center justify-center h-full py-8 text-sm text-muted-foreground">
        Sem conversas registradas.
      </div>
    )
  }

  if (conversations.length === 1) {
    const c = conversations[0]
    return (
      <div className="flex items-center gap-3 py-2">
        <span className="text-sm text-muted-foreground min-w-[90px]">
          {fmtDate(c.date, 'dd/MM/yyyy')}:
        </span>
        <div className="flex-1 bg-stone-100 rounded-full h-3 overflow-hidden">
          <div
            className="bg-primary h-full rounded-full transition-all duration-700"
            style={{ width: `${(c.self_perception_index / 10) * 100}%` }}
          />
        </div>
        <span className="font-bold text-primary min-w-[2.5rem] text-right">
          {c.self_perception_index}/10
        </span>
      </div>
    )
  }

  const data = conversations.map((c) => ({
    shortDate: fmtDate(c.date, 'dd/MM'),
    fullDate: fmtDate(c.date, 'dd/MM/yyyy'),
    index: c.self_perception_index,
  }))

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <TrendingUp className="w-4 h-4" />
        <span>Evolução do Índice de Percepção</span>
      </div>
      <ChartContainer config={chartConfig} className="h-[160px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="shortDate" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis
              domain={[0, 10]}
              ticks={[0, 5, 10]}
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate ?? ''}
                />
              }
            />
            <Line
              type="monotone"
              dataKey="index"
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              dot={{ fill: 'hsl(var(--primary))', r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartContainer>
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span>Início: {conversations[0].self_perception_index}/10</span>
        <span>→</span>
        <span className="font-semibold text-primary">
          Atual: {conversations[conversations.length - 1].self_perception_index}/10
        </span>
      </div>
    </div>
  )
}
