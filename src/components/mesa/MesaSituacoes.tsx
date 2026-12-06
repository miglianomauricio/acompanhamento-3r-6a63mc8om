import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

/**
 * Selos das TRÊS situações distintas (Bloco 3.4 — Entrega 2):
 *   1. situação CADASTRAL da obra        (deriva de person_companies — listagem)
 *   2. situação de CADA VÍNCULO          (person_companies.relationship_type)
 *   3. situação de CADA PROCESSO EDUCATIVO (participant_programs.status)
 * Sempre separados visualmente — nunca fundidos em um único rótulo.
 */

const TONO_VINCULO: Record<string, string> = {
  atual: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  historica: 'border-amber-200 bg-amber-50 text-amber-800',
}

const ROTULO_VINCULO: Record<string, string> = {
  atual: 'Vínculo atual',
  historica: 'Vínculo histórico',
}

export function SituacaoVinculoBadge({ situacao }: { situacao: string }) {
  return (
    <Badge variant="outline" className={cn('shrink-0 text-[11px]', TONO_VINCULO[situacao])}>
      {ROTULO_VINCULO[situacao] || situacao}
    </Badge>
  )
}

const TONO_PROCESSO: Record<string, string> = {
  ativo: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  concluido: 'border-stone-200 bg-stone-50 text-stone-600',
  pausado: 'border-amber-200 bg-amber-50 text-amber-800',
  cancelado: 'border-red-200 bg-red-50 text-red-700',
}

const ROTULO_PROCESSO: Record<string, string> = {
  ativo: 'Processo ativo',
  concluido: 'Processo concluído',
  pausado: 'Processo pausado',
  cancelado: 'Processo cancelado',
}

export function SituacaoProcessoBadge({ status }: { status: string }) {
  if (!status) return <span className="text-stone-400">—</span>
  return (
    <Badge variant="outline" className={cn('shrink-0 text-[11px]', TONO_PROCESSO[status])}>
      {ROTULO_PROCESSO[status] || status}
    </Badge>
  )
}
