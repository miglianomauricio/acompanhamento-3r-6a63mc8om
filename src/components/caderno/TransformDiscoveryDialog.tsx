import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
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
import { Sparkles, Loader2, CheckCircle2 } from 'lucide-react'
import { createDiscoveryFromPlan } from '@/services/caderno-trabalho'
import { useToast } from '@/hooks/use-toast'

interface TransformDiscoveryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  planId: string
  initialSnippet: string
  participants: Array<{ id: string; name: string }>
  primaryParticipantId?: string
  programId?: string
  onSuccess: (discovery: any) => void
}

export function TransformDiscoveryDialog({
  open,
  onOpenChange,
  planId,
  initialSnippet,
  participants,
  primaryParticipantId,
  programId,
  onSuccess,
}: TransformDiscoveryDialogProps) {
  const { toast } = useToast()
  const [snippet, setSnippet] = useState(initialSnippet)
  const [selectedParticipantId, setSelectedParticipantId] = useState(
    primaryParticipantId || (participants.length > 0 ? participants[0].id : ''),
  )
  const [discoveryType, setDiscoveryType] = useState<'pessoal' | 'empresa' | 'ambos'>('ambos')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDone, setIsDone] = useState(false)

  // Atualiza snippet quando abre
  React.useEffect(() => {
    if (open) {
      setSnippet(initialSnippet)
      setIsDone(false)
      if (primaryParticipantId) {
        setSelectedParticipantId(primaryParticipantId)
      } else if (participants.length > 0) {
        setSelectedParticipantId(participants[0].id)
      }
    }
  }, [open, initialSnippet, primaryParticipantId, participants])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!snippet.trim()) {
      toast({
        title: 'Texto da descoberta vazio',
        description: 'Selecione ou digite o trecho que representa a descoberta.',
        variant: 'destructive',
      })
      return
    }

    if (!selectedParticipantId) {
      toast({
        title: 'Líder / Participante obrigatório',
        description: 'A Descoberta precisa estar vinculada a um participante.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const created = await createDiscoveryFromPlan({
        planId,
        participantId: selectedParticipantId,
        textSnippet: snippet.trim(),
        discoveryType,
        programId,
      })

      setIsDone(true)
      toast({
        title: 'Descoberta registrada',
        description: 'A descoberta foi gravada com vínculo a este Caderno de Trabalho.',
      })
      onSuccess(created)
      setTimeout(() => {
        onOpenChange(false)
      }, 700)
    } catch (err: any) {
      console.error('Erro ao criar descoberta do plano:', err)
      toast({
        title: 'Falha ao registrar descoberta',
        description: err?.message || 'Não foi possível gravar a descoberta.',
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
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <Sparkles className="h-4 w-4" />
            </div>
            <DialogTitle className="text-lg font-serif">
              Transformar em Descoberta (Reconhecer)
            </DialogTitle>
          </div>
          <p className="text-xs text-muted-foreground pt-1">
            Gera um registro na coleção de <strong>Descobertas</strong> mantendo a origem vinculada
            a este planejamento. Importante: não classifica automaticamente uma interpretação como
            fato comprovado.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="disc-participant">Pessoa / Líder vinculado *</Label>
            {participants.length === 0 ? (
              <p className="text-xs text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
                Nenhum participante associado a este planejamento. Adicione um participante no
                cabeçalho do Caderno para vincular a Descoberta.
              </p>
            ) : (
              <Select value={selectedParticipantId} onValueChange={setSelectedParticipantId}>
                <SelectTrigger id="disc-participant">
                  <SelectValue placeholder="Selecione o participante" />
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
            <Label htmlFor="disc-type">Natureza da Descoberta</Label>
            <Select value={discoveryType} onValueChange={(val: any) => setDiscoveryType(val)}>
              <SelectTrigger id="disc-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ambos">Pessoal &amp; Desafio da Empresa</SelectItem>
                <SelectItem value="pessoal">Desafio / Hipótese Pessoal</SelectItem>
                <SelectItem value="empresa">Desafio / Hipótese da Empresa</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="disc-text">Trecho / Síntese da Descoberta *</Label>
              <VoiceInputButton
                currentValue={snippet}
                onValueChange={setSnippet}
                onTranscript={(text) => {
                  const base = snippet.trim()
                  setSnippet(base ? `${base} ${text}` : text)
                }}
                title="Ditar síntese da descoberta (pt-BR)"
              />
            </div>
            <Textarea
              id="disc-text"
              rows={4}
              value={snippet}
              onChange={(e) => setSnippet(e.target.value)}
              placeholder="Descreva a aprendizagem, percepção ou hipótese reconhecida..."
              className="text-sm font-sans"
              required
            />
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
              className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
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
                  <Sparkles className="h-4 w-4" />
                  Criar Descoberta
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
