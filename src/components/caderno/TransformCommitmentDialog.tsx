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
import { VoiceInputButton } from '@/components/VoiceInputButton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CheckSquare, Loader2, CheckCircle2 } from 'lucide-react'
import { createCommitmentFromPlan } from '@/services/caderno-trabalho'
import { useToast } from '@/hooks/use-toast'

interface TransformCommitmentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  planId: string
  initialDescription: string
  participants: Array<{ id: string; name: string }>
  primaryParticipantId?: string
  programId?: string
  onSuccess: (commitment: any) => void
}

export function TransformCommitmentDialog({
  open,
  onOpenChange,
  planId,
  initialDescription,
  participants,
  primaryParticipantId,
  programId,
  onSuccess,
}: TransformCommitmentDialogProps) {
  const { toast } = useToast()
  const [description, setDescription] = useState(initialDescription)
  const [selectedParticipantId, setSelectedParticipantId] = useState(
    primaryParticipantId || (participants.length > 0 ? participants[0].id : ''),
  )
  const [deadline, setDeadline] = useState('')
  const [resultExpected, setResultExpected] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDone, setIsDone] = useState(false)

  React.useEffect(() => {
    if (open) {
      setDescription(initialDescription)
      setIsDone(false)
      if (primaryParticipantId) {
        setSelectedParticipantId(primaryParticipantId)
      } else if (participants.length > 0) {
        setSelectedParticipantId(participants[0].id)
      }
    }
  }, [open, initialDescription, primaryParticipantId, participants])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!description.trim()) {
      toast({
        title: 'Descrição obrigatória',
        description: 'Descreva o compromisso ou próximo movimento.',
        variant: 'destructive',
      })
      return
    }

    if (!selectedParticipantId) {
      toast({
        title: 'Responsável obrigatório',
        description: 'Selecione a pessoa/líder responsável pelo compromisso.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const created = await createCommitmentFromPlan({
        planId,
        participantId: selectedParticipantId,
        description: description.trim(),
        deadline: deadline || undefined,
        resultExpected: resultExpected.trim() || undefined,
        programId,
      })

      setIsDone(true)
      toast({
        title: 'Compromisso registrado',
        description: 'O compromisso foi gravado na coleção com vínculo a este Caderno.',
      })
      onSuccess(created)
      setTimeout(() => {
        onOpenChange(false)
      }, 700)
    } catch (err: any) {
      console.error('Erro ao criar compromisso do plano:', err)
      toast({
        title: 'Falha ao registrar compromisso',
        description: err?.message || 'Não foi possível gravar o compromisso.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <CheckSquare className="h-4 w-4" />
            </div>
            <DialogTitle className="text-lg font-serif">
              Transformar em Compromisso (Cultivar)
            </DialogTitle>
          </div>
          <p className="text-xs text-muted-foreground pt-1">
            Gera um registro na coleção de <strong>Compromissos</strong> mantendo a origem vinculada
            a este planejamento. Ações combinadas, prazos e próximos movimentos.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="comm-participant">Pessoa / Líder Responsável *</Label>
            {participants.length === 0 ? (
              <p className="text-xs text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
                Nenhum participante associado a este planejamento. Adicione um participante no
                cabeçalho do Caderno para vincular o compromisso.
              </p>
            ) : (
              <Select value={selectedParticipantId} onValueChange={setSelectedParticipantId}>
                <SelectTrigger id="comm-participant">
                  <SelectValue placeholder="Selecione o responsável" />
                </SelectTrigger>
                <SelectContent>
                  {participants.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="comm-desc">Descrição do Compromisso *</Label>
              <VoiceInputButton
                currentValue={description}
                onValueChange={setDescription}
                onTranscript={(text) => {
                  const base = description.trim()
                  setDescription(base ? `${base} ${text}` : text)
                }}
                title="Ditar compromisso (pt-BR)"
              />
            </div>
            <Textarea
              id="comm-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="O que combinamos que merece acontecer a partir daqui?"
              className="text-sm font-sans"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="comm-deadline">Prazo combinado</Label>
              <Input
                id="comm-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="comm-result">Resultado esperado (opcional)</Label>
              <Input
                id="comm-result"
                type="text"
                placeholder="Evidência ou entrega..."
                value={resultExpected}
                onChange={(e) => setResultExpected(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || isDone || !selectedParticipantId}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Registrando...
                </>
              ) : isDone ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-white" />
                  Registrado!
                </>
              ) : (
                <>
                  <CheckSquare className="h-4 w-4" />
                  Criar Compromisso
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
