import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  BookOpenCheck,
  Compass,
  FileText,
  Gauge,
  History,
  Lightbulb,
  MessageCircle,
} from 'lucide-react'
import type { MesaLeaderTrajectoryItem } from '@/services/mesa-lider'

/**
 * Bloco 3.3d — linha do tempo unificada da trajetória educativa,
 * extraída de MesaLider.tsx para reuso na Mesa da Pessoa.
 * Fonte: getMesaLeaderData(participantId) — sem duplicar dados.
 */

const KIND_CONFIG: Record<
  MesaLeaderTrajectoryItem['kind'],
  { icon: typeof History; rotulo: string; classe: string }
> = {
  raiox: { icon: Gauge, rotulo: 'Raio-X', classe: 'text-amber-600 bg-amber-50' },
  conversa: { icon: MessageCircle, rotulo: 'Conversa', classe: 'text-blue-600 bg-blue-50' },
  descoberta: { icon: Lightbulb, rotulo: 'Descoberta', classe: 'text-violet-600 bg-violet-50' },
  compromisso: {
    icon: BookOpenCheck,
    rotulo: 'Compromisso',
    classe: 'text-emerald-600 bg-emerald-50',
  },
  balanco: { icon: Compass, rotulo: 'Balanço', classe: 'text-rose-600 bg-rose-50' },
  pesquisa: { icon: FileText, rotulo: 'Pesquisa', classe: 'text-cyan-600 bg-cyan-50' },
  interacao: { icon: History, rotulo: 'Interação', classe: 'text-orange-600 bg-orange-50' },
}

function formataData(value?: string): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value.substring(0, 10)
  return d.toLocaleDateString('pt-BR')
}

export function MesaLiderTimeline({ timeline }: { timeline: MesaLeaderTrajectoryItem[] }) {
  return (
    <Card className="border-border/80 shadow-xs">
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-amber-600" />
            Linha do tempo da trajetória
          </span>
          <Badge variant="secondary" className="text-[10px]">
            {timeline.length} registros
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {timeline.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">
            Nenhum registro educativo ainda para esta pessoa.
          </p>
        ) : (
          <ol className="relative border-l border-border/60 ml-2 space-y-3">
            {timeline.slice(0, 25).map((item) => {
              const cfg = KIND_CONFIG[item.kind] ?? KIND_CONFIG.conversa
              const Icon = cfg.icon
              return (
                <li key={`${item.kind}-${item.id}`} className="ml-4">
                  <span
                    className={`absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full border border-border/60 ${cfg.classe}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="text-xs space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-foreground">{item.title}</span>
                      <Badge variant="outline" className="text-[10px] px-1 py-0">
                        {cfg.rotulo}
                      </Badge>
                      {item.programName && (
                        <span className="text-[10px] text-muted-foreground">
                          • {item.programName}
                        </span>
                      )}
                    </div>
                    {item.subtitle && (
                      <p className="text-[11px] text-muted-foreground">{item.subtitle}</p>
                    )}
                    {item.contentPreview && (
                      <p className="text-[11px] text-muted-foreground line-clamp-2">
                        {item.contentPreview}
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground/80">{formataData(item.date)}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
        {timeline.length > 25 && (
          <p className="mt-3 text-[11px] text-muted-foreground">
            Mostrando os 25 registros mais recentes de {timeline.length}.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
