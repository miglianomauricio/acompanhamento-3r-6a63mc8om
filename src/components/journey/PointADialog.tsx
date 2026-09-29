import React from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Calendar, Compass, MessageSquare, Sparkles, Target, Award, ArrowRight } from 'lucide-react'
import { format } from 'date-fns'
import { PointARecord } from '@/services/anamnesis'

interface PointADialogProps {
  pointA: PointARecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onRevisitConversation?: () => void
}

export function PointADialog({
  pointA,
  open,
  onOpenChange,
  onRevisitConversation,
}: PointADialogProps) {
  if (!pointA) return null

  const sections = pointA.content?.sections || ({} as any)
  const formattedDate = pointA.registrado_em
    ? format(new Date(pointA.registrado_em), 'dd/MM/yyyy')
    : 'Data não informada'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl w-[95vw] p-0 overflow-hidden sm:rounded-2xl max-h-[92vh] flex flex-col">
        {/* Header com identidade Metanoia Alta Potência */}
        <DialogHeader className="p-6 pb-4 bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 text-white">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-metanoia-orange-500 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-metanoia-orange-400">
                Ponto de Partida • Alta Potência
              </span>
            </div>
            {pointA.versao > 1 && (
              <Badge variant="outline" className="text-white/80 border-white/20 text-[10px]">
                Versão {pointA.versao} (Correção)
              </Badge>
            )}
          </div>

          <DialogTitle className="text-2xl font-serif font-bold text-white tracking-tight mt-1 flex items-center gap-2">
            <Compass className="w-6 h-6 text-metanoia-orange-500" />
            SEU PONTO A
          </DialogTitle>

          <DialogDescription className="text-stone-300 text-xs sm:text-sm mt-0.5">
            Registrado em {formattedDate}
          </DialogDescription>
        </DialogHeader>

        {/* 4 Seções Oficiais do Ponto A (verbatim) */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs sm:text-sm">
          {/* 1. MEU MOMENTO */}
          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200/90 space-y-1.5 shadow-2xs">
            <div className="flex items-center gap-1.5 text-stone-900 font-serif font-bold text-xs uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-metanoia-orange-500" />
              <span>MEU MOMENTO</span>
            </div>
            <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
              {sections.meu_momento?.texto || 'Não identificado neste período.'}
            </p>
          </div>

          {/* 2. O QUE MAIS MERECE MINHA ATENÇÃO */}
          <div className="p-4 rounded-xl bg-metanoia-orange-50/70 border border-metanoia-orange-200/90 space-y-1.5 shadow-2xs">
            <div className="flex items-center gap-1.5 text-metanoia-orange-900 font-serif font-bold text-xs uppercase tracking-wider">
              <Target className="w-3.5 h-3.5 text-metanoia-orange-600" />
              <span>O QUE MAIS MERECE MINHA ATENÇÃO</span>
            </div>
            <p className="text-stone-800 leading-relaxed whitespace-pre-wrap">
              {sections.atencao?.texto || 'Não identificado neste período.'}
            </p>
          </div>

          {/* 3. O QUE QUERO CONSTRUIR */}
          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200/90 space-y-1.5 shadow-2xs">
            <div className="flex items-center gap-1.5 text-stone-900 font-serif font-bold text-xs uppercase tracking-wider">
              <Compass className="w-3.5 h-3.5 text-metanoia-orange-500" />
              <span>O QUE QUERO CONSTRUIR</span>
            </div>
            <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
              {sections.quero_construir?.texto || 'Não identificado neste período.'}
            </p>
          </div>

          {/* 4. VOU SABER QUE VALEU A PENA QUANDO... */}
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/90 space-y-1.5 shadow-2xs">
            <div className="flex items-center gap-1.5 text-emerald-900 font-serif font-bold text-xs uppercase tracking-wider">
              <Award className="w-3.5 h-3.5 text-emerald-600" />
              <span>VOU SABER QUE VALEU A PENA QUANDO...</span>
            </div>
            <p className="text-stone-800 leading-relaxed whitespace-pre-wrap">
              {sections.valeu_a_pena?.texto || 'Não identificado neste período.'}
            </p>
          </div>
        </div>

        {/* Rodapé com botão verbatim [ Revisitar minha conversa inicial ] */}
        <DialogFooter className="p-5 border-t border-stone-200 bg-stone-50/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          {onRevisitConversation ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false)
                onRevisitConversation()
              }}
              className="text-xs text-stone-700 border-stone-300 hover:bg-stone-100 flex items-center gap-1.5 w-full sm:w-auto"
            >
              <MessageSquare className="w-3.5 h-3.5 text-stone-500" />[ Revisitar minha conversa
              inicial ]
            </Button>
          ) : (
            <div />
          )}

          <Button
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs bg-stone-900 hover:bg-stone-800 text-white w-full sm:w-auto"
          >
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
