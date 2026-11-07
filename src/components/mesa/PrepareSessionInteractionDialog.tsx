import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Loader2, BookOpen } from 'lucide-react'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import { saveMesaSessionInteractionPlan } from '@/services/mesa-programa'
import { useToast } from '@/hooks/use-toast'
import { useNavigate } from 'react-router-dom'
import type { SessionRecord } from '@/services/educator-workplace'

interface PrepareSessionInteractionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  programId: string
  programName: string
  session?: SessionRecord | null
  cohortId?: string
  currentEducatorId?: string
  onSuccess: () => void
}

export function PrepareSessionInteractionDialog({
  open,
  onOpenChange,
  programId,
  programName,
  session,
  cohortId,
  currentEducatorId,
  onSuccess,
}: PrepareSessionInteractionDialogProps) {
  const { toast } = useToast()
  const [title, setTitle] = useState(
    session ? `Preparação: ${session.title}` : `Preparação de Encontro — ${programName}`,
  )
  const [educationalIntention, setEducationalIntention] = useState('')
  const [plannedQuestionsExperiences, setPlannedQuestionsExperiences] = useState('')
  const [freeNotes, setFreeNotes] = useState('')
  const [plannedDate, setPlannedDate] = useState(() =>
    session?.date ? session.date.substring(0, 10) : new Date().toISOString().substring(0, 10),
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const navigate = useNavigate()

  const handleOpenCaderno = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setIsSubmitting(true)
    try {
      const plan = await saveMesaSessionInteractionPlan({
        programId,
        sessionId: session?.id,
        cohortId: cohortId || session?.cohort_id,
        title: title.trim() || `Preparação — ${programName}`,
        educationalIntention: educationalIntention.trim() || undefined,
        plannedQuestionsExperiences: plannedQuestionsExperiences.trim() || undefined,
        freeNotes: freeNotes.trim() || undefined,
        plannedDate,
        educatorId: currentEducatorId,
      })

      onOpenChange(false)
      toast({
        title: 'Caderno de Trabalho iniciado',
        description: 'Abrindo ambiente de preparação nos 4 momentos para o encontro.',
      })
      navigate(`/caderno/${plan.id}`)
    } catch (err: any) {
      console.error('Erro ao abrir caderno para encontro:', err)
      toast({
        title: 'Falha ao abrir Caderno',
        description: err?.message || 'Não foi possível criar o planejamento.',
        variant: 'destructive',
      })
      setIsSubmitting(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast({
        title: 'Título obrigatório',
        description: 'Informe um título para o planejamento do encontro.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      await saveMesaSessionInteractionPlan({
        programId,
        sessionId: session?.id,
        cohortId: cohortId || session?.cohort_id,
        title: title.trim(),
        educationalIntention: educationalIntention.trim() || undefined,
        plannedQuestionsExperiences: plannedQuestionsExperiences.trim() || undefined,
        freeNotes: freeNotes.trim() || undefined,
        plannedDate,
        educatorId: currentEducatorId,
      })

      toast({
        title: 'Encontro preparado',
        description: 'Planejamento salvo com sucesso no histórico do programa/encontro.',
      })
      onOpenChange(false)
      setEducationalIntention('')
      setPlannedQuestionsExperiences('')
      setFreeNotes('')
      onSuccess()
    } catch (err: any) {
      console.error('Erro ao planejar encontro:', err)
      toast({
        title: 'Falha ao salvar planejamento',
        description: err?.message || 'Não foi possível salvar o planejamento.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[580px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-serif">Preparar Encontro Coletivo</DialogTitle>
          <p className="text-sm text-muted-foreground">
            {session ? (
              <>
                Planejamento pedagógico para o encontro <strong>{session.title}</strong> do programa{' '}
                <strong>{programName}</strong>.
              </>
            ) : (
              <>
                Planejamento pedagógico de encontro para o programa <strong>{programName}</strong>.
              </>
            )}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="session-plan-title">Título / Foco do Encontro *</Label>
            <Input
              id="session-plan-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Encontro 2 — Imersão em Linha d'Água e Trama de Valores"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="session-plan-date">Data Prevista</Label>
            <Input
              id="session-plan-date"
              type="date"
              value={plannedDate}
              onChange={(e) => setPlannedDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="session-plan-intention">Intenção Educativa *</Label>
              <VoiceInputButton
                currentValue={educationalIntention}
                onValueChange={setEducationalIntention}
                onTranscript={(transcript) => {
                  const base = educationalIntention.trim()
                  setEducationalIntention(base ? `${base} ${transcript}` : transcript)
                }}
                title="Ditar intenção educativa (pt-BR)"
              />
            </div>
            <Textarea
              id="session-plan-intention"
              rows={3}
              placeholder="Qual o movimento pedagógico essencial deste encontro? Qual consciência ou capacidade queremos desenvolver coletivamente?"
              value={educationalIntention}
              onChange={(e) => setEducationalIntention(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="session-plan-questions">
                Perguntas, Dinâmicas e Vivências Planejadas
              </Label>
              <VoiceInputButton
                currentValue={plannedQuestionsExperiences}
                onValueChange={setPlannedQuestionsExperiences}
                onTranscript={(transcript) => {
                  const base = plannedQuestionsExperiences.trim()
                  setPlannedQuestionsExperiences(base ? `${base} ${transcript}` : transcript)
                }}
                title="Ditar perguntas e vivências planejadas (pt-BR)"
              />
            </div>
            <Textarea
              id="session-plan-questions"
              rows={3}
              placeholder="Perguntas provocativas, dinâmicas de abertura, exercícios em pares/grupos, momentos de silêncio ou reflexão..."
              value={plannedQuestionsExperiences}
              onChange={(e) => setPlannedQuestionsExperiences(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="session-plan-notes">Observações do Educador</Label>
              <VoiceInputButton
                currentValue={freeNotes}
                onValueChange={setFreeNotes}
                onTranscript={(transcript) => {
                  const base = freeNotes.trim()
                  setFreeNotes(base ? `${base} ${transcript}` : transcript)
                }}
                title="Ditar observações do educador (pt-BR)"
              />
            </div>
            <Textarea
              id="session-plan-notes"
              rows={2}
              placeholder="Atenção a participantes específicos, pontos de tensão, materiais necessários..."
              value={freeNotes}
              onChange={(e) => setFreeNotes(e.target.value)}
            />
          </div>

          <DialogFooter className="pt-2 flex flex-col sm:flex-row gap-2 justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="sm:order-1"
            >
              Cancelar
            </Button>
            <div className="flex items-center gap-2 sm:order-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={handleOpenCaderno}
                className="gap-1.5 border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              >
                <BookOpen className="h-4 w-4" />
                Abrir no Caderno
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  'Salvar Rápido'
                )}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
