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
import { createProgramCohort } from '@/services/mesa-programa'
import { useToast } from '@/hooks/use-toast'
import type { MesaProgramCompanyItem } from '@/services/mesa-programa'

interface CreateCohortDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  programId: string
  programName: string
  companies: MesaProgramCompanyItem[]
  onSuccess: () => void
}

export function CreateCohortDialog({
  open,
  onOpenChange,
  programId,
  programName,
  companies,
  onSuccess,
}: CreateCohortDialogProps) {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [status, setStatus] = useState<'ativa' | 'encerrada' | 'planejada'>('ativa')
  const [startDate, setStartDate] = useState(() => new Date().toISOString().substring(0, 10))
  const [endDate, setEndDate] = useState('')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast({
        title: 'Nome da turma obrigatório',
        description: 'Informe uma identificação para a turma/ciclo.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      await createProgramCohort({
        programId,
        name: name.trim(),
        companyId: companyId || undefined,
        status,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        notes: notes.trim() || undefined,
      })

      toast({
        title: 'Turma criada',
        description: `A turma "${name}" foi vinculada ao programa ${programName}.`,
      })
      onOpenChange(false)
      setName('')
      setCompanyId('')
      setNotes('')
      onSuccess()
    } catch (err: any) {
      console.error('Erro ao criar turma:', err)
      toast({
        title: 'Falha ao criar turma',
        description: err?.message || 'Não foi possível cadastrar a turma.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-serif">Nova Turma / Ciclo</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Cadastre uma nova turma para o programa <strong>{programName}</strong>.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="cohort-name">Nome da Turma / Ciclo *</Label>
            <Input
              id="cohort-name"
              placeholder="Ex: Turma 2026-1 ou Ciclo de Liderança Alpha"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cohort-status">Status</Label>
              <select
                id="cohort-status"
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
              >
                <option value="ativa">Ativa</option>
                <option value="planejada">Planejada</option>
                <option value="encerrada">Encerrada</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cohort-company">Empresa Exclusiva (opcional)</Label>
              <select
                id="cohort-company"
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
              >
                <option value="">(Turma aberta / Múltiplas empresas)</option>
                {companies
                  .filter((c) => c.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cohort-start">Data de Início</Label>
              <Input
                id="cohort-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cohort-end">Previsão de Término</Label>
              <Input
                id="cohort-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cohort-notes">Observações do Ciclo</Label>
            <Textarea
              id="cohort-notes"
              rows={2}
              placeholder="Objetivos específicos desta turma, formato das entregas..."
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
                  Criando...
                </>
              ) : (
                'Criar Turma'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
