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
import { Loader2 } from 'lucide-react'
import { createProgramSession } from '@/services/mesa-programa'
import { useToast } from '@/hooks/use-toast'
import type { CohortRecord } from '@/services/educator-workplace'

interface CreateSessionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  programId: string
  programName: string
  cohorts: CohortRecord[]
  defaultCohortId?: string
  onSuccess: () => void
}

export function CreateSessionDialog({
  open,
  onOpenChange,
  programId,
  programName,
  cohorts,
  defaultCohortId,
  onSuccess,
}: CreateSessionDialogProps) {
  const { toast } = useToast()
  const [cohortId, setCohortId] = useState(
    defaultCohortId || (cohorts.length > 0 ? cohorts[0].id : ''),
  )
  const [title, setTitle] = useState('')
  const [theme, setTheme] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().substring(0, 10))
  const [modality, setModality] = useState<'presencial' | 'online' | 'hibrido'>('presencial')
  const [location, setLocation] = useState('')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Atualiza defaultCohortId quando abrir
  React.useEffect(() => {
    if (defaultCohortId) {
      setCohortId(defaultCohortId)
    } else if (cohorts.length > 0 && !cohortId) {
      setCohortId(cohorts[0].id)
    }
  }, [defaultCohortId, cohorts, cohortId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast({
        title: 'Título obrigatório',
        description: 'Informe uma identificação para o encontro ou experiência.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      await createProgramSession({
        programId,
        cohortId: cohortId || undefined,
        title: title.trim(),
        theme: theme.trim() || undefined,
        date: date || undefined,
        modality,
        location: location.trim() || undefined,
        status: 'planejado',
        notes: notes.trim() || undefined,
      })

      toast({
        title: 'Encontro agendado',
        description: `O encontro "${title}" foi criado no programa ${programName}.`,
      })
      onOpenChange(false)
      setTitle('')
      setTheme('')
      setLocation('')
      setNotes('')
      onSuccess()
    } catch (err: any) {
      console.error('Erro ao criar encontro:', err)
      toast({
        title: 'Falha ao criar encontro',
        description: err?.message || 'Não foi possível cadastrar o encontro.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-serif">Novo Encontro / Experiência</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Cadastre um encontro pedagógico no programa <strong>{programName}</strong>.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {cohorts.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="session-cohort">Turma / Ciclo Vinculado</Label>
              <select
                id="session-cohort"
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={cohortId}
                onChange={(e) => setCohortId(e.target.value)}
              >
                <option value="">(Encontro transversal / Sem turma específica)</option>
                {cohorts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="session-title">Título do Encontro *</Label>
            <Input
              id="session-title"
              placeholder="Ex: Encontro 1 — Linha d'Água e Desafio Vital"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="session-theme">Tema / Conceito Central</Label>
            <Input
              id="session-theme"
              placeholder="Ex: Trama de Valores, Obras e Riquezas"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="session-date">Data</Label>
              <Input
                id="session-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="session-modality">Modalidade</Label>
              <select
                id="session-modality"
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={modality}
                onChange={(e) => setModality(e.target.value as any)}
              >
                <option value="presencial">Presencial</option>
                <option value="online">Online</option>
                <option value="hibrido">Híbrido</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="session-location">Local / Link</Label>
            <Input
              id="session-location"
              placeholder="Ex: Sala Metanoia SP ou Link Google Meet"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="session-notes">Observações e Preparativos</Label>
            <Textarea
              id="session-notes"
              rows={2}
              placeholder="Materiais a levar, alinhamentos prévios..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                'Salvar Encontro'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
