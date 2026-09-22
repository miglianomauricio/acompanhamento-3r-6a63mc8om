import { useState } from 'react'
import { CheckCircle2, Clock, Calendar, AlertCircle, Loader2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { format } from 'date-fns'
import { updateCommitment } from '@/services/commitments'
import { useToast } from '@/hooks/use-toast'

interface NextStepCardProps {
  commitment?: any
  onStatusChange?: () => void
  showTitle?: boolean
  nextProgramDate?: string | null
  nextScheduledConversationDate?: string | null
}

export function NextStepCard({
  commitment,
  onStatusChange,
  showTitle = true,
  nextProgramDate,
  nextScheduledConversationDate,
}: NextStepCardProps) {
  const { toast } = useToast()
  const [updating, setUpdating] = useState(false)

  const hasExtraDates = Boolean(nextProgramDate || nextScheduledConversationDate)

  if (!commitment) {
    return (
      <div className="space-y-3">
        {showTitle && (
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-primary" /> Próximos Passos
            </h2>
          </div>
        )}

        <Card className="border-dashed border-stone-200 bg-stone-50/50">
          <CardContent className="p-6 text-center text-stone-500 space-y-3">
            <div>
              <Clock className="w-8 h-8 mx-auto text-stone-300 mb-2" />
              <p className="text-sm font-medium">
                Nenhum próximo passo definido na última conversa no momento.
              </p>
              <p className="text-xs text-stone-400 mt-1">
                Seus próximos compromissos e experimentações acordados nas conversas aparecerão
                aqui.
              </p>
            </div>

            {hasExtraDates && (
              <div className="pt-3 border-t border-stone-200/70 flex flex-wrap items-center justify-center gap-3 text-xs text-left">
                {nextProgramDate && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-metanoia-orange-50 border border-metanoia-orange-200 text-metanoia-orange-900">
                    <Calendar className="w-3.5 h-3.5 text-metanoia-orange-600 shrink-0" />
                    <span>
                      <strong className="font-semibold">Próximo encontro do programa: </strong>
                      {format(new Date(nextProgramDate), 'dd/MM/yyyy')}
                    </span>
                  </div>
                )}
                {nextScheduledConversationDate && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-metanoia-green-50 border border-metanoia-green-200 text-metanoia-green-900">
                    <Clock className="w-3.5 h-3.5 text-metanoia-green-600 shrink-0" />
                    <span>
                      <strong className="font-semibold">Próxima conversa agendada: </strong>
                      {format(new Date(nextScheduledConversationDate), 'dd/MM/yyyy')}
                    </span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  const isCompleted = commitment.status === 'realizado'
  const isPending = commitment.status === 'agendado' || commitment.status === 'em_andamento'

  const handleToggleStatus = async () => {
    setUpdating(true)
    const newStatus = isCompleted ? 'em_andamento' : 'realizado'
    try {
      await updateCommitment(commitment.id, {
        status: newStatus,
        completion_date: newStatus === 'realizado' ? new Date().toISOString() : null,
      })
      toast({
        description:
          newStatus === 'realizado' ? 'Parabéns! Passo marcado como realizado.' : 'Passo reaberto.',
      })
      if (onStatusChange) onStatusChange()
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao atualizar status do compromisso.', variant: 'destructive' })
    } finally {
      setUpdating(false)
    }
  }

  const originLabel =
    commitment.origin_type === 'conversa'
      ? 'Última conversa'
      : commitment.origin_type === 'encontro'
        ? 'Encontro do programa'
        : 'Conversa de acompanhamento'

  return (
    <div className="space-y-3">
      {showTitle && (
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-primary" /> Próximos Passos
          </h2>
          <Badge
            variant="outline"
            className={
              isCompleted
                ? 'border-metanoia-green-300 bg-metanoia-green-50 text-metanoia-green-800 font-medium'
                : commitment.status === 'em_andamento'
                  ? 'border-metanoia-orange-300 bg-metanoia-orange-50 text-metanoia-orange-700 font-medium'
                  : 'border-stone-300 bg-stone-50 text-stone-700 font-medium'
            }
          >
            {isCompleted
              ? 'Realizado'
              : commitment.status === 'em_andamento'
                ? 'Em andamento'
                : 'Ainda não iniciado'}
          </Badge>
        </div>
      )}

      <Card
        className={`overflow-hidden transition-all border-l-4 ${
          isCompleted
            ? 'border-l-metanoia-green-500 bg-metanoia-green-50/30 border-stone-200'
            : 'border-l-primary bg-white shadow-sm hover:shadow border-stone-200'
        }`}
      >
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2 text-xs text-stone-500">
                <span className="font-medium text-stone-700">Origem: {originLabel}</span>
                {commitment.deadline && (
                  <>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-stone-400" />
                      Prazo: {format(new Date(commitment.deadline), 'dd/MM/yyyy')}
                    </span>
                  </>
                )}
              </div>

              <p
                className={`text-base sm:text-lg font-medium leading-snug ${
                  isCompleted ? 'text-stone-500 line-through' : 'text-stone-900 font-serif'
                }`}
              >
                {commitment.description}
              </p>

              {commitment.result_expected && (
                <p className="text-xs sm:text-sm text-stone-600 italic bg-stone-50/80 p-2.5 rounded border border-stone-100">
                  <strong className="not-italic text-stone-700">Resultado esperado: </strong>
                  {commitment.result_expected}
                </p>
              )}

              {/* Datas adicionais: Próximo encontro do programa e Próxima conversa agendada */}
              {hasExtraDates && (
                <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
                  {nextProgramDate && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-metanoia-orange-50/90 border border-metanoia-orange-200 text-metanoia-orange-900 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-metanoia-orange-600 shrink-0" />
                      <span>
                        Próximo encontro: {format(new Date(nextProgramDate), 'dd/MM/yyyy')}
                      </span>
                    </div>
                  )}
                  {nextScheduledConversationDate && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-metanoia-green-50/90 border border-metanoia-green-200 text-metanoia-green-900 font-medium">
                      <Clock className="w-3.5 h-3.5 text-metanoia-green-600 shrink-0" />
                      <span>
                        Próxima conversa:{' '}
                        {format(new Date(nextScheduledConversationDate), 'dd/MM/yyyy')}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <Button
              variant={isCompleted ? 'outline' : 'default'}
              size="sm"
              onClick={handleToggleStatus}
              disabled={updating}
              className={`shrink-0 transition-all ${
                isCompleted
                  ? 'border-metanoia-green-300 text-metanoia-green-800 hover:bg-metanoia-green-50'
                  : 'bg-primary hover:bg-primary/90 text-white'
              }`}
            >
              {updating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isCompleted ? (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-1.5 text-metanoia-green-600" />
                  Concluído
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  Marcar como realizado
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
