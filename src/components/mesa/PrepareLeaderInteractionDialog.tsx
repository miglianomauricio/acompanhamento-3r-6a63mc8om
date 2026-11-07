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
import { saveMesaLeaderInteractionPlan } from '@/services/mesa-lider'
import { useToast } from '@/hooks/use-toast'
import { useNavigate } from 'react-router-dom'
import type { MesaLeaderIdentity } from '@/services/mesa-lider'

interface PrepareLeaderInteractionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  leader: MesaLeaderIdentity
  currentEducatorId?: string
  onSuccess: () => void
}

export function PrepareLeaderInteractionDialog({
  open,
  onOpenChange,
  leader,
  currentEducatorId,
  onSuccess,
}: PrepareLeaderInteractionDialogProps) {
  const { toast } = useToast()
  const [title, setTitle] = useState('')
  const [educationalIntention, setEducationalIntention] = useState('')
  const [freeNotes, setFreeNotes] = useState('')
  const [plannedDate, setPlannedDate] = useState(() => new Date().toISOString().substring(0, 10))
  const [selectedCompanyId, setSelectedCompanyId] = useState(
    leader.companies.length > 0 && leader.companies[0].id ? leader.companies[0].id : '',
  )
  const [selectedProgramId, setSelectedProgramId] = useState(
    leader.programs.length > 0 ? leader.programs[0].id : '',
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const navigate = useNavigate()

  const handleOpenCaderno = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setIsSubmitting(true)
    try {
      const plan = await saveMesaLeaderInteractionPlan({
        participantId: leader.id,
        companyId: selectedCompanyId || undefined,
        primaryProgramId: selectedProgramId || undefined,
        title: title.trim() || `Planejamento — ${leader.name}`,
        educationalIntention: educationalIntention.trim() || undefined,
        freeNotes: freeNotes.trim() || undefined,
        plannedDate,
        educatorId: currentEducatorId,
      })

      onOpenChange(false)
      toast({
        title: 'Caderno de Trabalho iniciado',
        description: `Abrindo ambiente de preparação nos 4 momentos para ${leader.name}.`,
      })
      navigate(`/caderno/${plan.id}`)
    } catch (err: any) {
      console.error('Erro ao abrir caderno para líder:', err)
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
        description: 'Informe um título ou objetivo para o planejamento da conversa/interação.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      await saveMesaLeaderInteractionPlan({
        participantId: leader.id,
        companyId: selectedCompanyId || undefined,
        primaryProgramId: selectedProgramId || undefined,
        title: title.trim(),
        educationalIntention: educationalIntention.trim() || undefined,
        freeNotes: freeNotes.trim() || undefined,
        plannedDate,
        educatorId: currentEducatorId,
      })

      toast({
        title: 'Interação planejada com sucesso',
        description: `Planejamento para ${leader.name} registrado no histórico.`,
      })
      onOpenChange(false)
      setTitle('')
      setEducationalIntention('')
      setFreeNotes('')
      onSuccess()
    } catch (err: any) {
      console.error('Erro ao planejar interação com líder:', err)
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
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-serif">Preparar Interação com o Líder</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Planejamento educativo para a conversa ou próximo passo com{' '}
            <strong>{leader.name}</strong>.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="plan-leader-title">Título / Foco da Interação *</Label>
            <Input
              id="plan-leader-title"
              placeholder="Ex: Conversa individual sobre desafio de liderança e Ponto B"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-leader-date">Data Prevista</Label>
              <Input
                id="plan-leader-date"
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
              />
            </div>

            {leader.programs.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="plan-leader-program">Programa Relacionado</Label>
                <select
                  id="plan-leader-program"
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  value={selectedProgramId}
                  onChange={(e) => setSelectedProgramId(e.target.value)}
                >
                  <option value="">(Geral / Sem programa)</option>
                  {leader.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="plan-leader-intention">Intenção Educativa *</Label>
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
              id="plan-leader-intention"
              rows={3}
              placeholder="Qual o objetivo metodológico desta conversa? O que destravar ou exercitar com o líder?"
              value={educationalIntention}
              onChange={(e) => setEducationalIntention(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="plan-leader-notes">Observações e Perguntas Planejadas</Label>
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
              id="plan-leader-notes"
              rows={3}
              placeholder="Perguntas-chave, resgate de compromissos anteriores, percepções..."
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
