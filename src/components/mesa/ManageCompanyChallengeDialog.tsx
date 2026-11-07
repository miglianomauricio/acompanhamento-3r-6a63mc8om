import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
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
import { Loader2, ShieldCheck, FileCheck2 } from 'lucide-react'
import { saveCompanyOfficialChallenge, type OfficialChallengeStatus } from '@/services/mesa-empresa'
import { useToast } from '@/hooks/use-toast'
import type { EducationalArtifactRecord } from '@/services/educator-workplace'
import type { BalancoRecord } from '@/services/balanco'

interface ManageCompanyChallengeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  companyId: string
  companyName: string
  currentEducatorId?: string
  currentEducatorName?: string
  existingArtifact?: EducationalArtifactRecord | null
  balancos?: BalancoRecord[]
  onSuccess: () => void
}

export function ManageCompanyChallengeDialog({
  open,
  onOpenChange,
  companyId,
  companyName,
  currentEducatorId,
  currentEducatorName,
  existingArtifact,
  balancos = [],
  onSuccess,
}: ManageCompanyChallengeDialogProps) {
  const { toast } = useToast()
  const isEditing = Boolean(existingArtifact)

  const existingMeta = (existingArtifact?.metadata || {}) as any

  const [text, setText] = useState('')
  const [ciclo, setCiclo] = useState('')
  const [status, setStatus] = useState<OfficialChallengeStatus>('validado')
  const [changelog, setChangelog] = useState('')
  const [selectedBalancoId, setSelectedBalancoId] = useState<string>('none')
  const [isSubmitting, setIsSubmitting] = useState(false)

  React.useEffect(() => {
    if (open) {
      if (existingArtifact) {
        setText(existingArtifact.content || existingArtifact.title || '')
        setCiclo(existingMeta.ciclo || '')
        setStatus(existingMeta.status || 'validado')
        setSelectedBalancoId(existingMeta.linked_balanco_id || 'none')
        setChangelog(`Nova versão do desafio oficial a partir da v${existingArtifact.version}`)
      } else {
        setText('')
        setCiclo(new Date().getFullYear().toString())
        setStatus('validado')
        setSelectedBalancoId('none')
        setChangelog('Registro inicial do desafio oficial da empresa')
      }
    }
  }, [open, existingArtifact])

  // Vinculação opcional com Balanço do Desafio existente
  const handleSelectBalanco = (val: string) => {
    setSelectedBalancoId(val)
    if (val !== 'none') {
      const b = balancos.find((item) => item.id === val)
      if (b && b.challenge_text && !text) {
        setText(b.challenge_text)
        if (b.ciclo && !ciclo) setCiclo(b.ciclo)
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) {
      toast({
        title: 'Texto obrigatório',
        description: 'Descreva o desafio oficial da empresa.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      await saveCompanyOfficialChallenge({
        companyId,
        text: text.trim(),
        ciclo: ciclo.trim() || undefined,
        status,
        educatorId: currentEducatorId,
        educatorName: currentEducatorName,
        groupId: existingArtifact?.group_id,
        changelog: changelog.trim(),
        linkedBalancoId: selectedBalancoId !== 'none' ? selectedBalancoId : undefined,
      })

      toast({
        title: status === 'validado' ? 'Desafio Oficial Validado' : 'Desafio em Construção Salvo',
        description: `O desafio institucional de ${companyName} foi registrado com sucesso e versionado.`,
      })
      onOpenChange(false)
      onSuccess()
    } catch (err: any) {
      console.error('Erro ao salvar desafio oficial:', err)
      toast({
        title: 'Falha ao salvar desafio',
        description: err?.message || 'Não foi possível registrar o desafio oficial.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary mb-1">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Construção Institucional
            </span>
          </div>
          <DialogTitle className="text-xl font-serif">
            {isEditing
              ? 'Revisar / Validar Desafio da Empresa'
              : 'Registrar Desafio Oficial da Empresa'}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {companyName} • Desafio institucional pactuado e validado pelo educador. Descobertas
            individuais e conversas pessoais não viram desafio institucional automaticamente.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="challenge-text" className="text-xs font-medium">
                Texto do Desafio da Empresa *
              </Label>
              <VoiceInputButton
                currentValue={text}
                onValueChange={setText}
                onTranscript={(transcript) => {
                  const base = text.trim()
                  setText(base ? `${base} ${transcript}` : transcript)
                }}
                title="Ditar desafio da empresa (pt-BR)"
              />
            </div>
            <Textarea
              id="challenge-text"
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ex.: Consolidar governança compartilhada entre sócios e estruturar o plano de sucessão mantendo a cultura de alta entrega..."
              className="resize-y text-sm"
              required
            />
            <p className="text-[11px] text-muted-foreground">
              Expressa o grande desafio estratégico e cultural da organização neste ciclo.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="challenge-ciclo" className="text-xs font-medium">
                Ciclo / Período
              </Label>
              <Input
                id="challenge-ciclo"
                value={ciclo}
                onChange={(e) => setCiclo(e.target.value)}
                placeholder="Ex.: 2026, Ciclo 1..."
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Estado do Desafio</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as OfficialChallengeStatus)}>
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="validado">Validado (Vigente oficial)</SelectItem>
                  <SelectItem value="em_construcao">Em Construção (Rascunho)</SelectItem>
                  <SelectItem value="historico">Histórico (Superado)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Relação com Balanço do Desafio existente */}
          {balancos.length > 0 && (
            <div className="space-y-1.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70">
              <Label className="text-xs font-medium flex items-center gap-1.5 text-slate-800">
                <FileCheck2 className="w-3.5 h-3.5 text-primary" />
                Vincular a um Balanço do Desafio existente (opcional)
              </Label>
              <Select value={selectedBalancoId} onValueChange={handleSelectBalanco}>
                <SelectTrigger className="text-xs bg-white">
                  <SelectValue placeholder="Selecione um Balanço para vincular..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum balanço vinculado</SelectItem>
                  {balancos.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      Balanço ({b.ciclo || 'Ciclo'} - {b.status})
                      {b.challenge_text ? ` — "${b.challenge_text.slice(0, 40)}..."` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                O Balanço pode usar o desafio oficial como referência mediante vinculação, mas
                balanços históricos nunca são sobrescritos nem promovem automaticamente o desafio a
                oficial.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="challenge-changelog" className="text-xs font-medium">
              Nota de Registro / Motivo da Revisão
            </Label>
            <Input
              id="challenge-changelog"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="Ex.: Validado em encontro com a diretoria..."
              className="text-xs"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              {status === 'validado' ? 'Validar Desafio Oficial' : 'Salvar em Construção'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
