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
import { saveMesaInteractionPlan } from '@/services/mesa-empresa'
import { useToast } from '@/hooks/use-toast'
import { useNavigate } from 'react-router-dom'
import type { MesaPersonItem } from '@/services/mesa-empresa'

interface PrepareInteractionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  companyId: string
  companyName: string
  people: MesaPersonItem[]
  currentEducatorId?: string
  onSuccess: () => void
}

export function PrepareInteractionDialog({
  open,
  onOpenChange,
  companyId,
  companyName,
  people,
  currentEducatorId,
  onSuccess,
}: PrepareInteractionDialogProps) {
  const { toast } = useToast()
  const [title, setTitle] = useState('')
  const [educationalIntention, setEducationalIntention] = useState('')
  const [freeNotes, setFreeNotes] = useState('')
  const [plannedDate, setPlannedDate] = useState(() => new Date().toISOString().substring(0, 10))
  const [primaryParticipantId, setPrimaryParticipantId] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const navigate = useNavigate()

  const handleOpenCaderno = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setIsSubmitting(true)
    try {
      const plan = await saveMesaInteractionPlan({
        companyId,
        title: title.trim() || `Planejamento — ${companyName}`,
        educationalIntention: educationalIntention.trim() || undefined,
        freeNotes: freeNotes.trim() || undefined,
        plannedDate,
        primaryParticipantId: primaryParticipantId || undefined,
        educatorId: currentEducatorId,
      })

      onOpenChange(false)
      toast({
        title: 'Caderno de Trabalho iniciado',
        description: 'Abrindo o ambiente completo de preparação nos 4 momentos.',
      })
      navigate(`/caderno/${plan.id}`)
    } catch (err: any) {
      console.error('Erro ao iniciar caderno:', err)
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
        description: 'Informe um título ou objetivo para o planejamento da interação.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      await saveMesaInteractionPlan({
        companyId,
        title: title.trim(),
        educationalIntention: educationalIntention.trim() || undefined,
        freeNotes: freeNotes.trim() || undefined,
        plannedDate,
        primaryParticipantId: primaryParticipantId || undefined,
        educatorId: currentEducatorId,
      })

      toast({
        title: 'Interação planejada',
        description: 'O planejamento foi salvo no histórico da empresa.',
      })
      onOpenChange(false)
      setTitle('')
      setEducationalIntention('')
      setFreeNotes('')
      setPrimaryParticipantId('')
      onSuccess()
    } catch (err: any) {
      console.error('Erro ao planejar interação:', err)
      toast({
        title: 'Falha ao salvar',
        description: err?.message || 'Não foi possível salvar o planejamento.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-serif">Preparar Interação Educativa</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Planeje o próximo movimento com <strong>{companyName}</strong>. Este registro apoia o
            alinhamento pedagógico antes da conversa ou encontro.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="plan-title">Título / Foco da Interação *</Label>
            <Input
              id="plan-title"
              placeholder="Ex: Alinhamento de Linha d'Água com lideranças"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-date">Data Prevista</Label>
              <Input
                id="plan-date"
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-participant">Líder / Participante Principal</Label>
              <select
                id="plan-participant"
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={primaryParticipantId}
                onChange={(e) => setPrimaryParticipantId(e.target.value)}
              >
                <option value="">(Toda a empresa / Sem líder específico)</option>
                {people.map((p) => (
                  <option key={p.participantId} value={p.participantId}>
                    {p.name} {p.role ? `(${p.role})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="plan-intention">Intenção Educativa *</Label>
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
              id="plan-intention"
              rows={3}
              placeholder="Qual o objetivo metodológico desta interação? O que queremos provocar ou destravar?"
              value={educationalIntention}
              onChange={(e) => setEducationalIntention(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="plan-notes">Observações e Perguntas Planejadas</Label>
              <VoiceInputButton
                currentValue={freeNotes}
                onValueChange={setFreeNotes}
                onTranscript={(transcript) => {
                  const base = freeNotes.trim()
                  setFreeNotes(base ? `${base} ${transcript}` : transcript)
                }}
                title="Ditar observações e perguntas (pt-BR)"
              />
            </div>
            <Textarea
              id="plan-notes"
              rows={3}
              placeholder="Perguntas-chave, temas sensíveis, combinados a resgatar..."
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
